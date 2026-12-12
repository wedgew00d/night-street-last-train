"""Actual browser toggle matrix, storage and optional render comparison against v0.6."""
import json, hashlib, os, pathlib, shutil, subprocess, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
doc=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html'
previous=pathlib.Path(sys.argv[3]).resolve() if len(sys.argv)>3 else None
four=pathlib.Path(sys.argv[4]).resolve() if len(sys.argv)>4 else None
prior=pathlib.Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
trace=json.loads(subprocess.check_output(['node','test/play.cjs','--trace'],cwd=root,text=True).splitlines()[-1])
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    def start(file,touch=False,denied=False):
        p=browser.new_page(viewport={'width':873,'height':394} if touch else {'width':1152,'height':648},
                           device_scale_factor=2.55 if touch else 1,is_mobile=touch,has_touch=touch)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        p.context.set_offline(True)
        if denied:p.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}})")
        p.add_init_script('let seed=480;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);')
        p.goto(file.as_uri()+'?manual&openExternalBrowser=1')
        p.evaluate('''inputs=>{
            window.g=__game;g.hide(true);window.route=inputs;g.renderer.info.autoReset=false;
            window.measure=()=>{
                g.renderer.info.reset();g.paint();
                const c=document.querySelector('#c'),s=g.sim,u=g.F.heroU;
                return [[s.clock,s.p.x,s.p.y,s.p.atk?.id,s.p.atk?.f,s.hitstop,s.count,s.p.hp],
                  [!!u.uSuit?.value,g.current.mesh.visible,!!u.uEdge?.value],
                  [g.renderer.info.render.calls,g.renderer.info.render.triangles],
                  c.toDataURL('image/png')];
            }
        }''',trace)
        return p
    def frame(p):
        state,flags,passes,data=p.evaluate('measure()')
        return state,flags,passes,hashlib.sha256(data.encode()).hexdigest()
    for touch in (False,True):
        p=start(doc,touch)
        p.evaluate("g.hide(false);g.advance(route.slice(0,86))")
        def change(char):
            if touch:
                p.tap('#fxBtn');p.tap('#switchSkin' if char else '#switchFX');p.tap('#resume')
            else:p.keyboard.press('b' if char else 'v')
        frame(p)
        assert not frame(p)[1][0] and p.evaluate('g.FX.echo&&g.current.echo.samples.length>0')
        change(True)
        shots=[frame(p)]
        for char in (True,False,True,False):
            change(char)
            shots.append(frame(p))
        assert len({str(r[0]) for r in shots})==1
        assert len({r[3] for r in shots[:4]})==4
        assert [r[1] for r in shots]==[[1,1,1],[0,1,0],[0,0,0],[1,0,0],[1,1,1]],shots
        assert shots[0][2]==shots[1][2] and shots[2][2]==shots[3][2]
        # N toggles only the outer pass, independent of B and V.
        if touch:
            p.tap('#fxBtn');p.tap('#switchAccent');p.tap('#resume')
        else:p.keyboard.press('n')
        accentOff=frame(p)
        assert accentOff[0:2]==shots[0][0:2]
        assert accentOff[2][0]==shots[0][2][0] and accentOff[2][1]<shots[0][2][1]
        print('PASS accents off/on',accentOff[2],shots[0][2],flush=True)
        def toggleEcho():
            if touch:
                p.tap('#fxBtn');p.tap('#switchEcho');p.tap('#resume')
            else:p.keyboard.press('g')
        assert p.evaluate('g.current.echo.samples.length>0')
        toggleEcho()
        light=frame(p)
        assert light[0:2]==accentOff[0:2] and light[2][0]==accentOff[2][0] and light[3]!=accentOff[3]
        assert p.evaluate('!g.current.echo.samples.length&&!g.FX.echo')
        toggleEcho()
        assert frame(p)[:3]==accentOff[:3] and p.evaluate('g.current.echo.samples.length>0')
        print('PASS G echo and previous wake',accentOff[2],light[2],flush=True)
        toggleEcho()
        change(True)
        def swapActor():
            if touch:
                p.tap('#fxBtn');p.tap('#heroBtn');p.tap('#resume')
            else:p.keyboard.press('h')
        swapActor()
        assert p.evaluate("g.hero.look==='white'") and frame(p)[1][0]
        swapActor()
        assert not frame(p)[1][0]
        change(False);p.reload()
        p.click('#fxBtn')
        assert 'v0.6' in p.inner_text('#switchSkin') and 'v0.5' in p.inner_text('#switchFX')
        assert p.locator('#switchEcho').is_disabled() and p.locator('#switchAccent').is_disabled()
        p.click('#switchFX')
        assert '光跡' in p.inner_text('#switchEcho') and 'OFF' in p.inner_text('#switchAccent')
        p.click('#heroBtn')
        assert '精細' in p.inner_text('#switchSkin')
        p.click('#heroBtn')
        assert 'ドット' in p.inner_text('#switchSkin')
        print('PASS',('touch' if touch else 'desktop'),shots[0][:3], 'all four settings, persistent after reload',flush=True)
        p.close()
    p=start(doc,denied=True)
    p.keyboard.press('g');p.keyboard.press('v')
    p.evaluate('g.advance(route.slice(0,72))')
    assert frame(p)[1]==[False,False,False]
    print('PASS storage disabled',flush=True)
    p.close()
    if prior:
        for oldFx in [False,True]:
            results=[]
            for file in [prior,doc]:
                p=start(file)
                if file==doc:p.keyboard.press('g');p.keyboard.press('n')
                if oldFx:p.keyboard.press('v')
                # Constructors (texture UUIDs) and the first sound gesture use
                # Math.random too. Synchronise the stream at gameplay tick 0.
                p.evaluate('()=>{let n=480;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}')
                shots=[]
                for a,b in [(0,20),(20,86),(86,616)]:
                    p.evaluate('([a,b])=>g.advance(route.slice(a,b))',[a,b])
                    shots.append(frame(p))
                results.append(shots)
                p.close()
            assert results[0]==results[1],results
            print('PASS v0.6 source vs v0.7 classic, pixel match on 20/86/616, v0.5 effects',oldFx,flush=True)
    if previous:
        results=[]
        for file in [previous,doc]:
            p=start(file)
            if file==doc:p.keyboard.press('g')
            p.keyboard.press('h')
            p.evaluate('()=>{let n=480;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}')
            shots=[]
            for a,b in [(0,20),(20,86),(86,616)]:
                p.evaluate('([a,b])=>g.advance(route.slice(a,b))',[a,b])
                shots.append(frame(p))
            results.append(shots)
            p.close()
        assert results[0]==results[1],results
        print('PASS hooded actor v0.7.1, pixel match on 20/86/616 with light trails',flush=True)
    if four:
        # Compare v0.7.2 with "wide" in v0.7.3, then change spacing with
        # the simulation frozen. Keep the actor, camera and scene RNG fixed.
        results=[]
        for file in [four,doc]:
            p=start(file)
            if file==doc:
                p.keyboard.press('t');p.keyboard.press('t')
            p.evaluate("""()=>{
              let n=480;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
              window.dash=Array.from({length:38},(_,i)=>({right:true,dash:true,autoDash:true,jump:i>=28}));
            }""")
            shots=[]
            for a,b in [(0,6),(6,24),(24,36)]:
                p.evaluate('([a,b])=>g.advance(dash.slice(a,b))',[a,b])
                shots.append(frame(p))
            results.append(shots)
            p.close()
        assert results[0]==results[1],results
        print('PASS v0.7.2 vs wide on 6/24/36',flush=True)
        # Isolate repeated paints here. Each paint consumes the film-grain RNG
        # and advances light smoothing even when the simulation stays frozen.
        p=start(doc)
        p.evaluate('g.advance(Array(24).fill({right:true,dash:true,autoDash:true}))')
        frame(p)
        variants=[]
        for key,count,near in [('dense',8,1),('short',4,1),('wide',4,4),('dense',8,1)]:
            if variants:p.keyboard.press('t')
            p.evaluate('Math.random=()=>.5')
            variants.append(frame(p))
            assert p.evaluate('[g.current.echo.profile.id,g.current.echo.samples.length,g.current.echo.samples.at(-1).age]')==[key,count,near]
        assert all(v[:2]==variants[0][:2] and v[2][0]==variants[0][2][0] for v in variants)
        assert variants[0][2]==variants[-1][2] and variants[1][2]==variants[2][2]
        assert len({s[3] for s in variants[:3]})==3
        print('PASS 8/4/4/8 spacing at tick 24, draws/triangles',[s[2] for s in variants],flush=True)
        p.close()
    browser.close()
assert not errors,errors

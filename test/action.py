"""Check actual VFX switching while keeping the same game state, in both desktop and touch layouts."""
import json, os, pathlib, subprocess, sys, shutil
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
doc=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html'
inputs=json.loads(subprocess.check_output(['node','test/play.cjs','--trace'],cwd=root,text=True).splitlines()[-1])
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for touch in [False,True]:
        p=b.new_page(viewport={'width':873,'height':394} if touch else {'width':1152,'height':648},
                     device_scale_factor=2.55 if touch else 1,is_mobile=touch,has_touch=touch)
        p.context.set_offline(True)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        p.on('request',lambda r:errors.append(r.url[:60]) if r.url.startswith('http') else None)
        p.goto(doc.as_uri()+'?manual')
        p.evaluate('''inputs=>{
            window.g=__game;window.route=inputs;
            g.renderer.info.autoReset=false;
            g.advance(inputs.slice(0,86));
            window.paintStats=()=>{
              g.renderer.info.reset();g.paint();
              const info=g.renderer.info.render,s=g.sim,a=g.current;
              const c=document.getElementById("c"),can=document.createElement("canvas");
              can.width=256;can.height=144;
              const ctx=can.getContext("2d");ctx.drawImage(c,0,0,256,144);
              const pixels=ctx.getImageData(70,42,130,90).data;
              const count=pixels.reduce((a,b,i)=>a+(i%4===2?b:0),0);
              return {pos:[s.clock,s.p.x,s.p.y,s.p.atk?.id,s.p.atk?.f,s.hitstop,s.count,s.p.hp],count,
                   calls:info.calls,triangles:info.triangles,fxTriangles:a.state.triangles,lens:a.lens.w,
                   visible:a.mesh.visible,view:g.view,quality:g.F.U.uRes.value.y};
            };
         }''',inputs)
        p.evaluate('paintStats()')
        fresh=p.evaluate('paintStats()')
        assert fresh['visible'] and fresh['fxTriangles']>150 and fresh['lens']>0,fresh
        assert fresh['quality']==(432 if touch else 648)
        def swap():
            if touch:
                p.tap('#fxBtn')
                p.tap('#switchFX')
                p.tap('#resume')
            else:p.keyboard.press('v')
        swap()
        prior=p.evaluate('paintStats()')
        assert not prior['visible'] and prior['fxTriangles']==0 and prior['lens']==0,prior
        assert fresh['pos']==prior['pos'] and fresh['count']!=prior['count']
        swap()
        again=p.evaluate('paintStats()')
        assert fresh['pos']==again['pos'] and fresh['fxTriangles']==again['fxTriangles']
        assert fresh['calls']==again['calls'] and fresh['triangles']==again['triangles']
        print('PASS',('touch' if touch else 'desktop'),fresh,'baseline calls/triangles',prior['calls'],prior['triangles'],flush=True)
        if not touch:
            p.keyboard.press('h')
            p.evaluate('g.advance(route.slice(86,120))')
            assert p.evaluate('g.hero.look')=='white'
            p.evaluate('paintStats()')
        # A custom mix must survive a trip through the old mode and a new load.
        p.click('#fxBtn')
        p.locator('#fxList button').filter(has_text='衝撃波の屈折').click()
        p.click('#switchFX')
        p.reload()
        p.click('#fxBtn')
        assert 'v0.5' in p.inner_text('#switchFX')
        assert p.locator('#fxList button').filter(has_text='衝撃波の屈折').is_disabled()
        p.click('#switchFX')
        assert p.evaluate('!__game.FX.lens && __game.FX.rush && __game.FX.stroke && __game.FX.impact')
        p.reload()
        p.click('#fxBtn')
        assert 'v0.6' in p.inner_text('#switchFX') and p.evaluate('!__game.FX.lens')
        print('PASS saved VFX settings',touch,flush=True)
        p.close()
    b.close()
assert not errors,errors

"""Pause, replay, mobile cost, lighting isolation, SE spatialisation and end-of-pass silence."""
import json, os, pathlib, shutil, subprocess, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
doc=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html'
inputs=json.loads(subprocess.check_output(['node','test/play.cjs','--trace'],cwd=root,text=True).splitlines()[-1])
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    p=b.new_page(viewport={'width':873,'height':394},device_scale_factor=2.55,is_mobile=True,has_touch=True)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    p.on('request',lambda r:errors.append(r.url[:60]) if r.url.startswith('http') else None)
    p.goto(doc.as_uri()+'?manual')
    p.evaluate('''inputs=>{
        window.g=__game;window.route=inputs;
        g.renderer.info.autoReset=false;
        window.paintStats=()=>{
           const info=g.renderer.info;info.reset();g.paint();
           const c=document.getElementById("c"), t=document.createElement('canvas');
           t.width=160;t.height=90;const ctx=t.getContext('2d');ctx.drawImage(c,0,0,160,90);
           const data=ctx.getImageData(0,0,160,90).data;
           let red=0,blue=0;for(let i=0;i<data.length;i+=4){red+=data[i];blue+=data[i+2];}
           return {red,blue,calls:info.render.calls,triangles:info.render.triangles,
               visible:g.S.express.filter(m=>m.visible).length, targets:[g.F.U.uRes.value.y,g.art.u.uReflect.value.image.height,g.F.U.uMistRes.value.y],
               head:g.S.rail.head,rail:g.art.u.uRail.value.y,tick:g.sim.frame};
        }
    }''',inputs)
    assert p.is_hidden('#replayRail')
    p.evaluate('g.advance(route.slice(0,610))')
    lit=p.evaluate('paintStats()')
    assert lit['rail']==1 and 2<=lit['visible']<=4 and lit['targets']==[432,216,216],lit
    print('PASS mobile at 610, with first static shadow update',lit,flush=True)
    p.tap('#fxBtn')
    assert p.is_visible('#replayRail') and p.is_visible('#fxPanel')
    p.evaluate('g.ticks(90)')
    assert p.evaluate('g.S.rail.head')==lit['head']
    p.get_by_role('button',name='列車の投光・窓明かり',exact=False).tap()
    p.tap('#resume')
    unlit=p.evaluate('paintStats()')
    assert unlit['tick']==lit['tick'] and unlit['head']==lit['head'] and unlit['rail']==0
    assert lit['red']>unlit['red']+1500,(lit,unlit)
    print('PASS stop and light override, shadow cached',unlit,flush=True)
    p.tap('#fxBtn')
    p.get_by_role('button',name='列車の投光・窓明かり',exact=False).tap()
    p.tap('#resume')
    cached=p.evaluate('paintStats()')
    assert cached['calls']==unlit['calls'] and cached['triangles']==unlit['triangles'],cached
    print('PASS projection uses no extra geometry pass',cached,flush=True)
    p.tap('#fxBtn');p.tap('#replayRail')
    assert p.is_hidden('#fxPanel')
    assert p.evaluate('g.sim.frame')==lit['tick'] and p.evaluate('g.S.rail.phase')==0
    p.evaluate('g.advance(route.slice(610,612))')
    assert p.evaluate('g.S.rail.phase')==1 and p.evaluate('g.S.rail.head')<lit['head']-400
    print('PASS touch replay, no player reset',flush=True)
    levels=p.evaluate('''async()=>{
      const rate=24000,ctx=new OfflineAudioContext(2,rate*10,rate),bus=ZankoAudio.build(ctx);
      const s=Express.state();
      for(let i=0;i<600;i++){Express.tick(s,1600);Express.sound(bus,s,1600,false,i/60);}
      const pcm=await ctx.startRendering();
      return [[0,1],[1,5],[5,6],[8.5,9.5]].map(([a,b])=>[0,1].map(k=>{
        let data=pcm.getChannelData(k),v=0;for(let i=a*rate;i<b*rate;i++)v+=data[i]**2;
        return Math.sqrt(v/((b-a)*rate));
      }));
    }''')
    assert levels[0][0]>levels[0][1] and min(levels[1])>.004 and levels[2][1]>levels[2][0] and max(levels[3])<.00001,levels
    print('PASS train SE, stereo RMS',levels,flush=True)
    b.close()
assert not errors,errors

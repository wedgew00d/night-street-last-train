"""Check local rendering, settings, input playback and game completion via the single-file edition."""
import json, os, pathlib, shutil, subprocess, sys
from playwright.sync_api import sync_playwright

here=pathlib.Path(__file__).resolve().parent
doc=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else here.parent/'index.html'
# Use the same input sequence as the Node test, with no state edits.
trace=subprocess.check_output(['node','play.cjs','--trace'],cwd=here,text=True)
route=json.loads(trace.splitlines()[-1])
assert len(route)==3052
errors=[]

def settings(page,touch):
    for q in ([2,3,1] if touch else [3,1,2]):
        frame=page.evaluate("""()=>{
          g.paint();
          const c=document.querySelector('#c');
          const t=document.createElement('canvas');t.width=64;t.height=36;
          const ctx=t.getContext('2d');ctx.drawImage(c,0,0,64,36);
          const a=ctx.getImageData(0,0,64,36).data;
          const light=Array.from(a).filter((x,i)=>i%4<3&&x>40).length;
          return [document.querySelector('#quality').textContent,
                  g.F.U.uRes.value.y,g.F.U.uMistRes.value.y,g.art.u.uReflect.value.image.height,light];
        }""")
        assert str(q)+'×' in frame[0] and frame[1:4]==[216*q,216,432 if q==3 else 216] and frame[4]>80,frame
        print('PASS', 'touch' if touch else 'desktop',frame,flush=True)
        page.evaluate('document.getElementById("quality").click()')

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for touch in [True,False]:
        sz={'width':873,'height':394} if touch else {'width':1152,'height':648}
        pg=browser.new_page(viewport=sz,is_mobile=touch,has_touch=touch,device_scale_factor=2.55 if touch else 1)
        pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith('http') else None)
        pg.goto(doc.as_uri()+'?manual')
        pg.evaluate('()=>{window.g=__game;g.hide(true)}')
        settings(pg,touch)
        pg.close()
    pg=browser.new_page(viewport={'width':1152,'height':648})
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    pg.goto(doc.as_uri()+'?manual')
    report=pg.evaluate("""inputs=>{
      const g=__game,s=g.sim;let last=0;g.hide(true);
      for(let t of [72,483,951,1650,2274,inputs.length]){
        g.advance(inputs.slice(last,t));g.paint();last=t;
      }
      return [s.clock,s.cleared,s.guard.dead,s.checks.filter(c=>c.on).length,s.count,s.peak,s.deaths,!document.querySelector('#report').hidden];
    }""",route)
    assert report==[3052,True,True,4,42,15,0,True],report
    print('PASS clear, checkpoints, boss, HUD',report,flush=True)
    browser.close()
assert not errors,errors

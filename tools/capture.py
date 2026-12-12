"""Capture six landmarks on the two routes plus the original factory in v0.7.3."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, sys, shutil, subprocess, base64, json
root=Path(__file__).resolve().parents[1]
out=root/'comparison/frames'
out.mkdir(exist_ok=True,parents=True)
targets=[3266,3408,3725,3895,4112,4376]
def trace(name):
    return json.loads(subprocess.check_output(['node','test/skyway.cjs','--trace',name],cwd=root,text=True))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),
        args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for label,run,path in [('a','lower',sys.argv[1]),('b','upper',sys.argv[1]),('c','lower',sys.argv[2])]:
        page=b.new_page(viewport={'width':1152,'height':648},device_scale_factor=1)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda msg:errors.append(msg.text[:500]) if msg.type=='error' else None)
        page.context.set_offline(True)
        page.goto(Path(path).resolve().as_uri()+'?manual')
        page.evaluate('''inputs=>{
           let seed=480; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
           window.g=__game;g.hide(true);window.pathIn=inputs;window.indexIn=0;
        }''',trace(run))
        for i,x in enumerate(targets):
            pose,url=page.evaluate('''x=>{
               while(g.sim.p.x<x&&indexIn<pathIn.length)g.advance([pathIn[indexIn++]]);
               const s=g.sim;g.paint();
               return [[s.p.x,s.p.y,s.sky?.on,s.clock,g.cam.x],document.getElementById('c').toDataURL('image/webp',.975)];
            }''',x)
            assert x<=pose[0]<x+8,pose
            (out/(label+str(i)+'.webp')).write_bytes(base64.b64decode(url.split(',')[1]))
            print(label,i,pose,flush=True)
        assert not errors,errors
        page.close()
    b.close()

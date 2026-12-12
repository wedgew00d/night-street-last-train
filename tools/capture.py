"""Rebuild the comparison/WebP pairs from two standalone HTML files. Use a fixed input trace."""
import base64, json, os, pathlib, shutil, subprocess, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
out=root/'comparison/frames'
out.mkdir(exist_ok=True,parents=True)
route=json.loads(subprocess.check_output(['node','test/play.cjs','--trace'],cwd=root,text=True).splitlines()[-1])
positions={}
errors=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for touch in [False,True]:
  for label,doc in [('a',sys.argv[1]),('b',sys.argv[2]),('off',sys.argv[2])]:
   if touch and label=='off':continue
   pg=browser.new_page(viewport={'width':873,'height':394} if touch else {'width':1152,'height':648},device_scale_factor=2.55 if touch else 1,is_mobile=touch,has_touch=touch)
   pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
   pg.goto(pathlib.Path(doc).resolve().as_uri()+'?manual')
   pg.evaluate('''([inputs,lit])=>{
      window.g=__game;window.route=inputs;g.hide(true);g.FX.rail=lit;
      let seed=480;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    }''',[route,label!='off'])
   prev=0
   for f in ([570] if touch else [261,514,616,635,784]):
    capture=touch or (label=='b' or (label=='a')==(f in (261,616)))
    pose,dim,pixels=pg.evaluate('''([prev,f,capture])=>{
      g.advance(route.slice(prev,f));g.paint();
      const c=document.getElementById('c'),s=g.sim;
      return [[s.p.x,s.p.y,s.p.face,s.p.atk?.id,g.cam.x,...g.F.U.uCam.value.toArray()],[c.width,c.height],
       capture?c.toDataURL('image/webp',.978).split(',')[1]:null]
    }''',[prev,f,capture])
    prev=f
    assert pose==positions.setdefault((f,touch),pose)
    assert dim==([1437,648] if touch else [1152,648]),dim
    if capture:
     fn=label+('mob' if touch else '')+str(f)
     (out/(fn+'.webp')).write_bytes(base64.b64decode(pixels))
     print(fn,dim,pose,flush=True)
   pg.close()
 browser.close()
assert not errors,errors

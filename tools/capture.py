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
 # Each side receives identical commands, timestamps, pose selection and RNG.
 intro=[{}]*42+[dict(right=True)]*42+[dict(right=True,dash=True,autoDash=True,attack=i==0 or i==24) for i in range(52)]
 charge=[dict(right=i<89,dash=i<89,autoDash=i<89,attack=i==1 or 25<=i<89) for i in range(110)]
 for case,seq,frames in [('run',intro,[20,68,91]),('charge',charge,[109]),('white',intro,[91]),('mob',route,[616])]:
  touch=case=='mob'
  for label,doc in [('a',sys.argv[1]),('b',sys.argv[2]),('c',sys.argv[3])]:
   pg=browser.new_page(viewport={'width':873,'height':394} if touch else {'width':1152,'height':648},device_scale_factor=2.55 if touch else 1,is_mobile=touch,has_touch=touch)
   pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
   pg.goto(pathlib.Path(doc).resolve().as_uri()+'?manual')
   pg.evaluate('''([inputs,lit])=>{
      window.g=__game;window.route=inputs;g.hide(true);if(lit)document.getElementById('heroBtn').click();
      let seed=480;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    }''',[seq,case=='white'])
   prev=0
   for f in frames:
    capture=True
    pose,dim,pixels=pg.evaluate('''([prev,f,capture])=>{
      g.advance(route.slice(prev,f));g.paint();
      const c=document.getElementById('c'),s=g.sim;
      return [[s.p.x,s.p.y,s.p.face,s.p.atk?.id,g.cam.x,...g.F.U.uCam.value.toArray()],[c.width,c.height],
       capture?c.toDataURL('image/webp',.978).split(',')[1]:null]
    }''',[prev,f,capture])
    prev=f
    assert pose==positions.setdefault((f,case),pose)
    assert dim==([1437,648] if touch else [1152,648]),dim
    if capture:
     fn=label+case+str(f)
     (out/(fn+'.webp')).write_bytes(base64.b64decode(pixels))
     print(fn,dim,pose,flush=True)
   pg.close()
 browser.close()
assert not errors,errors

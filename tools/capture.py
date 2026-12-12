"""Rebuild three spacing presets from one v0.7.3 build. Use a fixed input trace."""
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
 dash=[dict(right=True,dash=True,autoDash=True,jump=28<=i<42,attack=i==52) for i in range(82)]
 thrust=[dict(right=True,dash=True,autoDash=True,attack=i==22) for i in range(34)]
 for case,seq,frames in [('dash',dash,[6,24,36]),('fine',dash,[24]),('white',thrust,[27]),('mob',route,[616])]:
  touch=case=='mob'
  # Wide, dense and short. Only the spacing changes between captures.
  for label in 'abc':
   doc=sys.argv[1]
   pg=browser.new_page(viewport={'width':873,'height':394} if touch else {'width':1152,'height':648},device_scale_factor=2.55 if touch else 1,is_mobile=touch,has_touch=touch)
   pg.on('pageerror',lambda e:errors.append(str(e)))
   pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
   pg.goto(pathlib.Path(doc).resolve().as_uri()+'?manual')
   keys=('b' if touch or case=='fine' else '')+{'a':'tt','b':'','c':'t'}[label]
   for key in keys:pg.keyboard.press(key)
   pg.evaluate('''([inputs,lit])=>{
      window.g=__game;window.route=inputs;g.hide(true);if(lit)document.getElementById('heroBtn').click();
      let seed=480;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    }''',[seq,case=='white'])
   prev=0
   for f in frames:

    pose,dim,pixels=pg.evaluate('''([prev,f])=>{
      g.advance(route.slice(prev,f));g.paint();
      const c=document.getElementById('c'),s=g.sim;
      return [[s.p.x,s.p.y,s.p.face,s.p.atk?.id,g.cam.x,...g.F.U.uCam.value.toArray()],[c.width,c.height],
       c.toDataURL('image/webp',.978).split(',')[1]]
    }''',[prev,f])
    prev=f
    assert pose==positions.setdefault((f,case),pose)
    assert dim==([1437,648] if touch else [1152,648]),dim
    assert pg.evaluate("g.current.echo.profile.id")==dict(a="wide",b="dense",c="short")[label]
    fn=label+case+str(f)
    (out/(fn+'.webp')).write_bytes(base64.b64decode(pixels))
    print(fn,dim,pose,flush=True)
   pg.close()
 browser.close()
assert not errors,errors

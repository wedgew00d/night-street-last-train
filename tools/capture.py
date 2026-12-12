"""Record six action cues and responses. All locations use controller input replays."""
from pathlib import Path
import base64, json, os, shutil, subprocess, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
doc=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html'
out=root/'comparison/frames'
out.mkdir(parents=True,exist_ok=True)
def trace(name,*args):
 return json.loads(subprocess.check_output(['node','test/'+name+'.cjs','--trace',*args],cwd=root,text=True).splitlines()[-1])
runs=[('street',trace('play'),'',[(1534,'a0'),(1549,'b0'),(1582,'a1'),(1595,'b1')]),
 ('gate',trace('gate'),'&practice=gate',[(85,'a2'),(115,'b2'),(215,'a3'),(256,'b3'),(384,'a4'),(414,'b4'),(445,'a5'),(576,'b5')]),
 ('classic',trace('play','--classic'),'&combat=classic',[(1534,'c0'),(1582,'c1')])]
# Pick the four previous boss poses by proximity and attack state.
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for name,inputs,suffix,stops in runs:
  if name=='classic':
   render="""for(const m of ['level','sim','run'])require('./js/'+m);
const s=TrainRun.create(false,true),r=JSON.parse(require('fs').readFileSync(0,'utf8'));
const out=[];
for(const [i,input] of r.entries()){
 TrainRun.step(s,input);s.events.length=0;
 if(s.p.x>6120&&!s.guard.dead&&Math.abs(s.p.x-s.guard.x)<128)out.push([i+1,s.guard.cool,s.guard.hp]);
}
console.log(JSON.stringify(out))"""
   times=json.loads(subprocess.check_output(['node','-e',render],cwd=root,text=True,input=json.dumps(inputs)))
   for j,u in enumerate([.025,.15,.33,.66]):stops.append((times[int(len(times)*u)][0],'c'+str(j+2)))
  p=b.new_page(viewport=dict(width=1152,height=648))
  errors=[]
  p.context.set_offline(True)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda e:errors.append(e.text[:240]) if e.type=='error' else None)
  p.goto(doc.as_uri()+'?manual'+suffix)
  p.evaluate("""inputs=>{
    let seed=480;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.g=__game;g.hide(true);window.route=inputs;window.prev=0;
  }""",inputs)
  for index,label in stops:
   state,data=p.evaluate("""index=>{
     g.advance(route.slice(prev,index));prev=index;g.paint();const s=g.sim;
     return [[s.clock,s.p.x,s.guard.x,s.duel?.mode,s.p.hp],document.querySelector('#c').toDataURL('image/webp',.975).split(',')[1]];
   }""",index)
   (out/(label+'.webp')).write_bytes(base64.b64decode(data))
   print(name,label,state,flush=True)
  assert not errors,errors
  p.close()
 b.close()

"""Browser test of the practice button, split display, scene, pause, and record guard."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,subprocess,sys,shutil,os
root=Path(__file__).resolve().parents[1]
doc=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html'
inputs=json.loads(subprocess.check_output(['node','test/skyway.cjs','--trace','practice'],cwd=root,text=True))
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for mobile in (True,False):
  p=b.new_page(viewport=({'width':873,'height':394} if mobile else {'width':1152,'height':648}),has_touch=mobile,is_mobile=mobile)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
  p.context.set_offline(True)
  p.goto(doc.as_uri()+'?manual&openExternalBrowser=1')
  p.evaluate("localStorage.setItem('night-street.last-train.1','3100')")
  press=p.tap if mobile else p.click
  def jump(target):
   press('#fxBtn')
   if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/menu'+str(mobile)+'.jpg')
   press(target)
   p.wait_for_function('window.__game&&__game.sim.sky.practice==='+('true' if target=='#plant' else 'false'))
  jump('#plant')
  assert p.evaluate('__game.sim.p.x===2856&&__game.sim.sector===2')
  assert 'openExternalBrowser=1' in p.url
  p.evaluate('inputs=>{window.g=__game;window.route=inputs;g.renderer.info.autoReset=false;}',inputs)
  def run(a,z):
   pose=p.evaluate("""([a,z])=>{
     g.advance(route.slice(a,z));g.renderer.info.reset();g.paint();
     const q=g.sim.sky;return [g.sim.p.x,g.sim.p.y,q.on,q.travel,g.S.cart.mesh.position.x,
        g.cam.lift,g.renderer.info.render.calls,q.split,g.sim.clock];
   }""",[a,z])
   if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/hud'+str(mobile)+str(z)+'.jpg',quality=92)
   return pose
  run(0,87)
  run(87,147)
  ride=run(147,273)
  assert ride[2]==1 and ride[3]>30 and abs(ride[3]+3608-ride[4])<.001 and ride[5]>15,ride
  assert '搬送台' in p.inner_text('#district')
  press('#fxBtn')
  p.evaluate('g.ticks(40)')
  assert p.evaluate('g.sim.sky.travel')==ride[3] and p.evaluate('g.sim.clock')==ride[-1]
  press('#resume')
  split=run(273,558)
  assert split[7]==532 and '上層突破' in p.inner_text('#split') and p.is_visible('#split'),split
  run(558,len(inputs))
  assert p.evaluate("g.sim.cleared&&!g.sim.record&&localStorage.getItem('night-street.last-train.1')==='3100'")
  assert '練習' in p.inner_text('#best')
  press('#again')
  p.wait_for_function('window.__game&&__game.sim.sky.practice&&!__game.sim.cleared')
  jump('#restart')
  assert p.evaluate('__game.sim.p.x===152&&__game.sim.best===3100')
  print('PASS',mobile,'practice, cart, pause, split, clear, preserve best, restart',ride,flush=True)
  p.close()
 b.close()
assert not errors,errors

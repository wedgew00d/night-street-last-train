"""Exercise the actual menus, both rulesets, manual replay and timer storage."""
from pathlib import Path
import json,os,shutil,sys,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html'
route=json.loads(subprocess.check_output(['node','test/gate.cjs','--trace'],cwd=root,text=True))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for mobile in (True,False):
  dim={'width':873,'height':394} if mobile else {'width':1152,'height':648}
  p=b.new_page(viewport=dim,has_touch=mobile,is_mobile=mobile)
  p.set_default_timeout(90000)
  errors=[]
  p.context.set_offline(True)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda e:errors.append(e.text[:260]) if e.type=='error' else None)
  p.on('request',lambda r:errors.append(r.url[:100]) if r.url.startswith('http') else None)
  p.goto(html.as_uri()+'?manual&openExternalBrowser=1')
  p.evaluate("localStorage.setItem('night-street.last-train.1','2800');localStorage.setItem('night-street.last-train.2','3180')")
  click=p.tap if mobile else p.click
  def picture(name):
   if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/'+name+str(mobile)+'.jpg',quality=97)
  def go(id):
   with p.expect_navigation(wait_until='load'):
    click(id)
   p.wait_for_function('!!window.__game')
   assert 'openExternalBrowser=1' in p.url
  click('#fxBtn')
  if mobile:click('#heroBtn')
  picture('menu')
  go('#gate')
  assert p.evaluate('window.__game.sim.gate && __game.sim.p.x===6016&&__game.sim.best===null')
  assert p.evaluate("__game.hero.look==='white'")==mobile
  p.evaluate('r=>{window.g=__game;window.r=r;window.t=0;g.renderer.info.autoReset=false;}',route)
  def sample(i,name):
   val=p.evaluate('''i=>{
     g.advance(r.slice(t,i));t=i;g.renderer.info.reset();g.paint();
     const s=g.sim,panel=document.querySelector('#enemyPanel');
     const rec=panel.getBoundingClientRect();
     return [s.duel.mode,s.duel.phase,s.guard.hp,s.p.hp,s.duel.deflect,panel.hidden,
      document.querySelector("#cue").textContent,g.renderer.info.render.calls,
      g.renderer.info.render.triangles,rec.x,rec.right];
   }''',i)
   assert val[3]==16 and val[8]>300 and val[9]>=0 and val[10]<=dim['width']
   print('sample',mobile,i,val,flush=True)
   picture(name)
   return val
  s=sample(81,'wind')
  assert s[0]=='wind' and not s[5] and 'ジャンプ' in s[6]
  click('#fxBtn')
  snap=p.evaluate('[g.sim.duel.age,g.sim.clock,g.sim.frame]')
  p.evaluate('g.ticks(20)')
  assert p.evaluate('[g.sim.duel.age,g.sim.clock,g.sim.frame]')==snap
  click('#resume')
  assert sample(214,'mark')[0]=='aim'
  assert sample(389,'pink')[0]=='fire'
  assert sample(411,'open')[:2]==['crack',1]
  assert sample(537,'again')[:2]==['wind',2]
  assert sample(856,'end')[4:6]==[2,True]
  p.evaluate('g.advance(r.slice(t));g.paint()')
  assert p.is_visible('#report') and '終着ゲート練習' in p.inner_text('#best')
  assert p.evaluate('g.sim.cleared && !g.sim.record && g.sim.best===null')
  assert p.evaluate("[1,2].map(i=>+localStorage.getItem('night-street.last-train.'+i))")==[2800,3180]
  go('#again');click('#fxBtn');go('#edition')
  assert p.evaluate('__game.sim.classic&&__game.sim.gate&&__game.sim.guard.hp===24')
  click('#fxBtn');go('#restart')
  assert p.evaluate('__game.sim.classic&&__game.sim.best===2800&&__game.sim.p.x===152')
  click('#fxBtn');go('#edition')
  assert p.evaluate('!__game.sim.classic&&__game.sim.best===3180&&__game.sim.guard.hp===56')
  assert not errors,errors
  print('PASS',mobile,'hero, gate, clock freeze, counters, HUD, restart, legacy, best',flush=True)
  p.close()
 b.close()

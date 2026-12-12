"""Offline start, difficulty, sound mix, automatic resolution and gate return."""
from pathlib import Path
import os,sys,json,subprocess,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
uri=(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'index.html').as_uri()
route=json.loads(subprocess.check_output(['node','test/gate.cjs','--trace','--rush'],cwd=root))
errors=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 for touch in [False,True]:
  w,h=(873,394) if touch else (1152,648)
  p=browser.new_page(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch)
  p.context.set_offline(True)
  p.set_default_timeout(60000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:errors.append(m.text[:150]) if m.type=='error' else None)
  p.on('request',lambda r:errors.append(r.url[:120]) if r.url.startswith('http') else None)
  act=p.tap if touch else p.click
  p.goto(uri+'?manual&title')
  assert p.evaluate('()=>{const g=__game;g.ticks(60);return g.atTitle&&!g.sim.frame&&!g.sim.clock&&!g.sim.hard}')
  if not touch:
   assert p.evaluate("""()=>{
    const g=__game,k=(i)=>document.body.dispatchEvent(new KeyboardEvent(i?'keydown':'keyup',{code:'KeyD',bubbles:true}));
    k(true);g.ticks(2);k(false);g.ticks(1);k(true);g.ticks(4);k(false);
    return !g.atTitle&&g.sim.p.dashT>0&&g.sim.p.vx===3.5
   }""")
   p.keyboard.press('Escape')
   assert p.is_visible('#fxPanel')
   for key,v in [('se',33),('rain',0),('bgm',68)]:
    p.eval_on_selector('#'+key+'Level',"(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))}",v)
   act('#quality')
   assert 'OFF' in p.inner_text('#auto')
   with p.expect_navigation():act('#home')
   assert p.evaluate('ZankoAudio.vol.se===33&&ZankoAudio.vol.rain===0&&ZankoAudio.vol.bgm===68&&__game.atTitle')
   assert '1×' in p.inner_text('#quality')
   p.keyboard.press('m')
   assert 'OFF' in p.inner_text('#titleAudio')
   p.keyboard.press('m')
   assert p.evaluate('ZankoAudio.vol.bgm===68')
   p.keyboard.press('r')
  else:
   for x,y in [(390,844),(667,375),(w,h)]:
    p.set_viewport_size({'width':x,'height':y})
    for id in ['go','trialPlant','trialGate','difficulty','titleAudio']:
     r=p.locator('#'+id).bounding_box()
     assert r['x']>=0 and r['x']+r['width']<=x+1 and r['y']>=0 and r['y']+r['height']<=y+1,(id,r,x,y)
   act('#difficulty')
  assert p.inner_text('#rule')=='RUSH' and '改' in p.inner_text('#trialGate')
  with p.expect_navigation():act('#trialGate')
  assert p.evaluate('!__game.atTitle&&__game.sim.hard&&__game.sim.gate')
  p.evaluate('r=>{__game.advance(r);__game.paint()}',route)
  assert p.is_visible('#report') and p.inner_text('#stampTitle')=='NO HIT'
  assert p.evaluate('__game.sim.cleared&&__game.sim.trip.air===3&&__game.sim.trip.parries===2&&__game.sim.duel.broken===2&&!__game.sim.best')
  with p.expect_navigation():act('#return')
  assert p.evaluate('__game.atTitle&&__game.sim.hard&&!__game.sim.gate')
  act('#difficulty');act('#go')
  assert p.evaluate('!__game.atTitle&&!__game.sim.hard&&!__game.sim.started')
  assert not errors,errors
  print('PASS',touch,'title, shortcuts, RUSH practice, split isolation, no hit, home and standard')
  p.close()
 browser.close()

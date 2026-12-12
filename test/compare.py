from playwright.sync_api import sync_playwright
import os, pathlib, shutil, sys
url=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'Night-Street-Compare-v071.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox'])
 for w,h in [(1366,768),(873,394),(390,844)]:
  touch=w<900
  p=b.new_page(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:errors.append(r.url[:50]) if r.url.startswith('http') else None)
  p.goto(url)
  p.wait_for_function('document.getElementById("left").naturalWidth>0')
  assert p.locator('#pair').get_attribute('aria-pressed')=='true'
  for i in range(6):
   p.locator('#tabs button').nth(i).click()
   p.evaluate('async()=>await Promise.all([...document.images].map(x=>x.decode()))')
   assert p.evaluate("document.getElementById('left').naturalWidth===document.getElementById('right').naturalWidth")
   assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1')
   assert p.evaluate("getComputedStyle(document.querySelector('#left')).transform!==getComputedStyle(document.querySelector('#right')).transform")
   before=p.locator('#left').get_attribute('src')
   if touch:p.tap('#old')
   else:p.click('#old')
   assert '旧ドット' in p.inner_text('#old') and p.locator('#left').get_attribute('src')!=before
   p.evaluate('document.querySelector("#left").decode()')
   assert p.evaluate("document.getElementById('left').naturalWidth===document.getElementById('right').naturalWidth")
   p.click('#old')
   assert ('0.7.1' if i<2 else '光跡') in p.inner_text('#old') and p.locator('#left').get_attribute('src')==before
  p.click('#zoom')
  r=p.locator('#viewport').bounding_box()
  x,y=r['x']+.76*r['width'],r['y']+.6*r['height']
  if touch:p.touchscreen.tap(x,y)
  else:p.mouse.click(x,y)
  print(w,'layout',r,'slider',p.locator('#viewport').get_attribute('aria-valuenow'),flush=True)
  assert abs(int(p.locator('#viewport').get_attribute('aria-valuenow'))-76)<2
  p.click('#zoom')
  assert p.locator('#zoom').get_attribute('aria-pressed')=='true'
  assert p.evaluate("getComputedStyle(document.getElementById('left')).transform.startsWith('matrix(3')")
  p.click('#zoom')
  p.click('#next')
  assert p.is_hidden('#old') and p.is_visible('#fresh')
  p.click('#prev')
  assert p.is_visible('#old') and p.is_hidden('#fresh')
  p.click('#split');assert p.is_visible('#handle')
  p.locator('#viewport').focus();p.keyboard.press('ArrowLeft');p.keyboard.press('Space');assert p.is_hidden('#old')
  assert not errors,errors
  p.close()
 b.close()

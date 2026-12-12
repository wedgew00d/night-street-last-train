"""Verify v0.7.0's shared setting can be replaced independently per actor."""
import os, sys, shutil
from pathlib import Path
doc=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'

from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 pg=b.new_page(viewport={'width':873,'height':394},device_scale_factor=2.55,is_mobile=True,has_touch=True)
 errors=[]
 pg.on('pageerror',lambda err:errors.append(str(err)))
 pg.goto(doc.as_uri()+'?manual')
 pg.evaluate("""()=>{
   localStorage.setItem('night-street-last-train.costume.1','classic');
   localStorage.setItem('night-street-last-train.action.1',JSON.stringify({modern:true,lens:false,rush:true,stroke:true,impact:true}));
 }""")
 pg.reload()
 pg.tap('#fxBtn')
 assert 'ドット' in pg.inner_text('#switchSkin')
 assert 'ON' in pg.inner_text('#switchAccent')
 assert '密着 8体' in pg.inner_text('#switchSpacing')
 pg.tap('#switchSpacing');assert '短め 4体' in pg.inner_text('#switchSpacing')
 pg.tap('#switchEcho');assert pg.is_disabled('#switchSpacing')
 pg.tap('#switchEcho')
 pg.tap('#switchFX');assert pg.is_disabled('#switchSpacing')
 pg.tap('#switchFX');assert '短め 4体' in pg.inner_text('#switchSpacing')
 assert pg.evaluate('!__game.FX.lens')
 pg.tap('#heroBtn'); assert 'ドット' in pg.inner_text('#switchSkin')
 pg.tap('#switchSkin');assert '精細' in pg.inner_text('#switchSkin')
 pg.tap('#heroBtn');assert 'ドット' in pg.inner_text('#switchSkin')
 pg.tap('#switchAccent');pg.reload()
 pg.tap('#fxBtn');assert 'ドット' in pg.inner_text('#switchSkin')
 assert 'OFF' in pg.inner_text('#switchAccent')
 assert '短め 4体' in pg.inner_text('#switchSpacing')
 pg.tap('#switchSpacing');assert '前回 4体' in pg.inner_text('#switchSpacing')
 pg.tap('#heroBtn');assert '精細' in pg.inner_text('#switchSkin')
 pg.tap('#resume')
 pg.evaluate('g=__game;g.hide(true);g.ticks(12);g.paint()')
 assert pg.evaluate('!g.FX.extra&&!g.FX.lens&&!!g.F.heroU.uSuit.value')
 print('PASS legacy shared preferences, change only hood, keep female dot, N off, reload on touch, retain lens preference')
 pg.keyboard.press('t')
 assert pg.evaluate("g.current.echo.profile.id==='dense'")
 pg.keyboard.press('g');pg.keyboard.press('t')
 assert pg.evaluate("g.current.echo.profile.id==='dense'")
 pg.keyboard.press('g');pg.keyboard.press('t');pg.reload()
 assert pg.evaluate("__game.current.echo.profile.id==='short'")
 print('PASS spacing, incompatible settings, reload, keyboard and touch')
 assert not errors,errors
 b.close()

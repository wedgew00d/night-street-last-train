"""python test/browser.py [standalone.html]  • requires Playwright + Chromium."""
from playwright.sync_api import sync_playwright
import os,sys,shutil,pathlib
path=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).resolve().parents[1]/'index.html').resolve()
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('BROWSER') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    def start(w,h,touch=False,manual=True):
        p=browser.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
        p.on('pageerror',lambda exc:errors.append(str(exc)))
        p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        p.on('requestfailed',lambda rq:errors.append(rq.url[:100]))
        p.on('request',lambda rq:errors.append('External URL '+rq.url[:70]) if rq.url.startswith('http') else None)
        p.goto(path.as_uri()+('?manual' if manual else ''))
        p.evaluate('window.g=window.__game;window.p=g.sim.p;window.t=n=>g.ticks(n);true')
        return p
    a=start(960,540)
    a.evaluate('g.paint()')
    # Exercise the actual handlers without timing the rendering back end.
    assert a.evaluate("""()=>{
        const key=(down,code)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
        const click=(down,button)=>document.querySelector('#frame').dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button,bubbles:true}));
        key(true,'KeyD');t(2);key(false,'KeyD');t(1);key(true,'KeyD');t(4);
        if(!p.dashT||p.vx!==3.5)return false;
        click(true,2);t(7);if(p.ground||!p.airFast)return false;
        click(false,2);t(4);click(true,2);t(2);if(!p.airDashT)return false;
        click(true,0);t(3);if(p.atk?.id!=='air')return false;
        click(false,0);click(false,2);key(false,'KeyD');t(64);
        return p.ground&&p.vx===0&&!p.atk;
    }"""
    )
    a.keyboard.press('h')
    assert a.evaluate('g.hero.look')=='white'
    a.keyboard.press('h')
    assert not a.evaluate('g.hero.look')
    a.keyboard.press('Escape')
    assert a.is_visible('#fxPanel')
    a.click('#quality')
    a.click('#resume')
    assert not a.is_visible('#fxPanel')
    assert a.evaluate("""()=>{
        g.pad([15,1]);t(6);const d=p.dashT;
        g.pad([15,0]);t(5);const air=p.airFast;
        g.pad([]);t(68);return !!d&&air&&p.vx===0;
    }""")
    assert a.evaluate("""()=>{
        g.place(218);g.advance([{interact:true},...Array(19).fill({})]);g.paint();return g.S.shutter.position.y>0;
    }""")
    assert a.evaluate("""()=>{
        g.place(374);g.advance([{interact:true},...Array(13).fill({})]);g.paint();return !!g.hud.panel;
    }""")
    a.keyboard.press('Escape')
    assert not a.evaluate('!!g.hud.panel')
    a.keyboard.press('p');a.evaluate('g.paint()');assert not a.evaluate('g.FX.on')
    a.keyboard.press('p');a.evaluate('g.paint()')
    print('PASS double tap, right mouse jump / air dash, simultaneous slash, gamepad, actor swap, pause, graphics, shutter, terminal',flush=True)
    a.close()
    b=start(873,394,True)
    b.evaluate('g.paint()')
    # Chromium touch IDs, not mouse emulation: left stick plus dash, then jump.
    c=b.context.new_cdp_session(b)
    def send(name,*points):
        c.send('Input.dispatchTouchEvent',dict(type='touch'+name,touchPoints=[{'id':i,'x':x,'y':y} for i,x,y in points]))
    left=(1,75,295);right=(1,131,295)
    def point(name,i):
        rect=b.locator('.tbtn.'+name).bounding_box()
        return (i,rect['x']+rect['width']/2,rect['y']+rect['height']/2)
    dash,jump,attack=point('dash',2),point('jump',3),point('attack',4)
    send('Start',left);send('Move',right);send('Start',right,dash);b.evaluate('t(3)')
    assert b.evaluate('p.dashT>0&&p.vx===3.5')
    send('End',dash);b.evaluate('t(4)');assert b.evaluate('p.dashT>0')
    send('Start',right,jump);b.evaluate('t(7)');assert b.evaluate('!p.ground&&p.airFast')
    send('End');b.evaluate('t(72)');assert b.evaluate('p.ground&&p.vx===0')
    send('Start',attack);b.evaluate('t(4)');assert b.evaluate('!!p.atk')
    # Input.dispatchTouchEvent can return before the browser dispatches
    # pointercancel. Don't run 42 manual ticks until the event has arrived.
    b.evaluate("addEventListener('pointercancel',()=>window.cancelled=true,{once:true})")
    send('Cancel')
    b.wait_for_function("window.cancelled===true",timeout=5000)
    b.evaluate('t(42)')
    assert b.evaluate('!p.atk&&!p.charge&&p.vx===0'), b.evaluate('[p.atk,p.charge,p.vx]')
    b.touchscreen.tap(838,33)
    assert b.is_visible('#fxPanel')
    b.tap('#resume')
    b.set_viewport_size({'width':390,'height':844});b.evaluate('g.layout();g.paint()')
    assert b.evaluate('document.querySelector("#frame").classList.contains("band")')
    print('PASS touch multitap, dash latch, jump, cancel, release, pause, resize',flush=True)
    b.close()
    live=start(800,450,False,False)
    assert live.evaluate('g.atTitle && g.sim.frame===0') and live.is_visible('#go')
    live.keyboard.down('d');live.wait_for_function('g.sim.p.x>160',timeout=45000);live.keyboard.up('d')
    print('PASS real time loop',flush=True)
    browser.close()
assert not errors,errors

"""The guest's whole journey in WebKit (Safari's engine), at iPhone size. Needs: webkit2gtk-driver, xvfb, selenium.
Usage: KEY=<couple key> xvfb-run -s "-screen 0 1400x1000x24" python3 tests/webkit.py"""
import os, sys, time, json, urllib.request
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.actions.pointer_input import PointerInput
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
BASE, E = 'http://127.0.0.1:8788', '/e/naadira-muhammed'
KEY = os.environ.get('KEY', 'testkey123testkey123testkey123AA')   # the local test key, made up
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots/webkit/'); os.makedirs(OUT, exist_ok=True)

def admin(body):
    r = urllib.request.Request(f'{BASE}/api{E}/admin/settings', json.dumps(body).encode(), {'x-admin-key': KEY, 'content-type': 'application/json'}, method='PUT')
    return urllib.request.urlopen(r).status

o = webdriver.WebKitGTKOptions(); o.binary_location = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'
o.add_argument('--automation'); o.set_capability('pageLoadStrategy', 'eager')
d = webdriver.WebKitGTK(options=o, service=webdriver.WebKitGTKService('/usr/bin/WebKitWebDriver'))
d.set_window_size(390, 720); d.set_script_timeout(60)
js = d.execute_script
HOOK = "window.__e=window.__e||[];addEventListener('error',e=>__e.push(e.message||('load '+(e.target.src||e.target.href))),true);addEventListener('unhandledrejection',e=>__e.push('reject '+(e.reason&&e.reason.message||e.reason)));"
errs = []
def shot(n): d.save_screenshot(OUT + n + '.png')
def go(p): d.get(BASE + p); js(HOOK)
def wait(css, t=30): return WebDriverWait(d, t).until(lambda x: x.find_elements(By.CSS_SELECTOR, css) and x.find_elements(By.CSS_SELECTOR, css)[0])
def click(css): js("arguments[0].click()", wait(css))
def text(t): js("[...document.querySelectorAll('button,a')].find(b=>b.textContent.trim()===arguments[0]).click()", t)
def step(name, f):
    t = time.time()
    try: r = f(); print(f'ok   {name} {time.time()-t:.1f}s', r if r is not None else '')
    except Exception as e: print('FAIL', name, type(e).__name__, str(e).split('\n')[0][:200]); shot('fail-' + name.replace(' ', '-'))
    try: errs.extend((name, x) for x in js("const x=window.__e||[];window.__e=[];return x"))
    except Exception: pass

admin({'developMode': 'later', 'developAt': '2027-03-14T07:00:00Z', 'ownRoll': 'after'})
def welcome():
    go(E); wait('#name'); time.sleep(2.5); shot('01-welcome')
    return js("return {ua:navigator.userAgent.slice(-60),w:innerWidth,h:innerHeight,scrolls:document.documentElement.scrollHeight>innerHeight+1,wide:document.documentElement.scrollWidth>innerWidth}")
step('welcome', welcome)
def join(): wait('#name').send_keys('Safi'); wait('button[type=submit]').click(); wait('.shutter'); time.sleep(1.5); shot('02-camera')
step('join', join)
def nocam():
    ActionChains(d).move_to_element(wait('.shutter')).click().perform(); time.sleep(2); shot('03-after-refusal')
    return js("return {cls:document.querySelector('.view.cam').className, pending:document.querySelector('.pending').textContent}")
step('camera refused', nocam)
def fill():
    return d.execute_async_script("""const done=arguments[0];(async()=>{const {send}=await import('/js/queue.js');let bad=[];for(let i=0;i<26;i++){const r=await fetch('/samples/'+String(i%39+1).padStart(2,'0')+'.jpg');const x=await send(await r.blob(),'webkit-'+Date.now()+'-'+i);if(!x.ok)bad.push(x.status)}done(bad)})().catch(e=>done(String(e)))""")
step('send 26 frames', fill)
def reel():
    go(E); time.sleep(2); click('.last'); time.sleep(1.5); shot('04-reel')
step('reel', reel)
def native():
    go(E); wait('input[type=file]'); time.sleep(1)
    js("""window.__file=async()=>{const r=await fetch('/samples/03.jpg');const f=new File([await r.blob()],'a.jpg',{type:'image/jpeg'});const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('input[type=file]');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}))};__file()""")
    time.sleep(.6); shot('05-native-shot')
    for n in 'abcd': time.sleep(2.2); shot('06-ending-' + n)
    return js("return document.querySelector('h1')?.textContent")
step('27th by phone camera, ending', native)
def seal():
  text('Write by hand')
  js("const p=document.querySelector('.ink-pad'),b=p.getBoundingClientRect();p.setPointerCapture=()=>{};const f=(n,x,y)=>p.dispatchEvent(new PointerEvent(n,{clientX:b.left+x*b.width,clientY:b.top+y*b.height,pointerId:1,bubbles:true}));f('pointerdown',.2,.5);for(let i=1;i<30;i++)f('pointermove',.2+i*.02,.5+Math.sin(i/2)*.15);f('pointerup',.8,.5)")
  shot('06b-written'); text('Seal the roll'); time.sleep(3); shot('07-sealed'); return js("return {tin:!!document.querySelector('.canister canvas'),sending:document.querySelector('.sending').textContent,h1:document.querySelector('h1').textContent}")
step('sealed', seal)
def remind():
    r = d.execute_async_script("const done=arguments[0];fetch('/api/e/naadira-muhammed/reminder').then(async r=>done([r.headers.get('content-type'),await r.text()]))")
    link = 'http' + ''.join(r[1].replace('\r', '').replace('\n ', '')).split('URL:http')[1].split('\n')[0]
    d.delete_all_cookies(); d.get(BASE + '/samples/01.jpg'); d.get(link); wait('.sealed h1'); js(HOOK); time.sleep(1)
    return r[0], js("return location.pathname+location.hash+' | '+document.querySelector('h1').textContent")
step('calendar link in a fresh browser', remind)
def morning():
    admin({'developMode': 'instant'}); go(E); time.sleep(1.2); shot('08-morning-a'); time.sleep(1.5); shot('08-morning-b')
    wait('.lightbox'); time.sleep(.8); shot('09-developing'); time.sleep(6); shot('10-roll')
    return js("return [...document.querySelectorAll('.lightbox img')].filter(i=>i.naturalWidth<2).length+' empty of '+document.querySelectorAll('.lightbox img').length")
step('morning', morning)
def draw():
    js("""const im=document.querySelectorAll('.lightbox img[data-id]')[1],s=im.closest('.lightbox')||im,b=im.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2,r=b.width*.38;
    const ev=(t,x,y)=>document.elementFromPoint(x,y).dispatchEvent(new PointerEvent(t,{bubbles:true,composed:true,cancelable:true,pointerId:1,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,buttons:1}));
    ev('pointerdown',cx,cy-r);for(let a=0;a<=22;a++)ev('pointermove',cx+r*Math.sin(a/3.4),cy-r*Math.cos(a/3.4));ev('pointerup',cx,cy-r);""")
    time.sleep(1.6); shot('11-circled'); return js("return document.querySelector('.sheet-status').textContent")
step('circle', draw)
def view():
    js("document.querySelectorAll('.lightbox img[data-id]')[3].dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))"); time.sleep(1.4); click('.v-ring'); time.sleep(1); shot('12-viewer'); text('Close'); time.sleep(.6)
    return js("return document.querySelector('.sheet-status').textContent+' viewers:'+document.querySelectorAll('.viewer').length")
step('viewer', view)
def album():
    text('Album'); time.sleep(3); shot('13-album'); js("document.querySelectorAll('.album-grid button')[2].click()"); time.sleep(1.5); shot('14-album-viewer'); text('Close')
    return js("return {n:document.querySelectorAll('.album-grid button').length,wide:document.documentElement.scrollWidth-innerWidth}")
step('album', album)
def paper(): time.sleep(.5); text('Paper'); time.sleep(5); shot('15-paper'); return js("return {pages:document.querySelectorAll('.page').length,photos:[...document.querySelectorAll('.page .still')].filter(i=>i.naturalWidth>1).length,wide:document.documentElement.scrollWidth-innerWidth}")
step('paper', paper)
def couple():
    go(E + '/couple#' + KEY); wait('.now'); time.sleep(2.5); shot('16-tonight'); r = {}
    for t in ['Photos', 'Keepsakes', 'Set up']:
        js("[...document.querySelectorAll('.portal-nav button')].find(b=>b.textContent===arguments[0]).click()", t); time.sleep(1.8); shot('17-' + t.replace(' ', '')); r[t] = js("return document.documentElement.scrollWidth-innerWidth")
    for i, t in enumerate(['times', 'cards', 'look']):
        js("document.querySelectorAll('.item')[arguments[0]].click()", i); time.sleep(1.5); shot('18-' + t); r[t] = js("return document.documentElement.scrollWidth-innerWidth"); js("document.querySelector('.back').click()"); time.sleep(.8)
    return r
step('couple', couple)
def pdf():
    d.set_script_timeout(60)
    return d.execute_async_script("""const done=arguments[0];(async()=>{const [{paperFile},{pages},{api}]=await Promise.all([import('/js/paper-pdf.js'),import('/js/paper-pages.js'),import('/js/api.js')]);
      const a=api.admin(decodeURIComponent(location.hash.slice(1))),data=await a.paper();const f=await paperFile({event:data.event,sheets:pages(data),src:(i,s)=>a.photo(i,s),edge:w=>w>260?1600:w>170?1000:undefined});return {type:f.type,kb:Math.round(f.size/1024)}})().then(done,e=>done(String(e)))""")
step('pdf', pdf)
print('errors:', errs); d.quit()

import os, time, shutil, sys
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
tag = sys.argv[1] if len(sys.argv)>1 else '390'
URL = sys.argv[2] if len(sys.argv)>2 else None
W,H = {'360':(360,640),'390':(390,844),'1280':(1280,800)}[tag]
stamp = int(time.time())
if URL is None:
    dst='/workspace/downloads/bs_probe_%d.html' % stamp; shutil.copy('/workspace/downloads/battle-stones.html', dst); URL='file://'+dst
else: dst=None
paths={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':W,'height':H})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('C:'+m.text) if m.type=='error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(700)
    pg.evaluate("()=>localStorage.clear()")
    pg.reload(wait_until='load'); pg.wait_for_timeout(600)
    def shot(name):
        f=f'shots/v{stamp}_{tag}_{name}.png'; pg.screenshot(path=f); paths[name]=f; return f
    shot('title')
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300); shot('map')
    pg.click('[data-map="0"]'); pg.wait_for_timeout(300); shot('sheet')
    pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(700); shot('deploy')
    pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(9000)
    pg.evaluate("""()=>{ const e=window.BS.App.engine; e.units.filter(u=>u.side===0&&u.type.key==='arch').forEach(u=>{const t=e.nearestEnemyUnit(u,400); if(t)e.order(u,'volley',t.x,t.y,t);}); }""")
    pg.wait_for_timeout(2200); shot('volley')
    pg.wait_for_timeout(8000); shot('battle')
    pg.evaluate("""()=>{ const e=window.BS.App.engine; e.units.filter(u=>u.side===1).forEach(u=>u.morale=0.01); }""")
    pg.wait_for_timeout(2600); shot('result')
    print(tag, 'errs', errs[:3])
    for k,v in paths.items(): print(k, v)
    b.close()
if dst: os.remove(dst)

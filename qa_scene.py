import os, time, shutil, sys
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
tag = sys.argv[1] if len(sys.argv)>1 else '390'
W,H = (390,844) if tag=='390' else (1280,800)
dst='/workspace/downloads/bs_probe_%d.html' % time.time()
shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':W,'height':H})
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("file://"+dst, wait_until='load'); pg.wait_for_timeout(600)
    pg.evaluate("()=>localStorage.clear()")
    pg.evaluate("()=>{ window.BS.App.save = null; }")
    pg.reload(wait_until='load'); pg.wait_for_timeout(500)
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300)
    pg.click('[data-map="0"]'); pg.wait_for_timeout(300)
    pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'shots/s_{tag}_deploy.png')
    pg.click('[data-act="start-battle"]')
    for i,t in enumerate([6,14,26,40]):
        pg.wait_for_timeout(t*1000 - (0 if i==0 else [6,14,26,40][i-1]*1000))
        pg.screenshot(path=f'shots/s_{tag}_t{t}.png')
    print('errs1', errs)
    print(pg.evaluate("() => {const e=window.BS.App.engine; return {t:Math.round(e.t), a:e.strength(0).men, en:e.strength(1).men};}"))
    b.close()
os.remove(dst)

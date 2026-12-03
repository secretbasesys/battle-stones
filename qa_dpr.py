import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844}, device_scale_factor=3, is_mobile=True, has_touch=True)
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(700)
    pg.evaluate("()=>localStorage.clear()")
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300)
    pg.click('[data-map="0"]'); pg.wait_for_timeout(250)
    pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(700)
    pg.screenshot(path='shots/dpr3_deploy.png')
    pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(9000)
    pg.screenshot(path='shots/dpr3_battle.png')
    print('errs', errs[:3], pg.evaluate("()=>({dpr:window.devicePixelRatio, cw:document.querySelector('#cv').width, cssw:document.querySelector('#cv').clientWidth})"))
    b.close()
os.remove(dst)

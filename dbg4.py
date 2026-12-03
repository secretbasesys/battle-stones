import os, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR', e))
    pg.goto("file:///workspace/downloads/battle-stones.html?v=%d" % time.time(), wait_until='load'); pg.wait_for_timeout(500)
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(400)
    print('nodes', pg.eval_on_selector_all('[data-map]', 'els=>els.length'))
    print('node0 visible', pg.is_visible('[data-map="0"]'))
    pg.click('[data-map="0"]'); pg.wait_for_timeout(400)
    print('sheet on', pg.is_visible('#overlay'), pg.eval_on_selector('#overlay','e=>e.className'))
    print('deploy-sel', pg.is_visible('[data-act="deploy-sel"]'))
    pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(700)
    print('start-battle visible', pg.is_visible('[data-act="start-battle"]'), pg.eval_on_selector('#deployBar','e=>e.className'))
    pg.screenshot(path='shots/dbg_deploy.png')
    b.close()

import os, time, shutil, sys, random
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
tag='1280'
dst='/workspace/downloads/bs_probe_%d.html' % time.time()
shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':1280,'height':800})
    pg.goto("file://"+dst, wait_until='load'); pg.wait_for_timeout(500)
    pg.evaluate("()=>localStorage.clear()")
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300)
    pg.click('[data-map="0"]'); pg.wait_for_timeout(300)
    pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(700)
    pg.click('[data-act="start-battle"]')
    pg.wait_for_timeout(11000)
    pg.screenshot(path='shots/hero_a_%d.png' % random.randint(1000,9999))
    pg.wait_for_timeout(4000)
    pg.screenshot(path='shots/hero_%d.png' % random.randint(1000,9999))
    b.close()
os.remove(dst)

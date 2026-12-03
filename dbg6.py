import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time()
shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.goto("file://"+dst, wait_until='load')
    pg.wait_for_timeout(600)
    print('has 0.175:', pg.evaluate("() => document.documentElement.innerHTML.indexOf('0.175')>=0"))
    print('stones:', pg.evaluate("() => document.querySelector('#titleCv').width"))
    pg.screenshot(path='shots/title_v3.png')
    b.close()
os.remove(dst)

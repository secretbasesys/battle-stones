import os, time, shutil, random
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time()
shutil.copy('/workspace/downloads/battle-stones.html', dst)
name = 'shots/t_%d.png' % random.randint(1000,9999)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR', e))
    pg.on('console', lambda m: print('CONS', m.type, m.text) if m.type=='error' else None)
    pg.goto("file://"+dst, wait_until='load')
    pg.wait_for_timeout(900)
    print('screen', pg.evaluate("()=>window.BS.App.screen"))
    print('shot', name)
    pg.screenshot(path=name)
    b.close()
os.remove(dst)

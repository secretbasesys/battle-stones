import os, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.goto("file:///workspace/downloads/battle-stones.html?v=%d" % time.time(), wait_until='load')
    pg.wait_for_timeout(400)
    print(pg.evaluate("(cfg) => { return [JSON.stringify(cfg), typeof BS.FIELDS, BS.FIELDS[cfg.field] ? BS.FIELDS[cfg.field].id : 'none']; }", {'field':'dawn'}))
    b.close()

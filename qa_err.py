import os, sys, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
URL = "file:///workspace/downloads/battle-stones.html?v=" + str(int(time.time()))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    page = b.new_page(viewport={'width':360,'height':640})
    page.on('pageerror', lambda e: print("PAGEERR:", e.stack if hasattr(e,'stack') else e))
    page.on('console', lambda m: print("CONS", m.type, m.text) if m.type=='error' else None)
    page.goto(URL, wait_until='load'); page.wait_for_timeout(600)
    page.click('[data-act="campaign"]'); page.wait_for_timeout(300)
    page.click('[data-act="deploy"]'); page.wait_for_timeout(600)
    page.click('[data-act="start-battle"]'); page.wait_for_timeout(2500)
    b.close()

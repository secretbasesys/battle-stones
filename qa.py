import os, sys, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/battle-stones.html?v=" + str(int(time.time()))
SHOTS = os.path.join(ROOT, "shots")
os.makedirs(SHOTS, exist_ok=True)
SIZES = [(360, 640, "360"), (390, 844, "390"), (1280, 800, "1280")]
ONLY = os.environ.get("ONLY", "")

errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for w, h, tag in SIZES:
        if ONLY and ONLY != tag:
            continue
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
        page.on('pageerror', lambda e, t=tag: errs.append(t + ' PAGE:' + str(e)))
        page.on('console', lambda m, t=tag: errs.append(t + ' CONS:' + m.text) if m.type == 'error' else None)
        page.goto(URL, wait_until='load')
        page.wait_for_timeout(800)
        page.screenshot(path=f"{SHOTS}/q_{tag}_title.png")
        page.click('[data-act="campaign"]')
        page.wait_for_timeout(400)
        page.screenshot(path=f"{SHOTS}/q_{tag}_map.png")
        page.click('[data-map="0"]')
        page.wait_for_timeout(350)
        page.screenshot(path=f"{SHOTS}/q_{tag}_sheet.png")
        page.click('[data-act="deploy-sel"]')
        page.wait_for_timeout(900)
        page.screenshot(path=f"{SHOTS}/q_{tag}_deploy.png")
        info = page.evaluate("""() => { const a=window.BS.App; return {units:a.engine.units.length, soldiers:a.engine.soldiers.length, W:a.engine.W, H:a.engine.H, D:a.engine.D, ally:a.engine.units.filter(u=>u.side===0).map(u=>[u.name,u.x|0,u.y|0]) }; }""")
        print(tag, "deploy", info)
        page.click('[data-act="start-battle"]')
        page.wait_for_timeout(2500)
        page.screenshot(path=f"{SHOTS}/q_{tag}_battle1.png")
        # select a unit then order attack on enemy
        page.evaluate("""() => { const a=window.BS.App; const u=a.engine.units.find(x=>x.side===0 && x.type.key==='cav'); a.selected=u; }""")
        page.wait_for_timeout(300)
        # drag from own unit to enemy
        box = page.query_selector('#cv').bounding_box()
        pt = page.evaluate("""() => { const a=window.BS.App; const u=a.selected; const e=a.engine.units.find(x=>x.side===1); const r=document.querySelector('#cv').getBoundingClientRect(); return {x1:u.x+r.left, y1:u.y+r.top, x2:e.x+r.left, y2:e.y+r.top}; }""")
        page.mouse.move(pt['x1'], pt['y1'])
        page.mouse.down()
        page.mouse.move(pt['x2'], pt['y2'], steps=10)
        page.wait_for_timeout(200)
        page.screenshot(path=f"{SHOTS}/q_{tag}_drag.png")
        page.mouse.up()
        page.wait_for_timeout(3000)
        page.screenshot(path=f"{SHOTS}/q_{tag}_battle2.png")
        st = page.evaluate("""() => { const e=window.BS.App.engine; return {t:Math.round(e.t), order:(e.units.find(u=>u.side===0&&u.type.key==='cav')||{}).order, ally:e.strength(0), enemy:e.strength(1)}; }""")
        print(tag, "state", st)
        ov = page.evaluate("""() => ({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, sh:document.documentElement.scrollHeight, ch:document.documentElement.clientHeight})""")
        print(tag, "overflow", ov)
        page.close()
    b.close()

print("ERRORS:", len(errs))
for e in errs[:30]:
    print("  ", e)

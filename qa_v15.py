import os, sys, time, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/battle-stones.html?v=" + str(int(time.time()))
SHOTS = os.path.join(ROOT, "shots", "v15")
os.makedirs(SHOTS, exist_ok=True)
SIZES = [(360, 640, "360"), (390, 844, "390"), (1280, 800, "1280")]
ONLY = os.environ.get("ONLY", "")
errs = []

def log(*a):
    print(*a)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for w, h, tag in SIZES:
        if ONLY and ONLY != tag:
            continue
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('pageerror', lambda e, t=tag: errs.append(t + ' PAGE:' + str(e)))
        pg.on('console', lambda m, t=tag: errs.append(t + ' CONS:' + m.text) if m.type == 'error' else None)
        pg.goto(URL, wait_until='load')
        pg.wait_for_timeout(600)
        pg.evaluate("() => localStorage.clear()")
        pg.reload(wait_until='load')
        pg.wait_for_timeout(700)
        pg.screenshot(path=f"{SHOTS}/{tag}_title.png")
        pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300)
        # jump to field 5 (hill, heavy troops)
        pg.evaluate("() => { const a=window.BS.App; a.save.progress=7; a.mapSel=4; a.show('map'); }")
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{SHOTS}/{tag}_map.png")
        pg.evaluate("() => { window.BS.App.openFieldSheet(4); }")
        pg.wait_for_timeout(250)
        pg.screenshot(path=f"{SHOTS}/{tag}_sheet_heavy.png")
        pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(700)
        chk = pg.evaluate("""() => { const e=window.BS.App.engine; return {deploy:e.deploy, units:e.units.length, sc:e.sc,
            heavy:e.units.filter(u=>u.type.key==='heavy').length, D:e.D}; }""")
        log(tag, "deploy", json.dumps(chk))
        pg.screenshot(path=f"{SHOTS}/{tag}_deploy.png")
        # diagonal formation on selected unit
        pg.evaluate("""() => { const a=window.BS.App; a.selected = a.engine.units.find(u=>u.side===0); }""")
        pg.click('[data-act="face-diag-left"]'); pg.wait_for_timeout(350)
        face = pg.evaluate("() => window.BS.App.engine.units.filter(u=>u.side===0).map(u=>+u.facing.toFixed(2))")
        log(tag, "facing", face)
        pg.screenshot(path=f"{SHOTS}/{tag}_diag.png")
        # archer ring
        pg.evaluate("""() => { const a=window.BS.App; a.selected = a.engine.units.find(u=>u.side===0 && u.type.key==='arch'); }""")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{SHOTS}/{tag}_archer_ring.png")
        # start battle
        pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(1200)
        pg.evaluate("() => { window.BS.App.engine.speed = 2; }")
        pg.wait_for_timeout(6000)
        pg.screenshot(path=f"{SHOTS}/{tag}_battle.png")
        pg.click('[data-act="bulwark"]'); pg.wait_for_timeout(900)
        st = pg.evaluate("""() => { const e=window.BS.App.engine; const s=e.soldiers[0];
            return {bulwarkCd:Math.round(e.bulwarkCd), anyBulwark:e.units.filter(u=>u.bulwarkT>0).length, sc:e.sc,
                    ms:e.milestones.length, focus:!!e.focus}; }""")
        log(tag, "ability", json.dumps(st))
        pg.screenshot(path=f"{SHOTS}/{tag}_bulwark.png")
        # force a spotlight + end
        pg.evaluate("""() => { const e=window.BS.App.engine; e.milestone('연쇄 붕괴 · 적 3개 부대가 잇따라 무너졌다','good', e.W*0.5, e.H*0.4, 2, 1.14); }""")
        pg.wait_for_timeout(320)
        pg.screenshot(path=f"{SHOTS}/{tag}_highlight.png")
        pg.wait_for_timeout(1200)
        pg.evaluate("() => { const e=window.BS.App.engine; e.finish(true, '적군 붕괴'); }")
        pg.wait_for_timeout(1300)
        pg.screenshot(path=f"{SHOTS}/{tag}_result.png")
        res = pg.evaluate("""() => { const r=window.BS.App.engine.result;
            return {mvp:r.mvp && [r.mvp.name,r.mvp.score,r.mvp.kills,r.mvp.routed,r.mvp.dmg],
                    rows:r.units.length, hl:r.topMoments.length,
                    tableRows:document.querySelectorAll('table.bstat tbody tr').length,
                    sheetOverflow: (()=>{const s=document.querySelector('.sheet'); return s? s.scrollHeight - s.clientHeight : -1;})()}; }""")
        log(tag, "result", json.dumps(res))
        ov = pg.evaluate("() => ({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, sh:document.documentElement.scrollHeight, ch:document.documentElement.clientHeight})")
        log(tag, "overflow", json.dumps(ov))
        pg.close()
    b.close()

log("ERRORS:", len(errs))
for e in errs[:20]:
    log("  ", e)

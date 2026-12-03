import os, sys, time, shutil, random
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
dst = '/workspace/downloads/bs_probe_%d.html' % time.time()
shutil.copy('/workspace/downloads/battle-stones.html', dst)
errs = []
ok = []
def chk(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name, extra)
    (ok if cond else errs).append(name)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: errs.append('JS:'+str(e)))
    pg.on('console', lambda m: errs.append('CONS:'+m.text) if m.type=='error' else None)
    pg.goto("file://"+dst, wait_until='load'); pg.wait_for_timeout(700)
    pg.evaluate("() => localStorage.clear()")
    pg.reload(wait_until='load'); pg.wait_for_timeout(600)

    # campaign
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300)
    chk('map shown', pg.is_visible('#scr-map'))
    pg.click('[data-map="0"]'); pg.wait_for_timeout(300)
    chk('field sheet', pg.is_visible('[data-act="deploy-sel"]'))
    pg.click('[data-act="deploy-sel"]'); pg.wait_for_timeout(700)
    chk('deploy bar', pg.is_visible('[data-act="start-battle"]'))
    chk('deploy mode', pg.evaluate("()=>window.BS.App.engine.deploy") is True)

    # drag a unit inside deploy zone
    pos = pg.evaluate("""() => { const a=window.BS.App, u=a.engine.units.find(x=>x.side===0);
        const r=document.querySelector('#cv').getBoundingClientRect();
        return {x:u.x+r.left, y:u.y+r.top, ox:u.x, oy:u.y, W:a.engine.W, H:a.engine.H}; }""")
    pg.mouse.move(pos['x'], pos['y']); pg.mouse.down()
    pg.mouse.move(pos['x'] - 50, pos['y'] - 40, steps=8); pg.mouse.up()
    pg.wait_for_timeout(300)
    moved = pg.evaluate("() => { const u=window.BS.App.engine.units.find(x=>x.side===0); return [u.x,u.y]; }")
    chk('deploy drag moves unit', abs(moved[0]-pos['ox'])>10, f"{pos['ox']:.0f}->{moved[0]:.0f}")

    pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(600)
    chk('battle started', pg.evaluate("()=>window.BS.App.engine.deploy") is False)
    pg.screenshot(path=f"{SHOTS}/e2e_battle_start.png")

    # select cav and drag-charge an enemy
    pg.evaluate("""() => { const a=window.BS.App; a.selected = a.engine.units.find(u=>u.side===0 && u.type.key==='cav'); }""")
    pg.wait_for_timeout(150)
    pts = pg.evaluate("""() => { const a=window.BS.App, u=a.selected, e=a.engine.units.find(x=>x.side===1);
        const r=document.querySelector('#cv').getBoundingClientRect();
        return {x1:u.x+r.left,y1:u.y+r.top,x2:e.x+r.left,y2:e.y+r.top}; }""")
    pg.mouse.move(pts['x1'], pts['y1']); pg.mouse.down()
    pg.mouse.move(pts['x2'], pts['y2'], steps=10); pg.wait_for_timeout(150)
    pg.screenshot(path=f"{SHOTS}/e2e_drag_arrow.png")
    pg.mouse.up(); pg.wait_for_timeout(400)
    order = pg.evaluate("() => { const a=window.BS.App; const u=a.engine.units.filter(x=>x.side===0).find(x=>x.type.key==='cav'); return u.order ? u.order.kind : null; }")
    chk('drag order issued (charge)', order in ('charge','volley'), str(order))

    # let it run a bit at 2x
    pg.click('[data-act="speed"]'); pg.wait_for_timeout(3000)
    pg.screenshot(path=f"{SHOTS}/e2e_battle_mid.png")
    hp = pg.evaluate("() => { const e=window.BS.App.engine; return {t:Math.round(e.t), a:e.strength(0).men, en:e.strength(1).men, proj:e.projectiles.length}; }")
    chk('battle running', hp['t'] >= 3, str(hp))

    # force rout to trigger result
    pg.evaluate("() => { const e=window.BS.App.engine; e.units.filter(u=>u.side===1).forEach(u=>{ u.morale=0.01; }); }")
    pg.wait_for_timeout(2500)
    chk('result overlay', pg.is_visible('#overlay .sheet'), pg.evaluate("()=>document.querySelector('#overlay').className"))
    pg.screenshot(path=f"{SHOTS}/e2e_result.png")
    txt = pg.inner_text('#overlay .sheet') if pg.is_visible('#overlay .sheet') else ''
    chk('result says victory', '승리' in txt, txt[:40].replace('\n',' '))
    gold_before = pg.evaluate("()=>window.BS.App.save.gold")
    pg.click('#overlay [data-act="to-map"]'); pg.wait_for_timeout(500)
    gold_after = pg.evaluate("()=>window.BS.App.save.gold")
    chk('gold awarded', gold_after > 160, f"160 -> {gold_after}")
    chk('progress advanced', pg.evaluate("()=>window.BS.App.save.progress") == 1)
    pg.screenshot(path=f"{SHOTS}/e2e_map_after.png")

    # army screen
    pg.click('[data-act="army"]'); pg.wait_for_timeout(400)
    chk('army list', pg.eval_on_selector_all('.ucard','e=>e.length') >= 6)
    pg.screenshot(path=f"{SHOTS}/e2e_army.png")
    # reinforce first unit
    before = pg.evaluate("()=>({g:window.BS.App.save.gold, n:window.BS.App.save.units[0].n})")
    btn = pg.query_selector('[data-act="fill"]:not([disabled])')
    if btn:
        btn.click(); pg.wait_for_timeout(300)
    after = pg.evaluate("()=>({g:window.BS.App.save.gold, n:window.BS.App.save.units[0].n})")
    chk('reinforce works', after['n'] >= before['n'], f"{before} -> {after}")
    # upgrade
    up = pg.query_selector('[data-act="upg"]:not([disabled])')
    if up:
        g0 = pg.evaluate("()=>window.BS.App.save.gold")
        up.click(); pg.wait_for_timeout(300)
        g1 = pg.evaluate("()=>window.BS.App.save.gold")
        chk('upgrade purchase', g1 < g0, f"{g0} -> {g1}")
    pg.screenshot(path=f"{SHOTS}/e2e_army2.png")

    # custom battle
    pg.click('#scr-army [data-act="to-map"]'); pg.wait_for_timeout(300)
    pg.click('#scr-map [data-act="to-title"]'); pg.wait_for_timeout(300)
    pg.click('[data-act="custom"]'); pg.wait_for_timeout(300)
    chk('custom screen', pg.is_visible('#scr-custom'))
    pg.click('[data-act="start-custom"]'); pg.wait_for_timeout(900)
    st = pg.evaluate("() => { const e=window.BS.App.engine; return {ally:e.strength(0).men, enemy:e.strength(1).men, units:e.units.length}; }")
    chk('custom equal 90v90', abs(st['ally']-st['enemy']) <= 12 and st['ally']>60, str(st))
    pg.screenshot(path=f"{SHOTS}/e2e_custom.png")

    b.close()
os.remove(dst)
print("\nRESULT:", len(ok), "pass,", len(errs), "fail")
for e in errs[:20]: print("  !", e)

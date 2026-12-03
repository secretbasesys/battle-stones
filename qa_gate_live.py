import os, time, shutil, random
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(500)
    pg.evaluate("()=>localStorage.clear()")
    pg.evaluate("""()=>{ const A=window.BS.App; A.save=A.save||{gold:500,progress:8,cleared:[],upgrades:{ranks:2},units:[]}; A.save.progress=8; A.deployBattle(3,null); }""")
    pg.wait_for_timeout(700)
    pg.screenshot(path='shots/gate_deploy.png')
    pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(500)
    pg.evaluate("""()=>{ const e=window.BS.App.engine; e.units.filter(u=>u.side===0 && u.type.key!=='arch' && u.type.key!=='cav').forEach(u=>e.attackGate(u)); }""")
    for t in (8,18,30):
        pg.wait_for_timeout(t*1000 if t==8 else 10000)
        pg.screenshot(path='shots/gate_t%d.png'%t)
    st=pg.evaluate("()=>{const e=window.BS.App.engine; return {gate:Math.round(e.gate.hp), broken:e.gate.broken, a:e.strength(0).men, en:e.strength(1).men, t:Math.round(e.t)};}")
    print(st, errs[:3])
    b.close()
os.remove(dst)

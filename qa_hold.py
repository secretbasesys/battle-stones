import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(500)
    pg.evaluate("()=>localStorage.clear()")
    # hill battle (index 4)
    pg.evaluate("""()=>{ const A=window.BS.App; A.save=A.save||{gold:500,progress:8,cleared:[],upgrades:{ranks:2},units:[]}; A.save.progress=8; A.deployBattle(4,null); }""")
    pg.wait_for_timeout(600)
    pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(400)
    # send two units to the hill center, hold
    pg.evaluate("""()=>{ const e=window.BS.App.engine; const f=window.BS.App.battleInfo.field.objective;
        const us=e.units.filter(u=>u.side===0).slice(0,4);
        us.forEach(u=>e.order(u,'move', f.x*e.W, f.y*e.H)); }""")
    pg.wait_for_timeout(12000)
    st=pg.evaluate("()=>({hold:window.BS.App.engine.holdT|0, sub:document.querySelector('#objSub').textContent})")
    print(st)
    pg.click('[data-act="horn"]'); pg.wait_for_timeout(300)
    pg.click('[data-act="focus"]'); pg.wait_for_timeout(600)
    print(pg.evaluate("()=>({horn:window.BS.App.engine.hornCd|0, focus:window.BS.App.engine.focusCd|0, overlay:document.querySelector('#overlay').className})"))
    pg.screenshot(path='shots/hold_%d.png' % int(time.time()))
    print('errs', errs[:3])
    b.close()
os.remove(dst)

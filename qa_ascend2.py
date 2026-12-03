import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(500)
    pg.evaluate("""()=>{ const A=window.BS.App; A.save={gold:900,progress:7,cleared:window.BS.FIELDS.map(f=>f.id),upgrades:{ranks:3},ascension:0,units:[
      {t:'inf',n:12,maxN:12,level:2,name:'1 보병대'},{t:'inf',n:12,maxN:12,level:2,name:'2 보병대'},
      {t:'spear',n:12,maxN:12,level:1,name:'3 창병대'},{t:'arch',n:10,maxN:10,level:2,name:'4 궁수대'},
      {t:'cav',n:8,maxN:8,level:1,name:'5 기병대'},{t:'guard',n:6,maxN:6,level:1,name:'장군',general:true}]};
      localStorage.setItem('battleStones.v1', JSON.stringify(A.save)); }""")
    pg.reload(wait_until='load'); pg.wait_for_timeout(600)
    pg.click('[data-act="campaign"]'); pg.wait_for_timeout(300)   # would reset; use continue instead
    pg.evaluate("()=>{ window.BS.App.save = JSON.parse(localStorage.getItem('battleStones.v1')); window.BS.App.mapSel=7; window.BS.App.show('map'); }")
    pg.wait_for_timeout(300)
    print('header', pg.inner_text('#scr-map .topbar-t'))
    pg.evaluate("()=>{ window.BS.App.deployBattle(7,null); }")
    pg.wait_for_timeout(700)
    print('enemy men', pg.evaluate("()=>window.BS.App.engine.startStrength(1)"))
    pg.click('[data-act="start-battle"]'); pg.wait_for_timeout(500)
    pg.evaluate("()=>{ const e=window.BS.App.engine; e.units.filter(u=>u.side===1).forEach(u=>u.morale=0.01); }")
    pg.wait_for_timeout(2500)
    print('over', pg.evaluate("()=>({over:window.BS.App.engine.over, shown:window.BS.App.resultShown, ov:document.querySelector('#overlay').className, res:window.BS.App.engine.result})"))
    print('errs now', errs[:5])
    txt = pg.inner_text('#overlay .sheet') if pg.is_visible('#overlay .sheet') else ''
    print('end sheet:', txt[:80].replace('\n',' | '))
    pg.screenshot(path='shots/ascend_end.png')
    pg.wait_for_timeout(100)
    print('ascend btn', pg.is_visible('[data-act="ascend"]'))
    pg.click('[data-act="ascend"]'); pg.wait_for_timeout(600)
    print('after ascend', pg.evaluate("()=>({asc:window.BS.App.save.ascension, prog:window.BS.App.save.progress, gold:window.BS.App.save.gold})"))
    print('header2', pg.inner_text('#scr-map .topbar-t'))
    pg.evaluate("()=>{ window.BS.App.deployBattle(0,null); }"); pg.wait_for_timeout(600)
    print('asc enemy men', pg.evaluate("()=>window.BS.App.engine.startStrength(1)"))
    pg.screenshot(path='shots/ascend_map.png')
    print('errs', errs[:3])
    b.close()
os.remove(dst)

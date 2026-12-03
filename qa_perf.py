import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(500)
    cdp = pg.context.new_cdp_session(pg)
    try:
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    except Exception as e:
        print('throttle err', e)
    pg.evaluate("""()=>{ const A=window.BS.App; A.save={gold:500,progress:8,cleared:[],upgrades:{ranks:4},units:[]};
        const BS=window.BS; const ally=[], enemy=[];
        for(let i=0;i<10;i++) ally.push({t:['inf','spear','arch','cav'][i%4],n:15,name:'A'+i});
        for(let i=0;i<10;i++) enemy.push({t:['inf','spear','arch','cav'][i%4],n:15,name:'E'+i});
        A.deployBattle(7,{ally,enemy}); }""")
    pg.wait_for_timeout(1200)
    pg.click('[data-act="start-battle"]')
    pg.wait_for_timeout(1500)
    res = pg.evaluate("""() => new Promise(res=>{
        let frames=0, t0=performance.now(), worst=0, last=t0;
        function tick(){ const now=performance.now(); const dt=now-last; last=now; if(dt>worst) worst=dt; frames++;
          if(now-t0<4000) requestAnimationFrame(tick); else res({fps: frames/((now-t0)/1000), worst, soldiers: window.BS.App.engine.soldiers.length}); }
        requestAnimationFrame(tick);
    })""")
    print('4x throttle:', res)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
    res2 = pg.evaluate("""() => new Promise(res=>{
        let frames=0, t0=performance.now(), worst=0, last=t0;
        function tick(){ const now=performance.now(); const dt=now-last; last=now; if(dt>worst) worst=dt; frames++;
          if(now-t0<3000) requestAnimationFrame(tick); else res({fps: frames/((now-t0)/1000), worst}); }
        requestAnimationFrame(tick);
    })""")
    print('no throttle:', res2)
    b.close()
os.remove(dst)

import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
() => {
  const BS=window.BS, f=BS.FIELDS[4];
  const eng=new BS.Engine({field:f, allyUnits:f.allies, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300});
  // allies teleport onto the hill, enemies pushed off
  eng.units.filter(u=>u.side===0).forEach((u,i)=>{ u.x=(0.42+0.04*i)*eng.W; u.y=(0.30+0.02*(i%2))*eng.H; });
  eng.units.filter(u=>u.side===1).forEach(u=>{ u.x=0.5*eng.W; u.y=0.06*eng.H; u.order={kind:'hold',tx:u.x,ty:u.y,target:null,t:0}; });
  eng.syncSoldiers();
  const t0=eng.t;
  for(let i=0;i<60*60;i++){ eng.step(1/60); if(eng.over) break; }
  return {over:eng.over, win:eng.result&&eng.result.win, reason:eng.result&&eng.result.reason, t:Math.round(eng.t), hold:Math.round(eng.holdT)};
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    print(pg.evaluate(JS))
    b.close()
os.remove(dst)

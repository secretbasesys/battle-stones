import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
() => {
  const BS=window.BS, f=BS.FIELDS[3];
  const eng=new BS.Engine({field:f, allyUnits:f.allies, enemyUnits:f.enemies, deploy:false, W:390, H:520});
  const u=eng.units.find(x=>x.side===0);
  eng.attackGate(u);
  const out=[];
  for(let i=0;i<120;i++){ eng.step(1/60);
    if(i%20===0) out.push({i, y:Math.round(u.y), oy:u.order&&Math.round(u.order.ty), st:u.state, contact:!!u.contact, d:u.order?Math.round(Math.hypot(u.order.tx-u.x, u.order.ty-u.y)):null, sp:Math.round(eng.terrainSpeed(u.x,u.y)*100)});
  }
  return {gate:eng.gate.hp, out, gateY1: eng.gate.y1*eng.H};
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    import json; print(json.dumps(pg.evaluate(JS), ensure_ascii=False))
    b.close()
os.remove(dst)

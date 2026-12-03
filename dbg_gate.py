import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
() => {
  const BS=window.BS, f=BS.FIELDS[3];
  const eng=new BS.Engine({field:f, allyUnits:f.allies, enemyUnits:f.enemies, deploy:false, W:390, H:520});
  eng.units.filter(u=>u.side===0).forEach((u,i)=>{ if(u.type.key!=='arch'&&u.type.key!=='cav'){ eng.attackGate(u); } });
  const log=[];
  for(let i=0;i<60*20;i++){ eng.step(1/60); if(i%300===0){ log.push({t:Math.round(eng.t), gate:Math.round(eng.gate.hp), u:eng.units.filter(x=>x.side===0).map(x=>({n:x.name, tg:!!x.targetGate, y:Math.round(x.y), st:x.state, men:x.alive}))}); } }
  return {gate:Math.round(eng.gate.hp), broken:eng.gate.broken, log};
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    import json
    r=pg.evaluate(JS)
    print('final gate', r['gate'], 'broken', r['broken'])
    for l in r['log']: print(l['t'], l['gate'], [(u['n'],u['tg'],u['y'],u['st']) for u in l['u']])
    b.close()
os.remove(dst)

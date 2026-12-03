import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
(idx) => {
  const BS = window.BS;
  const f = BS.FIELDS[idx];
  const army = f.allies.map(a=>({t:a.t,n:a.n,name:a.name,general:!!a.general}));
  const eng = new BS.Engine({field:f, allyUnits:army, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300});
  const fr=[],bk=[],fl=[];
  eng.units.filter(u=>u.side===0).forEach(u=>{ if(u.type.key==='arch')bk.push(u); else if(u.type.key==='cav')fl.push(u); else fr.push(u); });
  const place=(arr,y)=>{arr.forEach((u,i)=>{u.x=(0.2+0.6*((i+1)/(arr.length+1)))*eng.W; u.y=y*eng.H;});};
  place(fr,0.8); place(bk,0.9); fl.forEach((u,i)=>{u.x=(0.08+i*0.84)*eng.W; u.y=0.86*eng.H;});
  eng.syncSoldiers();
  const out={obj:f.objective, gate0: eng.gate && eng.gate.hp, orders:[]};
  eng.units.filter(u=>u.side===0).forEach(u=>{
    if(u.type.key!=='arch' && u.type.key!=='cav'){ eng.attackGate(u); out.orders.push([u.name, u.type.key, !!u.targetGate, u.order && u.order.kind]); }
  });
  for(let i=0;i<60*30;i++){ eng.step(1/60); }
  out.gate1 = Math.round(eng.gate.hp); out.broken=eng.gate.broken;
  out.state = eng.units.filter(u=>u.side===0).map(u=>[u.name, u.alive, Math.round(u.y), u.state, !!u.targetGate]);
  return out;
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    import json
    print(json.dumps(pg.evaluate(JS,3), ensure_ascii=False)[:1500])
    b.close()
os.remove(dst)

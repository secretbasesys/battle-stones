import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
() => {
  const BS=window.BS, f=BS.FIELDS[3];
  const army = f.allies.map(a=>({t:a.t,n:a.n,name:a.name,general:!!a.general}));
  const eng=new BS.Engine({field:f, allyUnits:army, enemyUnits:f.enemies, deploy:false, W:390, H:520});
  const fr=[],bk=[],fl=[];
  eng.units.filter(u=>u.side===0).forEach(u=>{ if(u.type.key==='arch')bk.push(u); else if(u.type.key==='cav')fl.push(u); else fr.push(u); });
  const place=(arr,y)=>{arr.forEach((u,i)=>{u.x=(0.2+0.6*((i+1)/(arr.length+1)))*eng.W; u.y=y*eng.H;});};
  place(fr,0.8); place(bk,0.9); fl.forEach((u,i)=>{u.x=(0.08+i*0.84)*eng.W; u.y=0.86*eng.H;});
  eng.syncSoldiers();
  const order=()=>{ eng.units.forEach(u=>{ if(u.dead||u.routing)return;
    let best=null,bd=1e9;
    eng.units.forEach(o=>{ if(o.side===u.side||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} });
    if(!best)return;
    if(u.side===0 && f.objective.kind==='breach' && eng.gate && !eng.gate.broken && u.type.key!=='arch' && u.type.key!=='cav'){ eng.attackGate(u); return; }
    if(u.type.key==='arch') eng.order(u,'volley',best.x,best.y,best); else eng.order(u,'charge',best.x,best.y,best);
  });};
  order();
  const u = eng.units.find(x=>x.side===0);
  const out=[]; let steps=0, lo=0;
  while(steps<60*12){ eng.step(1/60); steps++;
    if(steps%60===0){ out.push({t:Math.round(eng.t), y:Math.round(u.y), oy:u.order?Math.round(u.order.ty):null, k:u.order?u.order.kind:null, st:u.state, c:!!u.contact, sol:Math.round(u.men.reduce((a,m)=>a+m.y,0)/Math.max(1,u.men.length))}); }
    if(steps-lo>60){ order(); lo=steps; }
  }
  return {out, gate: Math.round(eng.gate.hp)};
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    import json; d=pg.evaluate(JS)
    print('gate',d['gate'])
    for r in d['out']: print(r)
    b.close()
os.remove(dst)

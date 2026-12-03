import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
(plan) => {
  const BS=window.BS, f=BS.FIELDS[3];
  const eng=new BS.Engine({field:f, allyUnits:f.allies, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300});
  const A = eng.units.filter(u=>u.side===0), E = eng.units.filter(u=>u.side===1);
  // deploy: melee at gate, archers behind, cav waiting on flank
  const inf=A.filter(u=>u.type.key==='inf'||u.type.key==='spear'||u.type.key==='guard');
  const arch=A.filter(u=>u.type.key==='arch'), cav=A.filter(u=>u.type.key==='cav');
  inf.forEach((u,i)=>{ u.x=(0.34+0.08*i)*eng.W; u.y=0.80*eng.H; });
  arch.forEach((u,i)=>{ u.x=(0.40+0.12*i)*eng.W; u.y=0.90*eng.H; });
  cav.forEach((u,i)=>{ u.x=0.85*eng.W; u.y=0.86*eng.H; });
  eng.syncSoldiers();
  const wallArch = E.filter(u=>u.type.key==='arch');
  // archers focus the wall archers
  arch.forEach(u=>{ const t=wallArch[0]; if(t) eng.order(u,'volley',t.x,t.y,t); });
  // melee attack the gate
  inf.forEach(u=>eng.attackGate(u));
  let steps=0, lo=0;
  while(!eng.over && steps<60*300){ eng.step(1/60); steps++;
    if(steps-lo>180){ lo=steps;
      // keep archers on the wall archers while gate intact, then switch to melee support
      eng.units.forEach(u=>{ if(u.side!==0||u.dead||u.routing) return;
        if(u.type.key==='arch'){ let best=null,bd=1e9; eng.units.forEach(o=>{ if(o.side!==1||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} }); if(best) eng.order(u,'volley',best.x,best.y,best); }
        else if(u.type.key==='cav'){ if(eng.gate.broken){ let best=null,bd=1e9; eng.units.forEach(o=>{ if(o.side!==1||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} }); if(best) eng.order(u,'charge',best.x,best.y,best); } }
        else { if(eng.gate.broken){ let best=null,bd=1e9; eng.units.forEach(o=>{ if(o.side!==1||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} }); if(best) eng.order(u,'charge',best.x,best.y,best); } }
      });
      if (eng.hornCd<=0 && eng.t>40) eng.horn();
      if (eng.focusCd<=0 && eng.t>25) eng.focusFire(arch[0]);
    }
  }
  return {win:!!(eng.result&&eng.result.win), reason:eng.result&&eng.result.reason, t:Math.round(eng.t), a:eng.strength(0).men, e:eng.strength(1).men, gate:eng.gate.hp|0, broken:eng.gate.broken};
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    for i in range(2): print(pg.evaluate(JS, 0))
    b.close()
os.remove(dst)

import os, time, shutil, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
(cfg) => {
  const BS = window.BS;
  function run(fieldIdx, legacy, army) {
    const f0 = BS.FIELDS[fieldIdx];
    const f = JSON.parse(JSON.stringify(f0));
    if (legacy) f.enemies = f.enemies.map(e => ({ ...e, t: (e.t === 'heavy' || e.t === 'berserk') ? 'inf' : e.t }));
    const eng = new BS.Engine({field:f, allyUnits:army, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300, upgrades:{ranks:2, banner:1, forge:1}});
    const fr=[],bk=[],fl=[];
    eng.units.filter(u=>u.side===0).forEach(u=>{ if(u.type.key==='arch')bk.push(u); else if(u.type.key==='cav')fl.push(u); else fr.push(u); });
    const place=(arr,y)=>{arr.forEach((u,i)=>{u.x=(0.18+0.64*((i+1)/(arr.length+1)))*eng.W; u.y=y*eng.H;});};
    place(fr,0.78); place(bk,0.88); fl.forEach((u,i)=>{u.x=(0.08+i*0.84)*eng.W; u.y=0.84*eng.H;});
    eng.syncSoldiers();
    const order=()=>{ eng.units.forEach(u=>{ if(u.dead||u.routing)return;
      let best=null,bd=1e9;
      eng.units.forEach(o=>{ if(o.side===u.side||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} });
      if(!best)return;
      if(f.objective.kind==='breach' && eng.gate && !eng.gate.broken && u.side===0 && u.type.key!=='arch' && u.type.key!=='cav'){ eng.attackGate(u); return; }
      if(f.objective.kind==='hold' && u.side===0 && u.type.key!=='arch'){ eng.order(u,'move', f.objective.x*eng.W, f.objective.y*eng.H); return; }
      if(u.type.key==='arch') eng.order(u,'volley',best.x,best.y,best); else eng.order(u,'charge',best.x,best.y,best);
    });};
    order();
    let steps=0,lo=0;
    while(!eng.over && steps<60*300){ eng.step(1/60); steps++; if(steps-lo>300){order(); lo=steps;} }
    const r = eng.result || {win:false};
    return {win:!!r.win, t:Math.round(eng.t), reason:r.reason, ms:eng.milestones.length, mvp:r.mvp?r.mvp.name:null};
  }
  const army = [
    {t:'inf',n:16,level:2,name:'1 보병대'},{t:'inf',n:16,level:1,name:'2 보병대'},
    {t:'spear',n:16,level:2,name:'3 창병대'},{t:'arch',n:14,level:1,name:'4 궁수대'},
    {t:'cav',n:12,level:2,name:'5 기병대'},{t:'guard',n:10,level:1,name:'장군',general:true}
  ];
  const out=[];
  for (let fi=0; fi<8; fi++) {
    const a = run(fi,false,army), b = run(fi,true,army);
    out.push({f:BS.FIELDS[fi].id, new:a, legacy:b});
  }
  return out;
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    for r in pg.evaluate(JS):
        print(json.dumps(r, ensure_ascii=False))
    b.close()
os.remove(dst)

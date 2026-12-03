import os, time, shutil
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time(); shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS = r"""
() => {
  const BS = window.BS;
  const save = { gold: 160, units: [
    {t:'inf',n:12,maxN:12,level:0,name:'1 보병대'},{t:'inf',n:12,maxN:12,level:0,name:'2 보병대'},
    {t:'spear',n:12,maxN:12,level:0,name:'3 창병대'},{t:'arch',n:10,maxN:10,level:0,name:'4 궁수대'},
    {t:'cav',n:8,maxN:8,level:0,name:'5 기병대'},{t:'guard',n:6,maxN:6,level:0,name:'장군',general:true}
  ], upgrades:{ranks:1} };
  const report = [];
  function play(idx){
    const f = BS.FIELDS[idx];
    const army = save.units.map(u=>({t:u.t,n:u.n,level:u.level,name:u.name,general:!!u.general}));
    const eng = new BS.Engine({field:f, allyUnits:army, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300, upgrades:save.upgrades});
    // deploy: melee front, arch back, cav flanks
    const fr=[],bk=[],fl=[];
    eng.units.filter(u=>u.side===0).forEach(u=>{ if(u.type.key==='arch')bk.push(u); else if(u.type.key==='cav')fl.push(u); else fr.push(u); });
    const place=(arr,y)=>{arr.forEach((u,i)=>{u.x=(0.18+0.64*((i+1)/(arr.length+1)))*eng.W; u.y=y*eng.H;});};
    place(fr,0.78); place(bk,0.88); fl.forEach((u,i)=>{u.x=(0.08+i*0.84)*eng.W; u.y=0.84*eng.H;});
    eng.syncSoldiers();
    const order=()=>{ eng.units.forEach(u=>{ if(u.dead||u.routing)return;
      let best=null,bd=1e9;
      eng.units.forEach(o=>{ if(o.side===u.side||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} });
      if(!best)return;
      const breachDead = f.objective.kind==='breach' && eng.gate && !eng.gate.broken;
      if(u.side===0 && breachDead && eng.gate && !eng.gate.broken && u.type.key!=='arch' && u.type.key!=='cav' && u.type.key!=='guard'){ eng.attackGate(u); return; }
      if(f.objective.kind==='hold' && u.side===0){ eng.order(u,'move', f.objective.x*eng.W, f.objective.y*eng.H); return; }
      if(u.type.key==='arch') eng.order(u,'volley',best.x,best.y,best); else eng.order(u,'charge',best.x,best.y,best);
    });};
    order();
    let steps=0,lo=0;
    while(!eng.over && steps<60*300){ eng.step(1/60); steps++; if(steps-lo>300){order(); lo=steps;} }
    const r = eng.result || {win:false, gold:0};
    // apply casualties + reward
    let i=0;
    eng.units.filter(u=>u.side===0).forEach(eu=>{
      const u = save.units[i++];
      if(!u) return;
      const ratio = eu.alive / Math.max(1, eu.startN);
      const after = Math.max(1, Math.round(u.n * ratio));
      u.n = Math.max(after, Math.min(u.maxN, after + Math.round((u.n-after)*0.25)));
    });
    save.gold += r.gold || 0;
    // reinforce cheapest first, then upgrade
    save.units.forEach(u=>{ const miss=u.maxN-u.n; const cost=miss*BS.COST.perMan[u.t]; if(miss>0 && save.gold>=cost){ save.gold-=cost; u.n=u.maxN; } });
    // invest: slots first, then fill with a unit, then train
    var slots = 6 + (save.upgrades.ranks||0);
    if (save.gold >= 140 && (save.upgrades.ranks||0) < 4 && save.gold >= BS.UPGRADES[0].cost[save.upgrades.ranks||0]) {
      save.gold -= BS.UPGRADES[0].cost[save.upgrades.ranks||0]; save.upgrades.ranks = (save.upgrades.ranks||0) + 1;
    }
    slots = 6 + (save.upgrades.ranks||0);
    while (save.gold >= 95 && save.units.length < slots) {
      save.gold -= 95;
      var mix = ['inf','spear','arch','cav'];
      var tt = mix[save.units.length % mix.length];
      save.units.push({t:tt,n:12,maxN:12,level:0,name:(save.units.length+1)+' '+BS.TYPES[tt].ko+'대'});
    }
    if (save.gold >= 150) { var lv=save.units.find(u=>u.level<2 && !u.general); if(lv){ save.gold -= 90; lv.level++; } }
    report.push({f:f.id, win:!!r.win, t:Math.round(eng.t), men:save.units.reduce((a,u)=>a+u.n,0), gold:Math.round(save.gold)});
  }
  for(let i=0;i<8;i++) play(i);
  return report;
}
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR',e))
    pg.goto('file://'+dst, wait_until='load'); pg.wait_for_timeout(400)
    for run in range(2):
        for r in pg.evaluate(JS):
            print(r)
        print('---')
    b.close()
os.remove(dst)

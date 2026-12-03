import os, sys, time, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/battle-stones.html?v=" + str(int(time.time()))

JS = r"""
(cfg) => {
  const BS = window.BS;
  const f = BS.FIELDS.find(x=>x.id===cfg.field);
  const army = cfg.fieldArmy ? f.allies.map(a=>({t:a.t,n:a.n,name:a.name,general:!!a.general})) : cfg.army || [
    {t:'inf',n:12,level:0,name:'1 보병대'},{t:'inf',n:12,level:0,name:'2 보병대'},
    {t:'spear',n:12,level:0,name:'3 창병대'},{t:'arch',n:10,level:0,name:'4 궁수대'},
    {t:'cav',n:8,level:0,name:'5 기병대'},{t:'guard',n:6,level:0,name:'장군',general:true}
  ];
  const eng = new BS.Engine({field:f, allyUnits:army, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300, upgrades:cfg.upg||{}});
  // auto arrange allies
  const front = [], back = [], flank = [];
  eng.units.filter(u=>u.side===0).forEach(u=>{ if(u.type.key==='arch') back.push(u); else if(u.type.key==='cav') flank.push(u); else front.push(u); });
  const place=(arr,y)=>{arr.forEach((u,i)=>{u.x=(0.2+0.6*((i+1)/(arr.length+1)))*eng.W; u.y=y*eng.H;});};
  place(front,0.80); place(back,0.90); flank.forEach((u,i)=>{u.x=(0.08+i*0.84)*eng.W; u.y=0.86*eng.H;});
  eng.syncSoldiers();
  const orderAll=()=>{
    eng.units.forEach(u=>{
      if(u.dead||u.routing) return;
      let best=null,bd=1e9;
      eng.units.forEach(o=>{ if(o.side===u.side||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} });
      if(best){ if(u.type.key==='arch') eng.order(u,'volley',best.x,best.y,best); else eng.order(u,'charge',best.x,best.y,best); }
    });
  };
  orderAll();
  const log=[];
  let steps=0, lastOrder=0;
  while(!eng.over && steps<60*301){
    eng.step(1/60); steps++;
    if(steps-lastOrder>240){ orderAll(); lastOrder=steps; }
    if(steps%1800===0){
      log.push({t:Math.round(eng.t), a:eng.strength(0).men, e:eng.strength(1).men,
        au:eng.units.filter(u=>u.side===0).map(u=>Math.round(u.morale)+(u.routing?'R':'')+(u.dead?'X':'')),
        eu:eng.units.filter(u=>u.side===1).map(u=>Math.round(u.morale)+(u.routing?'R':'')+(u.dead?'X':''))});
    }
  }
  const r=eng.result||{win:false,time:eng.t};
  return {field:f.id, win:r.win, reason:r.reason, t:Math.round(eng.t), log,
    allyMen:eng.strength(0).men, enemyMen:eng.strength(1).men,
    routed:eng.units.filter(u=>u.side===1&&(u.routing||u.dead)).length};
}
"""

fields = sys.argv[1:] or [f for f in ['dawn','bridge','forest','gate','hill','swamp','canyon','final']]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    page = b.new_page(viewport={'width':390,'height':844})
    errs=[]
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL, wait_until='load'); page.wait_for_timeout(500)
    for f in fields:
        for k in range(2):
            res = page.evaluate(JS, {'field': f, 'fieldArmy': True})
            print(f, k, 'WIN' if res['win'] else 'LOSS', res['reason'], 't=%ds' % res['t'],
                  'A:%d E:%d' % (res['allyMen'], res['enemyMen']), 'routed=%d' % res['routed'])
            for l in res['log']:
                print('   ', l['t'], 'A', l['a'], l['au'], '| E', l['e'], l['eu'])
    print('ERR', errs[:5])
    b.close()

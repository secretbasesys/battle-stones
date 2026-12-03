import os, time, shutil, sys
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
dst='/workspace/downloads/bs_probe_%d.html' % time.time()
shutil.copy('/workspace/downloads/battle-stones.html', dst)
JS_ENGINE = r"""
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
  const order=()=>{ eng.units.forEach(u=>{ if(u.dead||u.routing)return;
    let best=null,bd=1e9; eng.units.forEach(o=>{ if(o.side===u.side||o.dead||o.routing)return; const d=Math.hypot(o.x-u.x,o.y-u.y); if(d<bd){bd=d;best=o;} });
    if(!best)return;
    if(u.side===0 && u.type.key!=='cav' && f.objective.kind==='breach' && eng.gate && !eng.gate.broken && u.type.key!=='arch') { eng.attackGate(u); return; }
    if(u.type.key==='arch') eng.order(u,'volley',best.x,best.y,best); else eng.order(u,'charge',best.x,best.y,best);
  });};
  order();
  let steps=0,lo=0;
  while(!eng.over && steps<60*300){ eng.step(1/60); steps++; if(steps-lo>300){order(); lo=steps;} }
  return {field:f.id, win:!!(eng.result&&eng.result.win), t:Math.round(eng.t), a:eng.strength(0).men, e:eng.strength(1).men,
          gate: eng.gate? {hp:Math.round(eng.gate.hp), broken:eng.gate.broken}:null,
          hidden: eng.units.filter(u=>u.side===1&&u.hidden).map(u=>u.hiddenSeen),
          allyStart:eng.startStrength(0), enemyStart:eng.startStrength(1),
          tgt: eng.units.filter(u=>u.side===0).map(u=>[u.name, !!u.targetGate, u.order&&u.order.kind, Math.round(u.y), u.state])};
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("file://"+dst, wait_until='load'); pg.wait_for_timeout(600)
    # screenshots of deploy for each field
    pg.evaluate("()=>localStorage.clear()")
    for i,f in enumerate(['dawn','bridge','forest','gate','hill','swamp','canyon','final']):
        pg.evaluate("""(i)=>{ const A=window.BS.App; A.save = A.save || {gold:999,progress:8,cleared:[],upgrades:{ranks:3},units:[]};
            A.save.progress=8; A.deployBattle(i, null); }""", i)
        pg.wait_for_timeout(700)
        pg.screenshot(path=f'shots/f_{i}_{f}.png')
    for i,f in enumerate(['dawn','bridge','forest','gate','hill','swamp','canyon','final']):
        r = pg.evaluate(JS_ENGINE, i)
        print(f"{r['field']:7s} {'WIN ' if r['win'] else 'LOSS'} t={r['t']:3d}s A{r['a']:3d}/{r['allyStart']} E{r['e']:3d}/{r['enemyStart']} gate={r['gate']} hidden={r['hidden']}")
    print('ERR', errs[:3])
    b.close()
os.remove(dst)

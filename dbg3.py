import os, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
JS = r"""
() => {
  const BS = window.BS;
  const f = BS.FIELDS[0];
  let hits=0, dmgSum=0;
  const orig = BS.Engine.prototype.melee;
  BS.Engine.prototype.melee = function(s,t){ hits++; dmgSum+=s.atk; return orig.call(this,s,t); };
  let kills=0; const ok = BS.Engine.prototype.kill;
  BS.Engine.prototype.kill=function(s){ kills++; return ok.call(this,s); };
  const eng = new BS.Engine({field:f, allyUnits:f.allies, enemyUnits:f.enemies, deploy:false, W:390, H:520, timeLimit:300});
  eng.units.forEach(u=>{ if(u.side===0){u.x=(0.2+0.6*Math.random())*390; u.y=0.8*520;} });
  for(let i=0;i<60*20;i++) eng.step(1/60);
  return {hits, kills, t:eng.t,
    units: eng.units.map(u=>({s:u.side, n:u.name, alive:u.alive, losses:u.losses, morale:Math.round(u.morale), hp:Math.round(u.men.reduce((a,m)=>a+m.hp,0)), contact: !!u.contact, state:u.state}))};
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.on('pageerror', lambda e: print('ERR', e))
    pg.goto("file:///workspace/downloads/battle-stones.html?v=%d" % time.time(), wait_until='load'); pg.wait_for_timeout(400)
    import json
    print(json.dumps(pg.evaluate(JS), ensure_ascii=False, indent=0)[:3000])
    b.close()

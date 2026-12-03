import os, time
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright
JS = """
() => {
  const BS = window.BS;
  document.body.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.width = 760; cv.height = 320; cv.style.cssText='position:fixed;left:0;top:0;background:#8fbc5c;width:760px;height:320px;image-rendering:pixelated';
  document.body.appendChild(cv);
  const g = cv.getContext('2d'); g.imageSmoothingEnabled=false;
  const sizes=[8,10,12,16,22];
  const cls=['inf','spear','arch','cav','guard'];
  let y=8;
  sizes.forEach(d=>{
    let x=8;
    for (let s=0;s<2;s++) for (const c of cls) {
      const sp = BS.soldierSprite(s,c,0,d);
      g.drawImage(sp, x, y, d*6, d*6);
      g.strokeStyle='rgba(0,0,0,.25)'; g.strokeRect(x,y,d*6,d*6);
      x += d*6+8;
    }
    y += d*6+8;
  });
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox','--mute-audio'])
    pg = b.new_page(viewport={'width':780,'height':340})
    pg.goto("file:///workspace/downloads/battle-stones.html?v=%d" % time.time(), wait_until='load')
    pg.wait_for_timeout(400)
    pg.evaluate(JS)
    pg.wait_for_timeout(200)
    pg.screenshot(path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'shots','sprites.png'))
    b.close()

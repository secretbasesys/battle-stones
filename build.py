import os, sys, re

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/downloads/battle-stones.html"

html = open(os.path.join(ROOT, "src/page.html"), encoding="utf-8").read()
css = open(os.path.join(ROOT, "src/style.css"), encoding="utf-8").read()

html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "\n</style>")

scripts = ["data.js", "engine.js", "render.js", "audio.js", "ui.js"]
js = []
for s in scripts:
    js.append("/* ==== " + s + " ==== */\n" + open(os.path.join(ROOT, "src", s), encoding="utf-8").read())
    html = html.replace('<script src="%s"></script>' % s, "")

bundle = "\n<script>\n" + "\n</script>\n<script>\n".join(js) + "\n</script>"
html = html.replace("</body>", bundle + "\n</body>")

d = os.path.dirname(OUT)
if d:
    os.makedirs(d, exist_ok=True)
open(OUT, "w", encoding="utf-8").write(html)
print("built", OUT, round(os.path.getsize(OUT) / 1024, 1), "KB")

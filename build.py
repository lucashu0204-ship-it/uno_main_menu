#!/usr/bin/env python3
"""把 ES Modules 版本打包成單一 HTML（dist/uno.html），可直接雙擊或傳到手機開啟。
用法：python3 build.py"""
import re, pathlib, base64

root = pathlib.Path(__file__).parent
js = root / "js"
IMPORT = re.compile(r"^import\s+\{[^}]*\}\s+from\s+'([^']+)';[ \t]*\n?", re.M)

order, seen = [], set()
def visit(path):
    path = path.resolve()
    if path in seen:
        return
    seen.add(path)
    for m in IMPORT.finditer(path.read_text(encoding="utf-8")):
        visit(path.parent / m.group(1))
    order.append(path)

visit(js / "main.js")
parts = []
for p in order:
    code = re.sub(r"^export ", "", IMPORT.sub("", p.read_text(encoding="utf-8")), flags=re.M)
    parts.append(f"// ===== {p.relative_to(root).as_posix()} =====\n{code.strip()}")
bundle = "(() => {\n" + "\n\n".join(parts) + "\n})();"

# 模組併成一個作用域後，頂層撞名會讓整個單檔版載入失敗：打包時就擋下
import shutil, subprocess, sys
from collections import Counter
names = Counter(re.findall(r"^(?:async )?(?:function\*? |class |const |let )(\w+)", bundle, flags=re.M))
dup = [n for n, c in names.items() if c > 1]
if dup:                               # 同名函式不會報錯，只會默默互相蓋掉
    sys.exit(f"打包失敗，頂層名稱重複：{dup}")
if shutil.which("node"):
    check = subprocess.run(["node", "--check", "-"], input=bundle, capture_output=True, text=True, encoding="utf-8")
    if check.returncode:
        sys.exit("打包失敗，程式有語法錯誤或撞名：\n" + check.stderr)

dragon = base64.b64encode((root / "assets" / "nailong.jpg").read_bytes()).decode("ascii")
bundle = bundle.replace("'assets/nailong.jpg'", f"'data:image/jpeg;base64,{dragon}'")

for kind in ("sakura", "ice", "dragon"):
    scene = base64.b64encode((root / "assets" / f"bg-{kind}.jpg").read_bytes()).decode("ascii")
    bundle = bundle.replace(f"'assets/bg-{kind}.jpg'", f"'data:image/jpeg;base64,{scene}'")

html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "css" / "style.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="css/style.css">', "<style>\n" + css + "</style>")
html = html.replace('<script type="module" src="js/main.js"></script>', "<script>\n" + bundle + "\n</script>")
# 單檔版也內嵌語音，維持 dist/uno.html 可獨立使用。
for name in ("我是.mp3", "我才是.mp3", "菜就多練.mp3", "柳琪.mp3", "總共八坪.mp3"):
    encoded = base64.b64encode((root / "audio" / name).read_bytes()).decode("ascii")
    html = html.replace(f"'audio/{name}'", f"'data:audio/mpeg;base64,{encoded}'")
bg = base64.b64encode((root / "assets" / "menu-bg.jpg").read_bytes()).decode("ascii")
html = html.replace("'assets/menu-bg.jpg'", f"'data:image/jpeg;base64,{bg}'")
out = root / "dist" / "uno.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(f"built {out} ({out.stat().st_size // 1024} KB, {len(order)} modules)")

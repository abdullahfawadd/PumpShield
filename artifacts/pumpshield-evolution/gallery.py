"""Build the local review gallery and scale captures for visual inspection."""
from pathlib import Path
from PIL import Image, ImageDraw
import re
root=Path(__file__).parent
shots=sorted(root.glob("screens/*.jpg"))
html="""<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>PumpShield · Interface review</title>
<style>body{margin:4%;font:16px system-ui;background:#f6f7f9;color:#171a20}main{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(min(350px,100%),1fr))}a{color:#2057d6}main a{display:grid;gap:10px;background:white;border:1px solid #dce2ea;padding:14px;border-radius:10px;text-decoration:none}img{width:100%;height:300px;object-fit:contain;object-position:top}input{font:inherit;max-width:90%;padding:10px;margin-bottom:22px}a[hidden]{display:none}</style>
<h1>PumpShield · Interface review</h1>
<p>Isolated synthetic records · Chromium · Select a capture for full resolution.</p>
<p><a href="../pumpshield-audit/gallery.html">Historical screenshots</a> · <a href="reference.jpg">Original assets and early concepts</a></p>
<label>Filter captures <input type=search placeholder="owner stock 320" oninput="for(const a of document.querySelectorAll('main a'))a.hidden=!this.value.toLowerCase().split(' ').every(t=>a.textContent.includes(t))"></label><main>"""
for p in shots:
    if "failure" in p.stem:continue
    html+=f'<a href="screens/{p.name}"><img alt="" loading="lazy" src="screens/{p.name}">{p.stem.replace("-"," ")}</a>'
(root/'gallery.html').write_text(html+'</main></html>',encoding='utf8')
for name,group in [('desktop',[p for p in shots if '-1440-' in p.name]),('mobile',[p for p in shots if '-320-' in p.name]),('extra',[p for p in shots if not re.search(r'-\d{3,4}-',p.name)]),('widths',[p for p in shots if 'overview-' in p.name])]:
    w,h,n=(184,377,6) if name=='mobile' else (340,235,4)
    if not group:continue
    canvas=Image.new('RGB',(n*w,h*((len(group)+n-1)//n)),'#dce2ea')
    draw=ImageDraw.Draw(canvas)
    for i,p in enumerate(group):
        im=Image.open(p)
        im.thumbnail((w-5,h-22))
        x,y=(i%n)*w,(i//n)*h
        canvas.paste(im,(x,y+19))
        draw.text((x,y+1),p.stem,fill='#171a20')
    canvas.save(root/(name+'.jpg'),quality=88)

# GitHub renders Markdown in place. Keep all full-sized images one click away.
import json
matrix = json.loads((root / "browser-results.json").read_text(encoding="utf8"))["results"]
names = {row["name"] for row in matrix}
if len(names) == 214:
    lines = [
        "# PumpShield screen gallery",
        "",
        "214 Chromium captures with synthetic records. Select a width to open the full image. Additional states appear below the matrix.",
        "",
        "[Visual QA](VISUAL_QA.md) · [Scorecard](ACCEPTANCE_SCORECARD.md) · [All assets](vectors/) · [File changes](files-changed.md)",
        "",
        "![Station overviews in both themes](widths.jpg)",
    ]
    def link(name, label):
        assert (root / "screens" / (name + ".jpg")).exists(), name
        return f"[{label}](screens/{name}.jpg)"
    for role in ["owner", "munshi"]:
        lines.extend(["", "## " + role.title(), "", "| View | Light | Dark |", "| --- | --- | --- |"])
        views = {n.split("-")[1] for n in names if n.startswith(role + "-")}
        for view in sorted(views):
            cells = [view.title()]
            for theme in ["light", "dark"]:
                cells.append(" · ".join(link(f"{role}-{view}-{w}-{theme}", w) for w in [320,360,390,430,768,1366,1440,1920]))
            lines.append("| " + " | ".join(cells) + " |")
    for title, group in [
        ("Authentication", sorted(n for n in names if not n.startswith(("owner-", "munshi-")))),
        ("Public routes and interaction states", sorted(p.stem for p in shots if p.stem not in names and "failure" not in p.stem)),
    ]:
        lines.extend(["", "## " + title, ""])
        lines.extend("- " + link(n, n.replace("-", " ")) for n in group)
    (root / "README.md").write_text(chr(10).join(lines) + chr(10), encoding="utf8")

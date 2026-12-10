"""sitemap.xml を作る。ルートの *.html と products/*.html を、本番ドメインの拡張子なしURLで並べる。
更新日は各ファイルの最後のコミット日(git が使えないときは今日)。ページを増やしたら実行する。
  python3 dev/make_sitemap.py
"""
import datetime, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORIGIN = "https://www.timsun-japan.com"

def lastmod(p):
    try:
        d = subprocess.run(["git", "log", "-1", "--format=%cs", "--", str(p.relative_to(ROOT))], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    except OSError:
        d = ""
    return d or datetime.date.today().isoformat()

pages = [p for p in sorted(ROOT.glob("*.html"))] + [p for p in sorted(ROOT.glob("products/*.html")) if p.name != "index.html"]   # products/index.html は /products と同じ内容
rows = []
for p in pages:
    rel = p.relative_to(ROOT).with_suffix("").as_posix()
    url = ORIGIN + ("/" if rel == "index" else "/" + rel)
    rows.append(f"  <url><loc>{url}</loc><lastmod>{lastmod(p)}</lastmod></url>")
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n", encoding="utf-8")
print(f"sitemap.xml: {len(rows)}ページ")

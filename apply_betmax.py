#!/usr/bin/env python3
"""Run ONCE from the Tolo-main folder after copying the zip files over your project:   python3 apply_betmax.py
It registers every NEW frontend file in index.html and in kdm_mini_app.py (MINI_PUBLIC_ASSETS) - without that the server answers 404 for the
new .js/.css files and the old screens keep showing. Safe to run again (it skips what is already there). Restart the server afterwards."""
import re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
IDX, PY = os.path.join(HERE, "index.html"), os.path.join(HERE, "kdm_mini_app.py")
V = "20261106a"
# (file, 'after' = existing file it must be loaded after)
JS = [("kdm_aviator_live.js", "kdm_aviator.js"), ("kdm_keno_live.js", "kdm_keno.js"), ("kdm_rocket_live.js", "kdm_rocket.js"), ("kdm_betmax.js", "kdm_fix.js")]
CSS = [("kdm_number.css", "kdm_fix.css"), ("kdm_betmax.css", "kdm_number.css")]
BUMP = ["kdm_number.js", "kdm_ingame.css", "kdm_highflyer_live.js", "kdm_skymasters_live.js", "game_help.js"]   # changed files: new ?v= so phones reload them
idx = open(IDX, encoding="utf-8").read(); py = open(PY, encoding="utf-8").read(); log = []
def tag_re(f): return re.compile(r'^[ \t]*<(?:script|link)[^>]*\b(?:src|href)="%s(?:\?[^"]*)?"[^>]*>(?:</script>)?[ \t]*\n' % re.escape(f), re.M)
for f, after in JS + CSS:
    if not os.path.exists(os.path.join(HERE, f)): sys.exit("MISSING FILE: " + f + " (copy the zip contents into this folder first)")
    if tag_re(f).search(idx): log.append("index.html already has " + f); continue
    t = '  <script src="%s?v=%s"></script>\n' % (f, V) if f.endswith(".js") else '  <link rel="stylesheet" href="%s?v=%s">\n' % (f, V)
    m = tag_re(after).search(idx)
    if not m: sys.exit("Could not find %s in index.html to insert %s after it" % (after, f))
    idx = idx[:m.end()] + t + idx[m.end():]; log.append("index.html + " + f)
for f in BUMP:
    idx, n = re.subn(r'(\b(?:src|href)="%s)(?:\?v=[^"]*)?"' % re.escape(f), r'\1?v=%s"' % V, idx)
    if n: log.append("cache-bust " + f)
for f, _ in JS + CSS:
    key = '"/%s"' % f
    if key in py: log.append("whitelist already has " + f); continue
    ctype = "application/javascript; charset=utf-8" if f.endswith(".js") else "text/css; charset=utf-8"
    m = re.search(r'^([ \t]*)"/kdm_fix\.(?:js|css)":[^\n]*\n', py, re.M)
    if not m: sys.exit('Could not find the "/kdm_fix.css" line in kdm_mini_app.py (MINI_PUBLIC_ASSETS)')
    py = py[:m.end()] + '%s"/%s": "%s",\n' % (m.group(1), f, ctype) + py[m.end():]; log.append("whitelist + " + f)
open(IDX, "w", encoding="utf-8").write(idx); open(PY, "w", encoding="utf-8").write(py)
print("\n".join(log)); print("DONE - now restart the server and reopen the Mini App.")

#!/usr/bin/env python3
# Stamps the game's files so a phone or a browser cache can never mix old and new ones, while a file that hasn't
# changed keeps its address and stays cached (Dec 30: every update used to download all the code again).
# Run before each push: python3 tools/stamp.py
#  - each module import gets ?v= and a short hash of that file and of everything it imports in turn, so a change
#    anywhere below a file gives it a new address, and nothing else does
#  - index.html and camtest.html get the build number (the date and time) in <meta name="build">, which the game
#    shows in its menu, and their main script and style sheet get hashes the same way
#  - files in vendor never change: no number, so every page shares one copy
import re, glob, os, hashlib, datetime
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
build = datetime.datetime.now(datetime.timezone.utc).strftime('%m%d.%H%M')
IMP = re.compile(r"""((?:from|import)\s*\(?\s*)(['"])(\.\.?/[^'"?]+\.m?js)(?:\?v=[^'"]*)?\2""")
WORKER = re.compile(r"""(new URL\(\s*)(['"])(\.\.?/[^'"?]+\.m?js)(?:\?v=[^'"]*)?\2""")
files = [f for f in glob.glob(os.path.join(root, 'js', '*.js')) + [os.path.join(root, 'camtest.js')] if os.path.exists(f)]
src = {f: open(f).read() for f in files}
def deps(f):
    out = []
    for pat in (IMP, WORKER):
        for m in pat.finditer(src[f]):
            if 'vendor/' in m.group(3): continue
            t = os.path.normpath(os.path.join(os.path.dirname(f), m.group(3)))
            if t in src: out.append(t)
    return out
def bare(f):   # the file without any stamps, so a stamp alone never changes its own hash
    s = IMP.sub(lambda m: m.group(1) + m.group(2) + m.group(3) + m.group(2), src[f])
    return WORKER.sub(lambda m: m.group(1) + m.group(2) + m.group(3) + m.group(2), s)
own = {f: hashlib.sha1(bare(f).encode()).hexdigest() for f in files}
def reach(f):
    seen, todo = set(), [f]
    while todo:
        g = todo.pop()
        if g in seen: continue
        seen.add(g); todo.extend(deps(g))
    return seen
ver = {f: hashlib.sha1(''.join(own[g] for g in sorted(reach(f))).encode()).hexdigest()[:10] for f in files}
def stamp(f, text):
    def sub(m):
        if 'vendor/' in m.group(3): return m.group(1) + m.group(2) + m.group(3) + m.group(2)
        t = os.path.normpath(os.path.join(os.path.dirname(f), m.group(3)))
        return m.group(1) + m.group(2) + m.group(3) + (('?v=' + ver[t]) if t in ver else '') + m.group(2)
    return WORKER.sub(sub, IMP.sub(sub, text))
for f in files:
    n = stamp(f, src[f])
    n = re.sub(r"(vendor/[^'\"?]+\.m?js)\?v=[^'\"]*", r'\1', n)
    if n != src[f]: open(f, 'w').write(n)
css = os.path.join(root, 'style.css')
cssv = hashlib.sha1(open(css, 'rb').read()).hexdigest()[:10] if os.path.exists(css) else build
for name, main in (('index.html', 'js/main.js'), ('camtest.html', 'camtest.js')):
    f = os.path.join(root, name)
    if not os.path.exists(f): continue
    s = open(f).read(); mv = ver.get(os.path.normpath(os.path.join(root, main)), build)
    n = re.sub(r'src="(js/main\.js|camtest\.js)(?:\?v=[^"]*)?"', lambda m: f'src="{m.group(1)}?v={mv}"', s)
    n = re.sub(r'href="style\.css(?:\?v=[^"]*)?"', f'href="style.css?v={cssv}"', n)
    n = re.sub(r'<meta name="build" content="[^"]*">', f'<meta name="build" content="{build}">', n)
    if n != s: open(f, 'w').write(n)
print(build)

#!/usr/bin/env python3
# Stamp a build number on every module the game loads, so a phone or a cache can never mix old and new files.
# Run before each push: python3 tools/stamp.py  (writes js/build.js and adds ?v=BUILD to every relative import)
import re, glob, datetime, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
build = datetime.datetime.now(datetime.timezone.utc).strftime('%m%d.%H%M')
pat = re.compile(r"""((?:from|import)\s*\(?\s*)(['"])(\.\.?/[^'"?]+\.m?js)(?:\?v=[^'"]*)?\2""")
for f in glob.glob(os.path.join(root, 'js', '*.js')) + [os.path.join(root, 'camtest.js')]:
    if not os.path.exists(f): continue
    s = open(f).read(); n = pat.sub(lambda m: m.group(0) if 'vendor/' in m.group(3) else f"{m.group(1)}{m.group(2)}{m.group(3)}?v={build}{m.group(2)}", s)
    n = re.sub(r"(vendor/[^'\"?]+\.m?js)\?v=[^'\"]*", r'\1', n)   # files in vendor never change: no number, so every page shares one copy
    if n != s: open(f, 'w').write(n)
for f in [os.path.join(root, 'index.html'), os.path.join(root, 'camtest.html')]:
    if not os.path.exists(f): continue
    s = open(f).read(); n = re.sub(r'src="(js/main\.js|camtest\.js)(?:\?v=[^"]*)?"', lambda m: f'src="{m.group(1)}?v={build}"', s)
    n = re.sub(r'href="style\.css(?:\?v=[^"]*)?"', f'href="style.css?v={build}"', n)
    n = re.sub(r'<meta name="build" content="[^"]*">', f'<meta name="build" content="{build}">', n)
    if n != s: open(f, 'w').write(n)
open(os.path.join(root, 'js', 'build.js'), 'w').write("// the build number, shown in the menu and on the camera details line, so we can tell which version a device runs\n// (written by tools/stamp.py, which also puts it on every module the game loads)\nexport const BUILD = '%s';\n" % build)
print(build)

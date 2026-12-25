# Draws a course's hole maps from tools/design.mjs output: python3 tools/mapsheet.py in.json out.png [title]
import json, sys
from PIL import Image, ImageDraw, ImageFont
D = json.load(open(sys.argv[1])); OUT = sys.argv[2]; TITLE = sys.argv[3] if len(sys.argv) > 3 else D['name']
COL = {'a': (96, 150, 64), 'b': (132, 196, 82), 'c': (150, 210, 100), 'd': (170, 225, 110), 'e': (120, 186, 80), 'f': (232, 214, 160), 'g': (60, 120, 200), 'h': (70, 70, 70), 'i': (170, 160, 90), 'j': (200, 180, 140), 'k': (40, 36, 40)}
try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
except Exception:
    F = f2 = FT = ImageFont.load_default()
TW, TH = 300, 560
tiles = []
for h in D['holes']:
    b = h['box']; st = h['step']; g = h['grid']; nd = len(g); nx = len(g[0])
    im = Image.new('RGB', (nx, nd))
    px = im.load()
    for j in range(nd):
        row = g[j]
        for i in range(nx): px[i, nd - 1 - j] = COL.get(row[i], (96, 150, 64))
    W = (b['x1'] - b['x0']); Hh = (b['d1'] - b['d0'])
    sc = min(TW / W, (TH - 60) / Hh)
    im = im.resize((max(1, int(W * sc)), max(1, int(Hh * sc))), Image.NEAREST)
    dr = ImageDraw.Draw(im)
    P = lambda x, d: ((x - b['x0']) * sc, (b['d1'] - d) * sc)
    for t in h['trees']:
        cx, cy = P(t[0], t[1]); r = max(1.2, t[2] * sc)
        dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(20, 70, 30) if t[3] else (40, 95, 45))
    dr.line([P(*q) for q in h['line']], fill=(255, 255, 255), width=1)
    for key, colr in (('safe', (30, 90, 230)), ('bold', (230, 40, 40))):
        pts = [P(q[0], q[1]) for q in h[key]]
        if len(pts) > 1: dr.line(pts, fill=colr, width=2)
        for q in h[key]:
            if len(q) > 2: cx, cy = P(q[0], q[1]); dr.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], outline=(255, 255, 0), width=2)
    cx, cy = P(*h['pin']); dr.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(230, 30, 30))
    tile = Image.new('RGB', (TW, TH), (245, 244, 238)); tile.paste(im, ((TW - im.width) // 2, 52))
    td = ImageDraw.Draw(tile)
    r = h['res']
    td.text((6, 4), f"{h['no']}. {h['name'][:24]}", fill=(20, 20, 20), font=F)
    td.text((6, 22), f"Par {h['par']}, {h['yd']} yd, turn {round(h['maxT'])}°", fill=(60, 60, 60), font=f2)
    td.text((6, 36), f"safe {r['safe']}  bold {r['bold']}  short {r['short']}" + (f"  left {r['safeLeft']}/{r['boldLeft']}" if h['par'] > 3 else ''), fill=(60, 60, 60), font=f2)
    tiles.append(tile)
cols = min(6, len(tiles)); rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (cols * TW + (cols + 1) * 8, rows * TH + (rows + 1) * 8 + 70), (255, 255, 255))
sd = ImageDraw.Draw(sheet)
sd.text((10, 10), TITLE, fill=(10, 10, 10), font=FT)
sd.text((10, 44), 'White: line of play.  Blue: robot on the safe line (auto-aim).  Red: robot on the bold line off the tee.  Dark dots: tall pines and set trees.  Ring: a ball in the water.', fill=(60, 60, 60), font=f2)
for k, t in enumerate(tiles): sheet.paste(t, (8 + (k % cols) * (TW + 8), 70 + 8 + (k // cols) * (TH + 8)))
sheet.save(OUT); print(OUT, sheet.size)

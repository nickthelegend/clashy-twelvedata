#!/usr/bin/env python3
"""Cut a ChatGPT 4x4 pfp sheet into 16 square 256 px WebP tiles for app/assets/pfp.

The sheet has thin dark gaps between tiles. The gaps are found as the darkest rows and columns near each expected
1/4 line, so a sheet that isn't split exactly into quarters still cuts cleanly. Each tile is inset a few pixels so no
gap colour shows at the edge.

  python3 -I app/scripts/cut-pfp-sheet.py <sheet.png> <family> [out_dir]
  -> <out_dir>/<family>-00.webp ... <family>-15.webp   (out_dir defaults to app/assets/pfp)
"""
import os
import sys

from PIL import Image

sheet, family = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(__file__), '..', 'assets', 'pfp')
img = Image.open(sheet).convert('RGB')
w, h = img.size
gray = img.convert('L')
px = gray.load()


def line_means(n, length, axis):
    # mean brightness of every row (axis 0) or column (axis 1)
    out_ = []
    for i in range(n):
        s = 0
        for j in range(0, length, 2):
            s += px[j, i] if axis == 0 else px[i, j]
        out_.append(s / (length / 2))
    return out_


def cuts(n, length, axis):
    means = line_means(n, length, axis)
    edges = [0]
    for k in (1, 2, 3):
        c = round(n * k / 4)
        lo, hi = c - n // 20, c + n // 20
        dark = [i for i in range(lo, hi) if means[i] < 60]
        if dark:
            edges.append((min(dark), max(dark) + 1))
        else:
            edges.append((c, c))
    edges.append(n)
    spans = []
    start = 0
    for e in edges[1:4]:
        spans.append((start, e[0]))
        start = e[1]
    spans.append((start, n))
    return spans


rows, cols = cuts(h, w, 0), cuts(w, h, 1)
inset = 4
os.makedirs(out, exist_ok=True)
i = 0
for (y0, y1) in rows:
    for (x0, x1) in cols:
        tile = img.crop((x0 + inset, y0 + inset, x1 - inset, y1 - inset))
        side = min(tile.size)
        tile = tile.crop((0, 0, side, side)).resize((256, 256), Image.LANCZOS)
        path = os.path.join(out, f'{family}-{i:02d}.webp')
        tile.save(path, 'WEBP', quality=86)
        i += 1
print(f'{i} tiles -> {os.path.abspath(out)} (rows {rows}, cols {cols})')

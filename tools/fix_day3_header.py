"""Day 3: the section banner on the sample-contract slides reads "IUnderstanding Real Estate Contracts" (a stray I).

The banner is flat orange and the words sit in the same place on every one of those slides, so the stray I is removed
by moving the deck's own lettering (and its shadow) 16px left over it: the slide keeps its own font, nothing is retyped.
Run after tools/revise_slides.py (which re-renders a revised slide from its original, typo and all). Idempotent: a slide
whose banner no longer starts with the I is left alone. The original is archived first, as for any revised slide.

Usage: python3 tools/fix_day3_header.py
"""
import pathlib, shutil
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
Y0, Y1 = 62, 170            # inside the banner
SRC, DST, END = 383, 367, 1510   # the words after the I (386 on) move left by 16


def has_stray_i(a):
    white = a[75:150].min(axis=2) > 200
    col = lambda x: white[:, x].sum()
    # the I: a white bar at x 370-377, then a gap, then the U from 386
    return all(col(x) > 40 for x in range(371, 377)) and all(col(x) == 0 for x in range(379, 385)) and col(390) > 0


fixed = []
for f in sorted((root / "assets/slides/day3").glob("*.webp"), key=lambda p: int(p.stem)):
    a = np.asarray(Image.open(f).convert("RGB")).copy()
    if not has_stray_i(a):
        continue
    orig = root / f"assets/slides/original/day3/{f.name}"
    if not orig.exists():
        orig.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(f, orig)
    a[Y0:Y1, DST:DST + (END - SRC)] = a[Y0:Y1, SRC:END]
    a[Y0:Y1, END - (SRC - DST):END] = a[Y0:Y1, 1600:1600 + (SRC - DST)]   # clean orange from further along the banner
    Image.fromarray(a).save(f, "WEBP", quality=88, method=6)
    fixed.append(int(f.stem))
print(f"fixed the header on {len(fixed)} slides: {fixed}")

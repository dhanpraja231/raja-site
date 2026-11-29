"""Turns a photo and its person mask into assets/portrait.json, the grid app.js draws. Only needed when the photo changes.

    python3 src/portrait.py photo.png mask.png     (needs pillow and numpy)

The photo and mask are not kept in the repo.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image, ImageFilter

COLS, ASPECT = 116, 1.65                    # characters across, and how much taller than wide one is
BOX = (40, 10, 262, 290)                    # crop of the 300 by 300 photo: hair to collar
RAMP = ' .,:-=+*coxkdO#%@'
INDEX = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef'  # one letter per palette color

photo = Image.open(sys.argv[1]).convert('RGB')
mask = Image.open(sys.argv[2]).convert('L').resize(photo.size)
rgb = np.asarray(photo).astype(float)
keep = np.asarray(mask).astype(float) / 255
wall = (rgb.min(axis=2) > 165) & (rgb.max(axis=2) - rgb.min(axis=2) < 60)     # pale wall the mask missed
yy = np.arange(rgb.shape[0])[:, None]
xx = np.arange(rgb.shape[1])[None, :]
face = (xx > 75) & (xx < 215) & (yy > 70) & (yy < 225)                          # highlights on skin and eyes stay
keep[wall & ~face] = 0
keep = np.asarray(Image.fromarray((keep * 255).astype('uint8')).filter(ImageFilter.MinFilter(3))) / 255.0

rows = round((BOX[3] - BOX[1]) / (BOX[2] - BOX[0]) * COLS / ASPECT)
def shrink(a):
    return np.asarray(Image.fromarray(a.astype('uint8')).crop(BOX).resize((COLS, rows), Image.BOX)).astype(float)

sharp = np.asarray(photo.filter(ImageFilter.UnsharpMask(radius=7, percent=55, threshold=0))
                   .filter(ImageFilter.UnsharpMask(radius=2, percent=50, threshold=0))).astype(float)
small, alpha = shrink(sharp), shrink(keep * 255) / 255
plain = shrink(rgb)                         # unsharpened, for color
lum = small @ [.2126, .7152, .0722] / 255
lo, hi = np.quantile(lum[alpha > .6], [.04, .97])
tone = np.clip((lum - lo) / (hi - lo), 0, 1) ** .95
tone = .1 + .9 * tone                       # hair and shirt still get a few light characters
tone[alpha < .5] = 0

# a little brighter than the photo, and near-black hair and shirt become the page's muted green so they can be seen
color = np.clip(plain * 1.2 + 10, 0, 255)
dark = np.clip((.2 - lum) / .12, 0, 1)[..., None]
color = color * (1 - dark) + (np.array([134, 188, 166]) * (.62 + 1.1 * lum[..., None])) * dark
color[alpha < .5] = color[alpha >= .5].mean(axis=0)      # so the background takes no palette space
quant = Image.fromarray(np.clip(color, 0, 255).astype('uint8')).quantize(len(INDEX), method=Image.Quantize.MEDIANCUT, kmeans=8, dither=Image.Dither.NONE)
pal = quant.getpalette()
idx = np.asarray(quant)
step = np.rint(tone * (len(RAMP) - 1)).astype(int)
out = {
    'cols': COLS, 'rows': rows, 'aspect': ASPECT, 'ramp': RAMP,
    'palette': ['#%02x%02x%02x' % tuple(pal[i * 3:i * 3 + 3]) for i in range(len(pal) // 3)][:len(INDEX)],
    'text': [''.join(RAMP[v] for v in row) for row in step],
    'ink': [''.join(INDEX[v] for v in row) for row in idx],
}
(pathlib.Path(__file__).resolve().parent / 'assets/portrait.json').write_text(json.dumps(out, separators=(',', ':')))
print(COLS, rows, 'characters')

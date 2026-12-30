"""Cut the product bowls out of their backgrounds.

    pip install "rembg[cpu]" pillow numpy opencv-python
    python scripts/make-cutouts.py            # every photo
    python scripts/make-cutouts.py Chana_Dal  # just these

Reads public/Products/*.jpg. Writes public/Products/cut/<name>.webp (380px),
<name>-lg.webp (800px), and the tile colours in src/lib/productTiles.json.
"""
import colorsys
import json
import os
import sys
import zlib
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'public' / 'Products'
OUT = SRC / 'cut'
TILES = ROOT / 'src' / 'lib' / 'productTiles.json'

# White rice and black dal have no colour of their own to borrow.
NEUTRAL = ['#CFE8FA', '#D6F0DB', '#E6DEFA', '#FBDCE6']


# Raw model output is slow to make, so it can be kept between runs.
CACHE = os.environ.get('CUTOUT_CACHE')
_session = None


def raw_cut(name):
    global _session
    cached = Path(CACHE) / f'{name}.png' if CACHE else None
    if cached and cached.exists():
        return Image.open(cached).convert('RGBA')
    from rembg import new_session, remove

    _session = _session or new_session('isnet-general-use')
    cut = remove(Image.open(SRC / f'{name}.jpg').convert('RGB'), session=_session)
    if cached:
        cut.save(cached)
    return cut


# White bowls the first model loses against a white wall. SAM is shown where the
# bowl is and finds the china; the first model still finds the food.
SHOWN = {
    'Amchur', 'Black_Cardamom', 'Broken_Wheat_(Daliya)', 'Carom_Seeds', 'Chopped_Stem_Red_Chili',
    'Cinnamon', 'Clove', 'Coriander_Powder', 'Fennel_Seeds', 'Garam_Masala', 'Green_Cardamom',
    'Groundnuts_(Mungfali)', 'Jaggery(Gud)', 'Kashmiri_Red_Chili', 'Kasuri_Methi',
    'Mustard_Seeds', 'Nigella_Seeds', 'Rajma_Chitra', 'Saunth', 'Tea_(Sita Patti)', 'Whole_Red_Chili',
    'Cumin _Seeds_(Jeera)', 'Kabuli_Chana_Prime', 'Mogra_Long_Grain_Rice', 'Soya_Chunks',
    'Urad_Dal_Chilka_Black', 'Whole_Green_Moong', 'Whole_Urad_Dal', 'yellow',
}
# Bowl centre as a fraction of the width, where it is not in the middle.
OFF_CENTRE = {'Tea_(Sita Patti)': 0.4}
_sam = None


def bowl_mask(name):
    global _sam
    cached = Path(CACHE) / f'{name}.bowl.png' if CACHE else None
    if cached and cached.exists():
        return np.asarray(Image.open(cached).convert('L')) > 127
    import onnxruntime as ort
    from rembg.sessions.sam import SamSession

    if _sam is None:
        # Without these two switches it keeps gigabytes between photos.
        lean = ort.SessionOptions()
        lean.enable_cpu_mem_arena = False
        lean.enable_mem_pattern = False
        lean.intra_op_num_threads = 4
        _sam = SamSession('sam', lean, sam_quant=True)
    photo = Image.open(SRC / f'{name}.jpg').convert('RGB')
    w, h = photo.size
    x = OFF_CENTRE.get(name, 0.5)
    inside = [(x, 0.45 if x == 0.5 else 0.62), (x, 0.76), (x - 0.08, 0.74), (x + 0.08, 0.74)]
    outside = [(0.05, 0.1), (0.95, 0.1), (0.06, 0.9), (0.94, 0.9)]
    prompt = [
        {'type': 'point', 'label': label, 'data': [w * px, h * py]}
        for label, spots in ((1, inside), (0, outside))
        for px, py in spots
    ]
    mask = _sam.predict(photo, sam_prompt=prompt)[0]
    if cached:
        mask.save(cached)
    return np.asarray(mask) > 127


# Not a plain bowl, so its two halves are not alike.
LOPSIDED = {'Whole_Red_Chili', 'Tea_(Sita Patti)', 'Long_Pepper', 'Gola', 'Mace', 'Mix_Dal'}


def mirror(solid):
    """A bowl is the same on both sides, so a bite missing from one half can be
    read from the other. Only below the rim: the food on top is never even."""
    rows = np.where(solid.any(1))[0]
    spans = {y: np.where(solid[y])[0][[0, -1]] for y in rows}
    rim = max(rows, key=lambda y: spans[y][1] - spans[y][0])
    middle = int(sum(spans[rim]))
    out = solid.copy()
    for y in rows[rows >= rim]:
        left, right = spans[y]
        reach = max(middle / 2 - left, right - middle / 2)
        out[y, max(0, int(middle / 2 - reach)) : int(middle / 2 + reach) + 1] = 1
    return out


# Shot on pure white, loose powder and all, so the photo is its own mask.
ON_WHITE = {'Long_Pepper'}


def turn(solid):
    """Below the rim a bowl is as wide on the left as on the right, and only gets
    narrower. Drips stick outwards, so the narrower side is the true one."""
    rows = np.where(solid.any(1))[0]
    spans = np.array([np.where(solid[y])[0][[0, -1]] for y in rows], float)
    low = len(rows) // 3
    middle = np.median(spans[low:].mean(1))
    half = np.minimum(middle - spans[:, 0], spans[:, 1] - middle)
    rim = low + int(np.argmax(half[low:]))
    side = np.minimum.accumulate(half[rim:])
    reach = max(3, len(rows) // 45)
    padded = np.pad(side, reach, mode='edge')
    side = np.convolve(padded, np.ones(2 * reach + 1) / (2 * reach + 1), 'valid')
    out = solid.copy()
    for y, w in zip(rows[rim:], side):
        out[y] = 0
        out[y, max(0, int(middle - w)) : int(middle + w) + 1] = 1
    return out


# SAM took a bite here instead of leaving a drip, so the wider side is right.
NOTCHED = {'Carom_Seeds', 'Green_Cardamom', 'Kashmiri_Red_Chili'}

# A thin sliver of far rim stands clear of the food and reads as a spike.
SPIKED = {'Clove', 'Whole_Green_Moong'}

# Bitten on both sides, so there is no good half to copy.
STEPPED = {'yellow'}


def bridge(solid):
    """Draw the bowl's side straight across the bite, leaving the foot alone."""
    points = cv2.findNonZero((solid > 0).astype(np.uint8))
    hull = np.zeros_like(solid)
    cv2.fillConvexPoly(hull, cv2.convexHull(points), 1.0)
    rows = np.where(solid.any(1))[0]
    hull[int(rows[0] + 0.82 * len(rows)) :] = 0
    return np.maximum(solid, hull)


def clean(name):
    """The model is unsure about white china on grey, so it leaves bowls half
    transparent with a grey rim. Take everything it noticed at all as solid,
    then smooth the outline and pull it in past the rim."""
    alpha = np.asarray(raw_cut(name).getchannel('A'))
    rgb = np.asarray(Image.open(SRC / f'{name}.jpg').convert('RGB'))
    unit = alpha.shape[1] / 1536
    shown = name in SHOWN
    if shown:
        # SAM's outline comes in steps, so it is smoothed on its own first.
        china = cv2.GaussianBlur(bowl_mask(name).astype(np.float32), (0, 0), 7 * unit) > 0.5
        mask = ((alpha > 150) | china).astype(np.uint8)
    else:
        mask = (rgb.min(2) < 222 if name in ON_WHITE else alpha > 8).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(9 * unit) | 1,) * 2)
    mask = cv2.morphologyEx(cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k), cv2.MORPH_OPEN, k)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    outline, _ = cv2.findContours((labels == keep).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    solid = np.zeros(alpha.shape, np.float32)
    cv2.drawContours(solid, outline, -1, 1.0, cv2.FILLED)
    if name not in LOPSIDED:
        solid = turn(solid) if shown and name not in NOTCHED else mirror(solid)
    if name in STEPPED:
        solid = bridge(solid)
    if name in SPIKED:
        solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(61 * unit) | 1,) * 2))
    smooth = (cv2.GaussianBlur(solid, (0, 0), 3.5 * unit) > 0.5).astype(np.uint8)
    inner = cv2.erode(smooth, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(9 * unit) | 1,) * 2))
    edge = cv2.GaussianBlur(inner.astype(np.float32), (0, 0), 1.3 * unit)
    return Image.fromarray(np.dstack([rgb, (edge * 255).astype(np.uint8)]), 'RGBA')


def fit(cut):
    """Same bowl width and same resting line on every tile."""
    alpha = cut.getchannel('A').point(lambda a: 255 if a > 40 else 0)
    cut = cut.crop(alpha.getbbox())
    scale = min(700 / cut.width, 700 / cut.height)
    cut = cut.resize((round(cut.width * scale), round(cut.height * scale)), Image.LANCZOS)
    canvas = Image.new('RGBA', (800, 800))
    canvas.paste(cut, ((800 - cut.width) // 2, 730 - cut.height if cut.height < 640 else (800 - cut.height) // 2), cut)
    return canvas


def tile(cut, name):
    """A clear tint near the food's own hue, read from the top half of the bowl."""
    box = cut.getchannel('A').getbbox()
    px = np.asarray(cut.crop((box[0], box[1], box[2], (box[1] + box[3]) // 2)))
    px = px[px[..., 3] > 250][:, :3] / 255
    hi, lo = px.max(1), px.min(1)
    sat = (hi - lo) / np.maximum(hi, 0.01)
    vivid = px[(sat > 0.38) & (hi > 0.25)]
    if len(vivid) < 0.3 * len(px):
        return NEUTRAL[zlib.crc32(name.encode()) % len(NEUTRAL)]
    hue, _, value = colorsys.rgb_to_hsv(*np.median(vivid, axis=0))
    if value < 0.62 and 0.02 < hue < 0.14:  # browns look muddy on their own tint
        return NEUTRAL[zlib.crc32(name.encode()) % len(NEUTRAL)]
    degrees = hue * 360
    for limit, colour in [(16, '#FFC9BF'), (31, '#FFD0A3'), (42, '#FFDD8F'), (62, '#FFE77F'), (170, '#CFEDA2')]:
        if degrees < limit:
            return colour
    return '#FFC9BF'


def main():
    names = sys.argv[1:] or sorted(p.stem for p in SRC.glob('*.jpg'))
    OUT.mkdir(exist_ok=True)
    tiles = json.loads(TILES.read_text('utf8')) if TILES.exists() else {}

    def make(name):
        cut = fit(clean(name))
        cut.save(OUT / f'{name}-lg.webp', quality=82, method=4)
        cut.resize((380, 380), Image.LANCZOS).save(OUT / f'{name}.webp', quality=82, method=4)
        return name, tile(cut, name)

    # One at a time: the models are large, and a shop laptop has 8 GB.
    for name in names:
        name, tiles[name] = make(name)
        print(name, tiles[name], flush=True)
    TILES.write_text(json.dumps(tiles, indent=2, sort_keys=True) + '\n', 'utf8')


main()

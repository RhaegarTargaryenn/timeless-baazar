"""Cut Anek Devanagari down to what the shop shows.

    pip install fonttools brotli
    python scripts/make-hindi-fonts.py path/to/anek-devanagari.woff2

The input is the Devanagari file Google Fonts serves (see public/fonts/README.md).
It carries every weight, at 252 kB. The shop uses two: regular for product names
and extra bold for the giant words, so those are what this writes.
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = Path(__file__).resolve().parent.parent / 'public' / 'fonts'
HINDI = [*range(0x900, 0x980), 0x200C, 0x200D, 0x25CC]
# Every giant word in the app. A letter that is missing here falls back to the
# regular file, so add new words and run this again.
WORDS = 'दाल चावल आटा मसाले स्नैक्स अन्य नमस्ते स्वागत आइए बस एक कदम धन्यवाद'


def write(name, letters, weight=None):
    font = TTFont(sys.argv[1])
    options = subset.Options(layout_features=['*'], hinting=False, notdef_outline=True)
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=letters)
    cutter.subset(font)
    if weight:
        font = instancer.instantiateVariableFont(font, {'wght': weight})
    font.flavor = 'woff2'
    font.save(OUT / name)
    print(name, round((OUT / name).stat().st_size / 1024, 1), 'kB')


write('anek-hindi.woff2', HINDI, 400)
write('anek-words.woff2', [ord(c) for c in WORDS if c != ' '], 800)
write('anek-rupee.woff2', [0x20B9])

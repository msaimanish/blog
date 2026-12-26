"""Makes the headline font, Google Sans Flex in its rounded cut, out of the full one (src/fonts/display.woff2),
and bakes the letters used in 3D (the name and the page titles) into src/content/letters.json, so nothing is fetched to draw them.
Run it after changing the display typeface: python3 tools/letters.py (needs fonttools, brotli and skia-pathops)."""
import json
from pathlib import Path
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import OverlapMode, instantiateVariableFont

ROOT = Path(__file__).parent.parent
SOURCE, WEIGHT, CAP = 'node_modules/@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-rond-normal.woff2', 720, 972  # the height every scene is laid out for
WORDS = 'Manish Home Work About Toolkit Milestones Blog Contact'

page = instantiateVariableFont(TTFont(ROOT / SOURCE), {'ROND': 100, 'wght': (500, 700, 800)})
page.flavor = 'woff2'; page.save(ROOT / 'src/fonts/display.woff2')
font = instantiateVariableFont(TTFont(ROOT / SOURCE), {'ROND': 100, 'wght': WEIGHT}, overlap=OverlapMode.REMOVE)  # one clean outline per letter, or the solid ones show seams
names, glyphs = font.getBestCmap(), font.getGlyphSet()


class Outline(BasePen):
    """Straight lines and quadratic curves, end point first, as three.js reads them."""
    def __init__(self, scale): super().__init__(glyphs); self.scale, self.out, self.points = scale, [], []
    def put(self, letter, *points):
        at = [(round(x * self.scale), round(y * self.scale)) for x, y in points]
        self.points += at; self.out.append(' '.join([letter, *(f'{x} {y}' for x, y in at)]))
    def _moveTo(self, p): self.put('m', p)
    def _lineTo(self, p): self.put('l', p)
    def _qCurveToOne(self, c, p): self.put('q', p, c)
    def _curveToOne(self, a, b, p): self.put('b', p, a, b)
    def _closePath(self): self.out.append('z')


probe = Outline(1); glyphs[names[ord('H')]].draw(probe); scale = CAP / max(y for _, y in probe.points)
result = {}
for ch in dict.fromkeys(WORDS.replace(' ', '')):
    pen = Outline(scale); glyphs[names[ord(ch)]].draw(pen); xs = [x for x, _ in pen.points]
    result[ch] = {'ha': round(glyphs[names[ord(ch)]].width * scale), 'x_min': min(xs), 'x_max': max(xs), 'o': ' '.join(pen.out) + ' '}
    print(ch, 'contours', pen.out.count('z'), 'advance', result[ch]['ha'])
(ROOT / 'src/content/letters.json').write_text(json.dumps({'glyphs': result, 'familyName': 'Google Sans Flex Rounded', 'ascender': 1378, 'descender': -431, 'underlinePosition': -100, 'underlineThickness': 50,
    'boundingBox': {'xMin': -56, 'xMax': 1700, 'yMin': -284, 'yMax': 1100}, 'resolution': 1000}, separators=(',', ':')))

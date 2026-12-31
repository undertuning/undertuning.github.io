"""Dibuja el logo tipo bomba (letras infladas que se enciman) y lo guarda en src/ui/logo.svg.
Uso: python3 tools/logo/logo.py ruta/a/fuente.woff   (necesita fonttools). Las letras parten de Modak, licencia OFL."""
import sys, random
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.misc.transform import Transform
F = TTFont(sys.argv[1]); GS = F.getGlyphSet(); CM = F.getBestCmap(); UPM = F['head'].unitsPerEm
random.seed(7)
# letra, giro, escala x, escala y, sube
L1 = [('U', -9, 1.02, 1.2, 0), ('N', 5, 1.0, 1.05, 10), ('D', -4, 1.06, 1.14, -6), ('E', 6, 1.0, 1.02, 8), ('R', -5, 1.08, 1.2, -8)]
L2 = [('T', -7, 1.1, 1.18, -4), ('U', 5, 1.0, 1.04, 8), ('N', -5, 1.04, 1.12, -4), ('I', 7, 1.12, 1.02, 8), ('N', -4, 1.02, 1.1, -2), ('G', 6, 1.16, 1.24, 4)]
def linea(L, x, base, tam, junta):
    out = []
    for ch, rot, sx, sy, up in L:
        g = GS[CM[ord(ch)]]; b = BoundsPen(GS); g.draw(b); x0, y0, x1, y1 = b.bounds; k = tam / UPM; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; w = (x1 - x0) * k * sx
        t = Transform().translate(x + w / 2, base + up - (y1 - y0) * k / 2).rotate(-rot * 3.14159 / 180 * -1).skew(-0.12, 0).scale(k * sx, -k * sy).translate(-cx, -cy)
        p = SVGPathPen(GS, ntos=lambda v: '%.0f' % v); g.draw(TransformPen(p, t)); h = (y1 - y0) * k * sy
        out.append(dict(d=p.getCommands(), x=x + w / 2, y=base + up, w=w, h=h, ch=ch)); x += w - junta
    return out, x
A, xa = linea(L1, 46, 196, 236, 15); B, xb = linea(L2, 104, 372, 226, 14)
W, H = 934, 450; TODO = A + B
def gotas(L, idx, col):
    s = ''
    for i, dx, l, r in idx: q = L[i]; x = q['x'] + dx; y = q['y'] - 7; s += f'<path d="M{x-r:.1f} {y:.1f}V{y+l:.1f}a{r} {r} 0 0 0 {2*r} 0V{y:.1f}z" fill="{col}"/>'
    return s
GA = []; GB = [(1, 10, 52, 6.5), (2, -20, 34, 5), (4, 16, 62, 6.5), (5, -8, 40, 5.5)]
defs = '''<linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#fffaf0"/><stop offset=".48" stop-color="#ffe3c0"/><stop offset=".5" stop-color="#ff9d6b"/><stop offset="1" stop-color="#ff4f7b"/></linearGradient>
<linearGradient id="lg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe98a"/><stop offset=".5" stop-color="#ffb52e"/><stop offset=".52" stop-color="#ff7a2f"/><stop offset="1" stop-color="#f0355a"/></linearGradient>'''
allp = ''.join(q['d'] for q in TODO)
flecha = 'M%.0f 318l46 -16l-8 -26l66 34l-46 58l-8 -25l-50 17z' % (xb - 14)
s = f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>{defs}'
for i, q in enumerate(TODO): s += f'<clipPath id="lc{i}"><use href="#l{i}"/></clipPath>'
s += f'<path id="lt" d="{allp}{flecha}"/>' + ''.join(f'<path id="l{i}" d="{q["d"]}"/>' for i, q in enumerate(TODO)) + '</defs>'
# salpicado de aerosol
for _ in range(46):
    x, y = random.uniform(10, W - 10), random.uniform(8, H - 8); s += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{random.choice([1.2, 1.8, 2.4, 3.6, 5]):.1f}" fill="{random.choice(["#35d9ee", "#ff4f7b", "#8f5cff"])}" opacity="{random.uniform(.5, .95):.2f}"/>'
J = 'stroke-linejoin="round" stroke-linecap="round"'
s += f'<g {J}><use href="#lt" fill="#35d9ee" stroke="#35d9ee" stroke-width="40"/>'                 # contorno exterior
s += f'<g transform="translate(9 11)"><use href="#lt" fill="#4a1a78" stroke="#4a1a78" stroke-width="30"/></g><use href="#lt" fill="#160e22" stroke="#160e22" stroke-width="27"/>'
s += f'<path d="{flecha}" fill="url(#lg2)" stroke="#160e22" stroke-width="7"/>'
def grupo(L, off, grad, gt, col):
    r = ''
    orden = sorted(range(len(L)), key=lambda i: (i % 2 == 0, i))
    r += gotas(L, [(i, dx, l + 5, w + 5) for i, dx, l, w in gt], '#160e22')
    for i in orden:
        q = L[i]; r += f'<use href="#l{i+off}" fill="none" stroke="#160e22" stroke-width="15"/><use href="#l{i+off}" fill="url(#{grad})"/>'
        x, y, w, h = q['x'], q['y'], q['w'], q['h']; top = y - h * .93
        r += f'<g clip-path="url(#lc{i+off})"><path d="M{x-w*.36:.0f} {top+h*.42:.0f}Q{x-w*.4:.0f} {top+h*.12:.0f} {x-w*.14:.0f} {top+h*.1:.0f}" fill="none" stroke="#fff" stroke-width="8" opacity=".95"/><circle cx="{x+w*.04:.0f}" cy="{top+h*.1:.0f}" r="4.6" fill="#fff"/><path d="M{x+w*.44:.0f} {top+h*.5:.0f}Q{x+w*.46:.0f} {y-h*.02:.0f} {x-w*.1:.0f} {y-h*.0:.0f}" fill="none" stroke="#8a1450" stroke-width="7" opacity=".5"/></g>'
    return r + gotas(L, gt, col)
s += grupo(A, 0, 'lg1', GA, '#ff4f7b') + grupo(B, len(A), 'lg2', GB, '#f0355a')
# brillos de cuatro puntas
for x, y, r in [(A[0]['x'] - 40, 66, 24), (xb - 30, 226, 20), (A[4]['x'] + 52, 66, 14)]: k = r * .16; s += f'<path d="M{x:.0f} {y-r:.0f}L{x+k:.1f} {y-k:.1f}L{x+r:.0f} {y:.0f}L{x+k:.1f} {y+k:.1f}L{x:.0f} {y+r:.0f}L{x-k:.1f} {y+k:.1f}L{x-r:.0f} {y:.0f}L{x-k:.1f} {y-k:.1f}Z" fill="#fff"/>'
s += '</g></svg>'
open('src/ui/logo.svg', 'w').write(s); print(len(s), xa, xb)

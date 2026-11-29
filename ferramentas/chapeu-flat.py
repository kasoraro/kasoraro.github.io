import os
AQUI=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(AQUI,'saida'),exist_ok=True)
SVG=os.path.join(AQUI,'saida','chapeu_flat.svg'); PNG=os.path.join(AQUI,'saida','chapeu_flat.png')
import re, math, subprocess

ORANGE = '#E8492A'; GREY = '#B8BEC6'; THREAD = '#FFD23F'; INK = '#1B1B1B'
SNAP = '#2A2A2A'; METAL = '#C9A227'

def sample(d, n=24):
    toks = re.findall(r'[MCLZ]|-?\d+\.?\d*', d)
    pts = []; i = 0; cur = None; cmd = None
    while i < len(toks):
        t = toks[i]
        if t in 'MCLZ':
            cmd = t; i += 1
            if t == 'Z': break
            continue
        if cmd == 'M':
            cur = (float(toks[i]), float(toks[i+1])); pts.append(cur); i += 2; cmd = 'L'
        elif cmd == 'L':
            cur = (float(toks[i]), float(toks[i+1])); pts.append(cur); i += 2
        elif cmd == 'C':
            p = [cur] + [(float(toks[i+2*k]), float(toks[i+2*k+1])) for k in range(3)]; i += 6
            for s in range(1, n + 1):
                u = s / n; a = (1-u)**3; b = 3*u*(1-u)**2; c = 3*u*u*(1-u); e = u**3
                pts.append((a*p[0][0]+b*p[1][0]+c*p[2][0]+e*p[3][0], a*p[0][1]+b*p[1][1]+c*p[2][1]+e*p[3][1]))
            cur = p[3]
    return pts

def area(pts):
    return sum(pts[i][0]*pts[(i+1)%len(pts)][1]-pts[(i+1)%len(pts)][0]*pts[i][1] for i in range(len(pts)))/2

def offset(d, dist):
    pts = sample(d)
    if math.dist(pts[0], pts[-1]) < .01: pts = pts[:-1]
    sgn = 1 if area(pts) > 0 else -1
    out = []
    N = len(pts)
    for i in range(N):
        p0, p1, p2 = pts[i-1], pts[i], pts[(i+1) % N]
        nx1, ny1 = p1[1]-p0[1], -(p1[0]-p0[0]); l1 = math.hypot(nx1, ny1) or 1
        nx2, ny2 = p2[1]-p1[1], -(p2[0]-p1[0]); l2 = math.hypot(nx2, ny2) or 1
        nx, ny = nx1/l1+nx2/l2, ny1/l1+ny2/l2; l = math.hypot(nx, ny) or 1
        out.append((p1[0] - sgn*dist*nx/l, p1[1] - sgn*dist*ny/l))
    return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in out) + ' Z'

def stitch(d, dist=5, w=1.3):
    return f'<path d="{offset(d, dist)}" fill="none" stroke="{THREAD}" stroke-width="{w}" stroke-dasharray="4 2.5" stroke-linecap="round"/>'

def seam(d):
    # costura + pesponto duplo dourado dos dois lados
    return (f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="1.3"/>'
            f'<path d="{d}" fill="none" stroke="{THREAD}" stroke-width="1.2" stroke-dasharray="4 2.5" transform="translate(3.5,0)"/>')

PATDEF = (f'<pattern id="ck" width="18" height="18" patternUnits="userSpaceOnUse">'
          f'<rect width="18" height="18" fill="{ORANGE}"/><rect width="9" height="9" fill="{GREY}"/>'
          f'<rect x="9" y="9" width="9" height="9" fill="{GREY}"/></pattern>')

def snap(x, y, r=7):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{SNAP}" stroke="{INK}" stroke-width="1"/>'
            f'<circle cx="{x}" cy="{y}" r="{r*.45}" fill="#3a3a3a" stroke="#7BC043" stroke-width="1.2"/>')

def ring(x, y, r=9):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{METAL}" stroke="{INK}" stroke-width="1.2"/>'
            f'<circle cx="{x}" cy="{y}" r="{r*.5}" fill="#3a3a3a" stroke="#8a6d12" stroke-width="1"/>')

def topbutton(x, y):
    return (f'<ellipse cx="{x}" cy="{y}" rx="11" ry="6" fill="{SNAP}" stroke="{INK}" stroke-width="1.2"/>'
            f'<ellipse cx="{x-3}" cy="{y-2}" rx="3.5" ry="1.6" fill="#666"/>')

def piece(outline, inner, cid):
    return (f'<clipPath id="{cid}"><path d="{outline}"/></clipPath>'
            f'<path d="{outline}" fill="url(#ck)"/>'
            f'<g clip-path="url(#{cid})">{inner}</g>'
            f'{stitch(outline)}'
            f'<path d="{outline}" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>')

def label(x, y, t, size=15, anchor='middle', weight='600'):
    return f'<text x="{x}" y="{y}" font-family="Helvetica,Arial,sans-serif" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{INK}" letter-spacing="1.5">{t}</text>'

def callout(x1, y1, x2, y2, t):
    anchor = 'start' if x2 > x1 else 'end'; dx = 6 if x2 > x1 else -6
    return (f'<path d="M{x1},{y1} L{x2},{y2}" stroke="{INK}" stroke-width=".9"/><circle cx="{x1}" cy="{y1}" r="2.2" fill="{INK}"/>'
            f'<text x="{x2+dx}" y="{y2+4}" font-family="Helvetica,Arial,sans-serif" font-size="12" text-anchor="{anchor}" fill="#333">{t}</text>')

# ---------------- FRENTE ----------------
def front(ox, oy):
    O = ('M160,250 C156,150 196,118 250,118 C304,118 344,150 340,250 L336,548 C336,566 326,574 316,574 '
         'C306,574 296,566 296,548 L297,292 C284,254 216,254 203,292 L204,548 C204,566 194,574 184,574 '
         'C174,574 164,566 164,548 Z')
    inner = (seam('M250,120 L250,258') + seam('M250,120 C218,140 200,180 196,252') + seam('M250,120 C282,140 300,180 304,252')
             + seam('M158,274 L204,274') + seam('M296,274 L342,274'))
    lin = 'M203,292 C216,254 284,254 297,292 L297,332 C280,342 220,342 203,332 Z'
    lining = (f'<path d="{lin}" fill="url(#ck)"/><path d="{lin}" fill="#000" opacity=".45"/>'
              f'<path d="M203,332 C220,342 280,342 297,332" fill="none" stroke="{INK}" stroke-width="1.5"/>')
    g = f'<g transform="translate({ox},{oy})">' + lining + piece(O, inner, 'cf')
    g += snap(160, 228, 5.5) + snap(340, 228, 5.5) + topbutton(250, 116)
    return g + '</g>'

# ---------------- COSTAS ----------------
def back(ox, oy):
    O = ('M160,250 C156,150 196,118 250,118 C304,118 344,150 340,250 L336,548 C336,566 326,574 316,574 '
         'C306,574 296,566 296,548 L296,334 C280,346 220,346 204,334 L204,548 C204,566 194,574 184,574 '
         'C174,574 164,566 164,548 Z')
    inner = (seam('M250,120 L250,344') + seam('M250,120 C218,140 200,180 196,252') + seam('M250,120 C282,140 300,180 304,252')
             + seam('M158,274 L204,274') + seam('M296,274 L342,274'))
    g = f'<g transform="translate({ox},{oy})">' + piece(O, inner, 'cb') + snap(160, 228, 5.5) + snap(340, 228, 5.5) + topbutton(250, 116)
    return g + '</g>'

# ---------------- LATERAL ----------------
def side(ox, oy):
    O = ('M150,262 C146,180 190,140 255,138 C330,136 372,182 368,262 C366,296 352,316 332,320 L282,322 '
         'L276,560 C276,578 266,586 252,586 C238,586 226,578 226,560 L218,300 C190,296 154,288 150,262 Z')
    inner = (seam('M255,140 C226,170 214,220 212,290') + seam('M257,140 C290,170 304,220 306,300')
             + seam('M219,308 L281,328')
             + f'<circle cx="262" cy="205" r="28" fill="none" stroke="{THREAD}" stroke-width="1.3" stroke-dasharray="4 2.5"/>')
    g = f'<g transform="translate({ox},{oy})">' + piece(O, inner, 'cs')
    tab = 'M362,236 C348,234 330,236 318,238 C306,240 304,256 316,260 C334,262 348,262 360,258 Z'
    g += (f'<path d="{tab}" fill="url(#ck)" stroke="{INK}" stroke-width="1.8"/>' + stitch(tab, 3.2, 1.1)
          + snap(280, 250) + snap(256, 252) + ring(318, 249))
    g += topbutton(255, 136)
    return g + '</g>'

# ---------------- DETALHE ----------------
def detail(ox, oy):
    g = f'<g transform="translate({ox},{oy})">'
    g += f'<rect x="0" y="0" width="300" height="170" rx="6" fill="url(#ck)" stroke="{INK}" stroke-width="1.5"/>'
    tab = 'M300,70 L150,66 C128,66 120,82 128,96 C134,104 150,106 160,106 L300,104 Z'
    g += f'<path d="{tab}" fill="url(#ck)" stroke="{INK}" stroke-width="2"/>' + stitch(tab, 5, 1.3)
    g += snap(60, 86, 14) + snap(100, 86, 14) + ring(148, 86, 18)
    return g + '</g>'

svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">',
       f'<defs>{PATDEF}</defs><rect width="1600" height="1000" fill="#FFFFFF"/>',
       label(40, 50, 'H.L.K.Y · CHAPÉU XADREZ COM ABAS LONGAS · FLAT TÉCNICO', 20, 'start', '800'),
       f'<path d="M40,66 L1560,66" stroke="{INK}" stroke-width="2"/>',
       front(20, 110), label(270, 720, 'FRENTE'),
       side(500, 102), label(752, 720, 'LATERAL'),
       back(1020, 110), label(1270, 720, 'COSTAS'),
       callout(765, 236, 860, 150, 'botão no topo'),
       callout(782, 287, 860, 210, 'pesponto circular'),
       callout(818, 351, 920, 400, 'regulagem: argola de metal'),
       callout(780, 352, 920, 430, '+ 2 botões de pressão'),
       callout(724, 580, 600, 620, 'aba longa e estreita'),
       callout(713, 342, 560, 200, 'costura com pesponto duplo'),
       detail(460, 760), label(610, 960, 'DETALHE · REGULAGEM LATERAL'),
       label(830, 790, 'Tecido: xadrez laranja / cinza', 13, 'start', '400'),
       label(830, 812, 'Pesponto: linha amarela/dourada', 13, 'start', '400'),
       label(830, 834, 'Ajuste: tira com argola encaixando em 2 botões', 13, 'start', '400'),
       label(830, 856, 'Modelagem justa (touca), abas longas e estreitas', 13, 'start', '400'),
       f'<rect x="830" y="880" width="24" height="24" fill="{ORANGE}" stroke="{INK}"/>' + label(862, 897, ORANGE, 12, 'start', '400'),
       f'<rect x="960" y="880" width="24" height="24" fill="{GREY}" stroke="{INK}"/>' + label(992, 897, GREY, 12, 'start', '400'),
       f'<rect x="1090" y="880" width="24" height="24" fill="{THREAD}" stroke="{INK}"/>' + label(1122, 897, THREAD + ' (linha)', 12, 'start', '400'),
       '</svg>']
open(SVG, 'w').write(''.join(svg))
subprocess.run(['rsvg-convert', '-w', '4000', SVG, '-o', PNG], check=True)

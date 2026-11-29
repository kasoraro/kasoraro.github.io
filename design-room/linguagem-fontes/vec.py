"""Vetoriza traços a lápis: binário -> esqueleto -> linhas suaves de espessura uniforme."""
import numpy as np, cv2
from skimage.morphology import skeletonize
from scipy import ndimage

NB = [(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]

def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0], float), np.array(pts[-1], float)
    P = np.array(pts, float); ab = b - a; L = np.hypot(*ab)
    if L == 0: d = np.hypot(*(P - a).T)
    else: d = np.abs(ab[0]*(P[:,1]-a[1]) - ab[1]*(P[:,0]-a[0])) / L
    i = int(np.argmax(d))
    if d[i] > eps: return rdp(pts[:i+1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]

def trace_skeleton(sk):
    ys, xs = np.nonzero(sk); S = set(zip(ys.tolist(), xs.tolist()))
    def nbrs(p): return [(p[0]+dy, p[1]+dx) for dy, dx in NB if (p[0]+dy, p[1]+dx) in S]
    deg = {p: len(nbrs(p)) for p in S}
    used = set(); lines = []
    def ekey(a, b): return (a, b) if a < b else (b, a)
    def walk(a, b):
        line = [a, b]; used.add(ekey(a, b)); prev, cur = a, b
        while deg[cur] == 2:
            nx = [n for n in nbrs(cur) if n != prev and ekey(cur, n) not in used]
            if not nx: break
            n = nx[0]; used.add(ekey(cur, n)); line.append(n); prev, cur = cur, n
        return line
    starts = [p for p in S if deg[p] != 2]
    for p in starts:
        for n in nbrs(p):
            if ekey(p, n) not in used: lines.append(walk(p, n))
    for p in S:  # laços fechados
        for n in nbrs(p):
            if ekey(p, n) not in used: lines.append(walk(p, n))
    return [[(x, y) for y, x in l] for l in lines]

def merge_lines(lines, tol=2.5):
    """junta pedaços que se encostam em junções, para traços contínuos"""
    lines = [l[:] for l in lines if len(l) >= 2]
    changed = True
    while changed:
        changed = False
        for i in range(len(lines)):
            for j in range(i + 1, len(lines)):
                a, b = lines[i], lines[j]
                for ra in (False, True):
                    for rb in (False, True):
                        A = a[::-1] if ra else a; Bb = b[::-1] if rb else b
                        if np.hypot(A[-1][0]-Bb[0][0], A[-1][1]-Bb[0][1]) <= tol:
                            v1 = np.subtract(A[-1], A[max(0, len(A)-6)]); v2 = np.subtract(Bb[min(5, len(Bb)-1)], Bb[0])
                            n1, n2 = np.hypot(*v1), np.hypot(*v2)
                            if n1 and n2 and np.dot(v1, v2)/(n1*n2) > 0.55:
                                lines[i] = A + Bb[1:]; del lines[j]; changed = True; break
                    if changed: break
                if changed: break
            if changed: break
    return lines

def smooth_path(pts):
    """Catmull-Rom -> cúbicas"""
    if len(pts) == 2: return f'M{pts[0][0]:.1f},{pts[0][1]:.1f} L{pts[1][0]:.1f},{pts[1][1]:.1f}'
    closed = np.hypot(pts[0][0]-pts[-1][0], pts[0][1]-pts[-1][1]) < 1.0 and len(pts) > 3
    P = pts[:-1] if closed else pts
    n = len(P); d = f'M{P[0][0]:.1f},{P[0][1]:.1f}'
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = P[(i-1) % n] if closed else P[max(i-1, 0)]
        p1 = P[i]; p2 = P[(i+1) % n]
        p3 = P[(i+2) % n] if closed else P[min(i+2, n-1)]
        c1 = (p1[0] + (p2[0]-p0[0])/6, p1[1] + (p2[1]-p0[1])/6)
        c2 = (p2[0] - (p3[0]-p1[0])/6, p2[1] - (p3[1]-p1[1])/6)
        d += f' C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}'
    return d + (' Z' if closed else '')

def vectorize(b, minlen=None, eps=1.6, merge=True):
    """b: binário (True = tinta). devolve (linhas, pontos, espessura média) em pixels."""
    b = ndimage.binary_fill_holes(b) & b | b
    b = cv2.morphologyEx(b.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
    dist = ndimage.distance_transform_edt(b)
    lab, n = ndimage.label(b)
    dots = []; mask_lines = np.zeros_like(b)
    sk_all = skeletonize(b)
    thick = float(np.median(dist[sk_all])) * 2 if sk_all.any() else 3.0
    for k in range(1, n + 1):
        comp = lab == k; area = comp.sum()
        if area < 12: continue
        sk = sk_all & comp; L = sk.sum()
        ys, xs = np.nonzero(comp); w = np.ptp(xs) + 1; h = np.ptp(ys) + 1
        # ponto/bolinha cheia: esqueleto curto em relação à espessura
        if L < 3.2 * dist[comp].max() and max(w, h) < 4.5 * thick + 6:
            dots.append((xs.mean(), ys.mean(), max(np.sqrt(area / np.pi), thick * 0.6)))
        else:
            mask_lines |= sk
    lines = trace_skeleton(mask_lines)
    if minlen is None: minlen = max(4, thick * 0.9)
    # poda: tira galhinhos curtos que nascem do esqueleto
    def L(l): return sum(np.hypot(l[i+1][0]-l[i][0], l[i+1][1]-l[i][1]) for i in range(len(l)-1))
    ends = {}
    for l in lines:
        for p in (l[0], l[-1]): ends[p] = ends.get(p, 0) + 1
    lines = [l for l in lines if not (L(l) < minlen and (ends[l[0]] == 1 or ends[l[-1]] == 1) and len(lines) > 1)]
    if merge and len(lines) < 400: lines = merge_lines(lines)
    out = []
    for l in lines:
        if len(l) < 2: continue
        length = sum(np.hypot(l[i+1][0]-l[i][0], l[i+1][1]-l[i][1]) for i in range(len(l)-1))
        if length < minlen: continue
        out.append(rdp(l, eps))
    return out, dots, thick

def to_svg_paths(lines, dots, box, size=100, pad=10, stroke=None, thick=3):
    """normaliza para um quadrado size x size. devolve (lista de d, lista de pontos, escala)"""
    x0, y0, x1, y1 = box
    w, h = max(1, x1 - x0), max(1, y1 - y0)
    s = (size - 2 * pad) / max(w, h)
    ox = pad + ((size - 2 * pad) - w * s) / 2 - x0 * s
    oy = pad + ((size - 2 * pad) - h * s) / 2 - y0 * s
    T = lambda p: (p[0] * s + ox, p[1] * s + oy)
    ds = [smooth_path([T(p) for p in l]) for l in lines]
    dd = [(round(x * s + ox, 1), round(y * s + oy, 1), round(max(r * s, 2.6), 1)) for x, y, r in dots]
    return ds, dd, s

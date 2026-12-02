"""Expanded (displayed) structural formula as SVG: every atom and every bond drawn, laid out on a grid
the textbook way (main chain across, groups and H atoms up/down). Rings fall back to an RDKit drawing
with every H shown."""
import itertools
from rdkit import Chem
from rdkit.Chem import rdDepictor
from rdkit.Chem.Draw import rdMolDraw2D
import re

DIRS = [(0, -1), (0, 1), (-1, 0), (1, 0)]          # up, down, left, right (y grows downwards)
COL = {'O': '#d6271c', 'N': '#2453c9', 'Cl': '#1d8a2c', 'Br': '#8a2a12', 'I': '#6b2a8a', 'F': '#1d8a2c'}


def longest_path(m):
    def far(start):
        dist, prev, todo = {start: 0}, {start: None}, [start]
        while todo:
            a = todo.pop(0)
            for nb in m.GetAtomWithIdx(a).GetNeighbors():
                if nb.GetIdx() not in dist: dist[nb.GetIdx()] = dist[a] + 1; prev[nb.GetIdx()] = a; todo.append(nb.GetIdx())
        end = max(dist, key=lambda k: (dist[k], m.GetAtomWithIdx(k).GetSymbol() == 'C'))
        return end, prev
    # prefer a carbon end so the chain is carbons first
    cs = [a.GetIdx() for a in m.GetAtoms() if a.GetSymbol() == 'C'] or [0]
    a, _ = far(cs[0]); b, prev = far(a)
    path = [b]
    while prev[path[-1]] is not None: path.append(prev[path[-1]])
    return path


def layout(m):
    """heavy atoms on a grid, 2 units apart; returns {idx:(x,y)} and H spots {idx:[(x,y)...]} or None"""
    path = longest_path(m)
    if m.GetAtomWithIdx(path[0]).GetSymbol() != 'C' and m.GetAtomWithIdx(path[-1]).GetSymbol() == 'C': path.reverse()
    pos = {a: (2 * i, 0) for i, a in enumerate(path)}
    rest = []                     # (parent, child) in BFS order
    seen = set(path)
    todo = list(path)
    while todo:
        a = todo.pop(0)
        for nb in m.GetAtomWithIdx(a).GetNeighbors():
            if nb.GetIdx() not in seen:
                seen.add(nb.GetIdx()); rest.append((a, nb.GetIdx())); todo.append(nb.GetIdx())

    def options(parent, child):
        px, py = pos[parent]
        gp = [p for p in pos if p != child and m.GetBondBetweenAtoms(p, parent)]
        inc = None
        if parent not in path:
            g = [p for p in gp][0]; inc = ((px - pos[g][0]) // 2, (py - pos[g][1]) // 2)
        order = [(0, -1), (0, 1)] if inc is None else [inc] + [d for d in DIRS if d != inc and d != (-inc[0], -inc[1])]
        return [(px + 2 * dx, py + 2 * dy) for dx, dy in order]

    def used():
        occ = set(pos.values())
        for b in m.GetBonds():
            i, j = b.GetBeginAtomIdx(), b.GetEndAtomIdx()
            if i in pos and j in pos: occ.add(((pos[i][0] + pos[j][0]) // 2, (pos[i][1] + pos[j][1]) // 2))
        return occ

    def h_spots():
        occ = used(); want = {}
        for idx in pos:
            n = m.GetAtomWithIdx(idx).GetTotalNumHs()
            if not n: continue
            x, y = pos[idx]
            free = [(x + dx, y + dy) for dx, dy in DIRS if (x + dx, y + dy) not in occ]
            want[idx] = (n, free)
        # pick spots, atoms with fewest choices first, never sharing a spot or sitting next to another atom's H
        out, taken = {}, set()
        for idx in sorted(want, key=lambda k: len(want[k][1]) - want[k][0]):
            n, free = want[idx]
            ok = [f for f in free if f not in taken and all(abs(f[0] - t[0]) + abs(f[1] - t[1]) > 1 for t in taken)]
            if len(ok) < n: return None
            lin = any(b.GetBondType() == Chem.BondType.TRIPLE for b in m.GetAtomWithIdx(idx).GetBonds())
            pref = sorted(ok, key=lambda f: (0 if (f[1] != pos[idx][1]) != lin else 1))   # up/down first (in line for C≡C), then the rest
            out[idx] = pref[:n]; taken.update(pref[:n])
        return out

    def place(k):
        if k == len(rest): return h_spots()
        parent, child = rest[k]
        for spot in options(parent, child):
            mid = ((spot[0] + pos[parent][0]) // 2, (spot[1] + pos[parent][1]) // 2)
            occ = used()
            if spot in occ or mid in occ: continue
            if any(abs(spot[0] - q[0]) + abs(spot[1] - q[1]) < 2 for q in pos.values()): continue
            pos[child] = spot
            r = place(k + 1)
            if r: return r
            del pos[child]
        return None

    hs = place(0)
    return (pos, hs) if hs is not None else None


def svg_grid(m, pos, hs, unit=27):
    pts = list(pos.values()) + [p for v in hs.values() for p in v]
    x0 = min(p[0] for p in pts); y0 = min(p[1] for p in pts)
    W = (max(p[0] for p in pts) - x0) * unit + 2 * unit; H = (max(p[1] for p in pts) - y0) * unit + 2 * unit
    P = lambda p: ((p[0] - x0) * unit + unit, (p[1] - y0) * unit + unit)
    out = []
    def line(a, b, order):
        (x1, y1), (x2, y2) = P(a), P(b)
        dx, dy = x2 - x1, y2 - y1; L = (dx * dx + dy * dy) ** .5; ux, uy = dx / L, dy / L
        cut = 8.5
        x1, y1, x2, y2 = x1 + ux * cut, y1 + uy * cut, x2 - ux * cut, y2 - uy * cut
        offs = [0] if order == 1 else [-2.6, 2.6] if order == 2 else [-4, 0, 4]
        for o in offs:
            out.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f"/>' % (x1 - uy * o, y1 + ux * o, x2 - uy * o, y2 + ux * o))
    for b in m.GetBonds():
        i, j = b.GetBeginAtomIdx(), b.GetEndAtomIdx()
        line(pos[i], pos[j], {Chem.BondType.SINGLE: 1, Chem.BondType.DOUBLE: 2, Chem.BondType.TRIPLE: 3}[b.GetBondType()])
    for idx, spots in hs.items():
        for sp in spots: line(pos[idx], sp, 1)
    txt = []
    for idx, p in pos.items():
        el = m.GetAtomWithIdx(idx).GetSymbol(); x, y = P(p)
        txt.append('<text x="%.1f" y="%.1f" fill="%s">%s</text>' % (x, y, COL.get(el, '#1d2a30'), el))
    for spots in hs.values():
        for sp in spots:
            x, y = P(sp); txt.append('<text x="%.1f" y="%.1f">H</text>' % (x, y))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" class="expanded">' % (W, H, W, H) +
            '<g stroke="#1d2a30" stroke-width="1.8" stroke-linecap="round">' + ''.join(out) + '</g>' +
            '<g font-family="Nunito,Arial,sans-serif" font-size="16" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="#1d2a30">' + ''.join(txt) + '</g></svg>')


def svg_rdkit(m):
    mh = Chem.AddHs(m); rdDepictor.Compute2DCoords(mh)
    for a in mh.GetAtoms():
        if a.GetSymbol() == 'C': a.SetProp('atomLabel', 'C')
    d = rdMolDraw2D.MolDraw2DSVG(300, 240)
    o = d.drawOptions(); o.clearBackground = False; o.bondLineWidth = 1.8; o.useBWAtomPalette(); o.minFontSize = 13; o.padding = 0.06
    d.DrawMolecule(mh); d.FinishDrawing()
    s = d.GetDrawingText()
    s = re.sub(r'<\?xml[^>]*\?>\s*', '', s); s = re.sub(r'<!-- .*? -->\s*', '', s)
    s = re.sub(r"<rect[^>]*style='opacity:1.0;fill:#FFFFFF[^>]*>\s*</rect>", '', s)
    s = re.sub(r'(\d+\.\d)\d+', r'\1', s)
    s = re.sub(r" class='[^']*'", '', s)
    s = s.replace("style='fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:1.8px;stroke-linecap:butt;stroke-linejoin:miter;stroke-opacity:1'", "fill='none' stroke='#000' stroke-width='1.8'")
    return re.sub(r'\s+', ' ', s).strip()


def expanded_svg(smi):
    m = Chem.MolFromSmiles(smi)
    if m.GetRingInfo().NumRings():
        Chem.Kekulize(m, clearAromaticFlags=True)
        return svg_rdkit(m)
    r = layout(m)
    if r is None: raise ValueError('no grid layout for ' + smi)
    return svg_grid(m, *r)


if __name__ == '__main__':
    import sys
    smis = sys.argv[1:] or ['CCCCC=O', 'CC(C)CC', 'CC(C)(C)C', 'CCC(CC)CC', 'CC(=O)OCC', 'CC(C)C(=O)O', 'CC=C(C)C', 'CCC(C)(C)O', 'C#CCC', 'CCC#N', 'CC(C)N', 'CCC(N)=O', 'CC(=O)Cl', 'CC(C)CBr', 'CCC(=O)OC', 'C=CC=C', 'Cc1ccccc1']
    html = '<html><body style="display:flex;flex-wrap:wrap;gap:16px;background:#fff">' + ''.join('<div style="border:1px solid #ccc;padding:6px"><div>%s</div>%s</div>' % (s, expanded_svg(s)) for s in smis) + '</body></html>'
    open('/tmp/dt/exp.html', 'w').write(html)

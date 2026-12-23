"""Build the Notes pictures (notes/*.svg + js/notespics.js).

Each homologous series gets two pictures in a mix of skeletal, structural and condensed formulas.
Every picture highlights the functional group, and the page shows the group's name and the IUPAC name.

Checks (RDKit):
  * skeletal: the SMILES matches the functional-group SMARTS, and the numbered atoms are carbons in order
  * structural / condensed grids: the molecular formula of the drawing equals the formula of the SMILES,
    and for structural drawings (every atom written) the bonded graph is the same molecule as the SMILES
Run:  python3 tools/notes_build.py
"""
import json, os, re, sys
from rdkit.Chem import rdMolTransforms
from rdkit import Chem
from rdkit.Chem import rdDepictor, rdMolDescriptors
from rdkit.Chem.Draw import rdMolDraw2D

rdDepictor.SetPreferCoordGen(True)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'notes')
HL = (1.0, 0.85, 0.42)
HL_HEX = '#ffd96b'
INK = '#22302f'

# names follow the user's SK025 notes (Sir Haikal), Dec 2026
FG = {
    'alkane': 'no functional group (only C–C single bonds)',
    'alkene': 'carbon–carbon double bond',
    'alkyne': 'carbon–carbon triple bond',
    'arene': 'benzene ring / phenyl group',
    'phenol': 'phenol group (–OH on a benzene ring)',
    'haloalkane': 'halogen',
    'alcohol': 'hydroxyl group (–OH)',
    'ether': 'alkoxy group (C–O–C)',
    'aldehyde': 'carbonyl group (–CHO)',
    'ketone': 'carbonyl group (C=O)',
    'carboxylic': 'carboxyl group (–COOH)',
    'ester': 'carboalkoxy group (–COO–)',
    'amine': 'amino group (–NH₂)',
    'amide': 'carboxamide group (–CONH₂)',
    'acylchloride': 'acyl chloride group (–COCl)',
    'nitrile': 'cyano group (–C≡N)',
    'anhydride': 'anhydride group (–CO–O–CO–)',
}

# ---------------------------------------------------------------------------------------------
# Pictures. Skeletal: SMILES with atom-map numbers = carbon numbering; 'hl' = SMARTS of the group
# (atoms tagged :9 in the SMARTS keep their bond highlighted but not the atom itself).
# Grids: rows of cells separated by spaces. Atom cells sit on even rows/columns, bond cells between.
#   bonds: - = #  (horizontal)   | || (vertical)   ~ joined with no line (condensed)   _ empty
#   suffix * = highlighted,  @n = carbon number n.
# ---------------------------------------------------------------------------------------------
PICS = [
    # ---- alkane
    dict(s='alkane', kind='skeletal', name='3-ethyl-2-methylpentane',
         smi='[CH3:1][CH:2]([CH3])[CH:3]([CH2][CH3])[CH2:4][CH3:5]', hl='[#6]~[#6]', all_cc=True),
    dict(s='alkane', kind='condensed', name='2,2-dimethylbutane', smi='CC(C)(C)CC', num='above', grid='''
        _    _  CH3  _  _    _  _
        _    _  |*   _  _    _  _
        CH3@1 -* C@2  -* CH2@3 -* CH3@4
        _    _  |*   _  _    _  _
        _    _  CH3  _  _    _  _'''),
    # ---- alkene
    dict(s='alkene', kind='skeletal', name='buta-1,3-diene', smi='[CH2:1]=[CH:2][CH:3]=[CH2:4]', hl='C=C'),
    dict(s='alkene', kind='condensed', name='2-methylbut-1-ene', smi='C=C(C)CC', num='above', grid='''
        CH2@1 =* C@2 - CH2@3 - CH3@4
        _     _  |   _ _     _ _
        _     _  CH3 _ _     _ _'''),
    # ---- alkyne
    dict(s='alkyne', kind='structural', name='but-2-yne', smi='CC#CC', grid='''
        _ _ H    _  _    _  _    _ H    _ _
        _ _ |    _  _    _  _    _ |    _ _
        H - C@1  -  C@2  #* C@3  - C@4  - H
        _ _ |    _  _    _  _    _ |    _ _
        _ _ H    _  _    _  _    _ H    _ _''', hlcells='C@2 C@3'),
    dict(s='alkyne', kind='skeletal', name='4-methylpent-2-yne', smi='[CH3:1][C:2]#[C:3][CH:4]([CH3])[CH3:5]', hl='C#C'),
    # ---- arene
    dict(s='arene', kind='skeletal', name='1,4-dimethylbenzene', smi='C[c:1]1[cH:2][cH:3][c:4](C)[cH:5][cH:6]1', hl='c1ccccc1'),
    dict(s='arene', kind='skeletal', name='ethylbenzene', smi='CCc1ccccc1', hl='c1ccccc1'),
    # ---- haloalkane
    dict(s='haloalkane', kind='structural', name='1,2-dichloropropane', smi='ClCC(Cl)C', grid='''
        _   _  H    _ H    _ H    _ _
        _   _  |    _ |    _ |    _ _
        Cl* -* C@1  - C@2  - C@3  - H
        _   _  |    _ |*   _ |    _ _
        _   _  H    _ Cl*  _ H    _ _'''),
    dict(s='haloalkane', kind='skeletal', name='2-bromo-2-methylpropane', smi='[CH3:1][C:2](Br)([CH3])[CH3:3]', hl='[#6:9]Br'),
    # ---- alcohol
    dict(s='alcohol', kind='structural', name='propane-1,2-diol', smi='OCC(O)C', grid='''
        _   _  H    _ H    _ H    _ _
        _   _  |    _ |    _ |    _ _
        HO* -* C@1  - C@2  - C@3  - H
        _   _  |    _ |*   _ |    _ _
        _   _  H    _ OH*  _ H    _ _'''),
    dict(s='alcohol', kind='skeletal', name='2-methylbutan-2-ol', smi='[CH3:1][C:2](O)([CH3])[CH2:3][CH3:4]', hl='[#6:9][OX2H]'),
    # ---- ether
    dict(s='ether', kind='condensed', name='ethoxyethane', smi='CCOCC', grid='''
        CH3 - CH2 -* O* -* CH2 - CH3'''),
    dict(s='ether', kind='skeletal', name='2-methoxypropane', smi='[CH3:1][CH:2]([CH3:3])OC', hl='[#6:9][OX2][#6:9]'),
    # ---- aldehyde
    dict(s='aldehyde', kind='condensed', name='2-methylpropanal', smi='CC(C)C=O', num='above', grid='''
        CH3@3 - CH@2 -* CHO@1*
        _     _ |    _  _
        _     _ CH3  _  _'''),
    dict(s='aldehyde', kind='skeletal', name='pentanedial', smi='O=[CH:1][CH2:2][CH2:3][CH2:4][CH:5]=O', hl='[CX3H1](=O)'),
    # ---- ketone
    dict(s='ketone', kind='condensed', name='pentane-2,4-dione', smi='CC(=O)CC(=O)C', num='above', grid='''
        CH3@1 ~ CO@2* ~ CH2@3 ~ CO@4* ~ CH3@5'''),
    dict(s='ketone', kind='skeletal', name='3-methylbutan-2-one', smi='[CH3:1][C:2](=O)[CH:3]([CH3])[CH3:4]', hl='[$([CX3](=O)([#6])[#6])]=O'),
    # ---- carboxylic acid
    dict(s='carboxylic', kind='structural', name='propanoic acid', smi='CCC(=O)O', grid='''
        _ _ H    _ H    _ O*   _  _
        _ _ |    _ |    _ ||*  _  _
        H - C@3  - C@2  -* C@1* -* OH*
        _ _ |    _ |    _ _    _  _
        _ _ H    _ H    _ _    _  _'''),
    dict(s='carboxylic', kind='condensed', name='butanedioic acid', smi='OC(=O)CCC(=O)O', num='above', grid='''
        HOOC@1* -* CH2@2 - CH2@3 -* COOH@4*'''),
    # ---- ester
    dict(s='ester', kind='skeletal', name='ethyl 2-methylpropanoate', smi='[CH3:3][CH:2]([CH3])[C:1](=O)OCC', hl='[#6:9][CX3](=O)[OX2][#6:9]'),
    dict(s='ester', kind='condensed', name='methyl ethanoate', smi='CC(=O)OC', grid='''
        CH3 -* COO* -* CH3'''),
    # ---- amine
    dict(s='amine', kind='structural', name='ethane-1,2-diamine', smi='NCCN', grid='''
        _    _  H    _ H    _  _
        _    _  |    _ |    _  _
        H2N* -* C@1  - C@2  -* NH2*
        _    _  |    _ |    _  _
        _    _  H    _ H    _  _'''),
    dict(s='amine', kind='skeletal', name='butan-2-amine', smi='[CH3:1][CH:2](N)[CH2:3][CH3:4]', hl='[#6:9][NX3H2]'),
    # ---- amide
    dict(s='amide', kind='condensed', name='2-methylpropanamide', smi='CC(C)C(N)=O', num='above', grid='''
        CH3@3 - CH@2 -* CONH2@1*
        _     _ |    _  _
        _     _ CH3  _  _'''),
    dict(s='amide', kind='skeletal', name='hexanediamide', smi='N[C:1](=O)[CH2:2][CH2:3][CH2:4][CH2:5][C:6](N)=O', hl='[#6:9][CX3](=O)[NX3H2]'),
    # ---- acyl chloride
    dict(s='acylchloride', kind='skeletal', name='2-methylpropanoyl chloride', smi='[CH3:3][CH:2]([CH3])[C:1](=O)Cl', hl='[#6:9][CX3](=O)Cl'),
    dict(s='acylchloride', kind='condensed', name='butanoyl chloride', smi='CCCC(=O)Cl', num='above', grid='''
        CH3@4 - CH2@3 - CH2@2 -* COCl@1*'''),
    # ---- nitrile
    dict(s='nitrile', kind='structural', name='propanenitrile', smi='CCC#N', grid='''
        _ _ H    _ H    _  _    _  _
        _ _ |    _ |    _  _    _  _
        H - C@3  - C@2  -* C@1* #* N*
        _ _ |    _ |    _  _    _  _
        _ _ H    _ H    _  _    _  _'''),
    dict(s='nitrile', kind='condensed', name='butanedinitrile', smi='N#CCCC#N', num='above', grid='''
        NC@1* -* CH2@2 - CH2@3 -* CN@4*'''),
    # ---- anhydride
    dict(s='anhydride', kind='skeletal', name='ethanoic anhydride', smi='CC(=O)OC(C)=O', hl='[#6:9][CX3](=O)[OX2][CX3](=O)[#6:9]'),
    dict(s='anhydride', kind='condensed', name='propanoic anhydride', smi='CCC(=O)OC(=O)CC', grid='''
        CH3 - CH2 -* CO* -* O* -* CO* -* CH2 - CH3'''),
    # ---- phenol (the whole ring + OH is highlighted, as circled in the SK025 notes)
    dict(s='phenol', kind='skeletal', name='phenol', smi='Oc1ccccc1', hl='[OX2H]c1ccccc1'),
    dict(s='phenol', kind='skeletal', name='4-methylphenol', smi='Cc1ccc(O)cc1', hl='[OX2H]c1ccccc1'),
]

SER = {'alkene': '[CX3]=[CX3]', 'alkyne': 'C#C', 'arene': 'c1ccccc1', 'haloalkane': '[CX4][Cl,Br,I,F]',
       'alcohol': '[CX4][OX2H]', 'ether': '[CX4][OX2][CX4]', 'aldehyde': '[CX3H1](=O)[#6]', 'ketone': '[#6][CX3](=O)[#6]',
       'carboxylic': '[CX3](=O)[OX2H1]', 'ester': '[#6][CX3](=O)[OX2][#6]', 'amine': '[CX4][NX3H2]', 'amide': '[CX3](=O)[NX3H2]',
       'acylchloride': '[CX3](=O)Cl', 'nitrile': 'C#N', 'anhydride': '[CX3](=O)[OX2][CX3](=O)', 'phenol': 'c[OX2H]'}
# each picture may only contain its own series' group (so the label is never misleading)
OTHER_OK = {'phenol': {'arene'}, 'anhydride': {'ketone', 'ester'}, 'ester': {'ketone'}, 'carboxylic': set(), 'amide': set(), 'acylchloride': set()}


def check_series(p):
    m = Chem.MolFromSmiles(p['smi'])
    if p['s'] == 'alkane':
        assert all(a.GetSymbol() == 'C' for a in m.GetAtoms()) and all(b.GetBondType() == Chem.BondType.SINGLE for b in m.GetBonds()) and not m.GetRingInfo().NumRings(), p['name']
        return
    assert m.HasSubstructMatch(Chem.MolFromSmarts(SER[p['s']])), ('series group missing', p['name'])
    for k, q in SER.items():
        if k == p['s'] or k in OTHER_OK.get(p['s'], set()): continue
        if k == 'ketone' and p['s'] in ('carboxylic', 'amide', 'acylchloride', 'aldehyde'): continue
        assert not m.HasSubstructMatch(Chem.MolFromSmarts(q)), ('extra group', k, p['name'])


TOK = re.compile(r'([A-Z][a-z]?)(\d*)')
HEAVY = {'C', 'O', 'N', 'Cl', 'Br', 'I', 'F'}


def formula_counts(tok):
    out = {}
    for el, n in TOK.findall(tok):
        out[el] = out.get(el, 0) + (int(n) if n else 1)
    return out


def smiles_counts(smi):
    m = Chem.AddHs(Chem.MolFromSmiles(smi))
    out = {}
    for a in m.GetAtoms():
        out[a.GetSymbol()] = out.get(a.GetSymbol(), 0) + 1
    return out


# ------------------------------------------------------------------ skeletal (RDKit)
def skeletal(p):
    m = Chem.MolFromSmiles(p['smi'])
    nums = {}
    for a in m.GetAtoms():
        if a.GetAtomMapNum():
            assert a.GetSymbol() == 'C', p['name']
            nums[a.GetIdx()] = a.GetAtomMapNum(); a.SetAtomMapNum(0)
    if nums:
        assert sorted(nums.values()) == list(range(1, len(nums) + 1)), p['name']
    q = Chem.MolFromSmarts(p['hl'])
    matches = m.GetSubstructMatches(q)
    assert matches, ('group not found', p['name'])
    anchor = [a.GetIdx() for a in q.GetAtoms() if a.GetAtomMapNum() == 9]
    hatoms, hbonds = set(), set()
    for mt in matches:
        for qa, ma in enumerate(mt):
            if qa not in anchor: hatoms.add(ma)
        for b in q.GetBonds():
            hbonds.add(m.GetBondBetweenAtoms(mt[b.GetBeginAtomIdx()], mt[b.GetEndAtomIdx()]).GetIdx())
    if p.get('all_cc'):
        hatoms = {a.GetIdx() for a in m.GetAtoms() if a.GetSymbol() == 'C'}
        hbonds = {b.GetIdx() for b in m.GetBonds()}
    for i, n in nums.items():
        m.GetAtomWithIdx(i).SetProp('atomNote', str(n))
    rdDepictor.Compute2DCoords(m)
    pos = m.GetConformer().GetPositions()
    bl = sum(rdMolTransforms.GetBondLength(m.GetConformer(), b.GetBeginAtomIdx(), b.GetEndAtomIdx()) for b in m.GetBonds()) / m.GetNumBonds()
    k = 50 / bl   # pixels per coordinate unit (≈50 px bonds)
    w = int((pos[:, 0].max() - pos[:, 0].min()) * k + 90); h = int((pos[:, 1].max() - pos[:, 1].min()) * k + 80)
    d = rdMolDraw2D.MolDraw2DSVG(w, h)
    o = d.drawOptions()
    o.clearBackground = False; o.bondLineWidth = 2; o.fixedBondLength = 50; o.padding = 0.12
    o.useBWAtomPalette(); o.baseFontSize = 0.55; o.minFontSize = 15; o.maxFontSize = 19; o.annotationFontScale = 0.75
    o.setHighlightColour(HL); o.highlightRadius = 0.22; o.fillHighlights = True; o.highlightBondWidthMultiplier = 11
    o.setAnnotationColour((0.12, 0.45, 0.45))
    # even highlight: carbons get a circle as wide as the bond band; atoms drawn with letters (O, N, Cl, OH…) a circle that covers the letters
    radii = {i: (0.22 if m.GetAtomWithIdx(i).GetSymbol() == 'C' else 0.40) for i in hatoms}
    d.DrawMolecule(m, highlightAtoms=sorted(hatoms), highlightBonds=sorted(hbonds),
                   highlightAtomColors={i: HL for i in hatoms}, highlightBondColors={i: HL for i in hbonds}, highlightAtomRadii=radii)
    d.FinishDrawing()
    svg = d.GetDrawingText()
    svg = svg[svg.index('<svg'):]
    return svg


# ------------------------------------------------------------------ grids (structural / condensed)
def parse_grid(p):
    rows = [r.split() for r in p['grid'].strip('\n').splitlines() if r.strip()]
    w = max(len(r) for r in rows)
    rows = [r + ['_'] * (w - len(r)) for r in rows]
    cells = []
    for r, row in enumerate(rows):
        out = []
        for c, t in enumerate(row):
            num = None; hl = False
            if '@' in t:
                t, rest = t.split('@', 1)
                if rest.endswith('*'): hl = True; rest = rest[:-1]
                num = int(rest)
            if t.endswith('*'): hl = True; t = t[:-1]
            if t == '_': t = ''
            out.append({'t': t, 'hl': hl, 'num': num, 'atom': r % 2 == 0 and c % 2 == 0})
        cells.append(out)
    for key in (p.get('hlcells') or '').split():
        for row in cells:
            for x in row:
                if x['num'] is not None and 'C@%d' % x['num'] == key: x['hl'] = True
    return cells


def check_grid(p, cells):
    tot = {}
    for row in cells:
        for x in row:
            if x['atom'] and x['t']:
                for k, v in formula_counts(x['t']).items(): tot[k] = tot.get(k, 0) + v
    want = smiles_counts(p['smi'])
    assert tot == want, ('formula', p['name'], tot, want)
    nums = sorted(x['num'] for row in cells for x in row if x['num'] is not None)
    assert nums == list(range(1, len(nums) + 1)), ('numbers', p['name'], nums)
    if p['kind'] != 'structural':
        return
    # every atom written: rebuild the molecule from the drawing and compare
    rw = Chem.RWMol(); idx = {}
    H = len(cells); W = len(cells[0])
    for r in range(0, H, 2):
        for c in range(0, W, 2):
            t = cells[r][c]['t']
            if not t: continue
            cnt = formula_counts(t)
            heavy = [e for e in cnt if e in HEAVY]
            if not heavy: idx[(r, c)] = ('H', None); continue
            assert len(heavy) == 1 and cnt[heavy[0]] == 1, ('structural cells hold one heavy atom', t)
            a = Chem.Atom(heavy[0]); a.SetNoImplicit(True); a.SetNumExplicitHs(cnt.get('H', 0))
            idx[(r, c)] = ('X', rw.AddAtom(a))
    order = {'-': 1, '|': 1, '=': 2, '||': 2, '#': 3}
    def link(a, b, t):
        A, B = idx.get(a), idx.get(b)
        assert A and B, ('dangling bond', p['name'], a, b)
        if A[0] == 'H' and B[0] == 'H': raise AssertionError('H–H')
        if A[0] == 'H' or B[0] == 'H':
            X = B if A[0] == 'H' else A
            at = rw.GetAtomWithIdx(X[1]); at.SetNumExplicitHs(at.GetNumExplicitHs() + 1); return
        rw.AddBond(A[1], B[1], {1: Chem.BondType.SINGLE, 2: Chem.BondType.DOUBLE, 3: Chem.BondType.TRIPLE}[order[t]])
    for r in range(H):
        for c in range(W):
            t = cells[r][c]['t']
            if t in ('-', '=', '#'): link((r, c - 1), (r, c + 1), t)
            elif t in ('|', '||'): link((r - 1, c), (r + 1, c), t)
    m = rw.GetMol(); Chem.SanitizeMol(m)
    got = Chem.MolToSmiles(Chem.RemoveHs(m)); want_s = Chem.MolToSmiles(Chem.MolFromSmiles(p['smi']))
    assert got == want_s, ('structure', p['name'], got, want_s)


CW = {'C': 13, 'H': 13, 'O': 14, 'N': 13, 'l': 5, 'r': 7, 'B': 12, 'I': 6, 'F': 11}
FS = 19


def text_w(t):
    w = 0
    for ch in t:
        w += 8 if ch.isdigit() else CW.get(ch, 12)
    return w


def text_svg(t, x, y):
    parts = re.findall(r'[A-Za-z]+|\d+', t)
    s = '<text x="%.1f" y="%.1f" text-anchor="middle" font-size="%d" fill="%s">' % (x, y, FS, INK)
    for q in parts:
        if q.isdigit(): s += '<tspan font-size="%d" dy="5">%s</tspan><tspan dy="-5"></tspan>' % (FS - 5, q)
        else: s += q
    return s + '</text>'


def grid_svg(p, cells):
    H = len(cells); W = len(cells[0])
    colw = []
    for c in range(W):
        if c % 2 == 0:
            colw.append(max(16, max((text_w(cells[r][c]['t']) for r in range(0, H, 2)), default=16)) + 6)
        else:
            ts = [cells[r][c]['t'] for r in range(H)]
            colw.append(0 if all(t in ('~', '', '|', '||') for t in ts[::2]) and any(t == '~' for t in ts) else (20 if p['kind'] == 'structural' else 15))
    rowh = [30 if r % 2 == 0 else 20 for r in range(H)]
    top = 26 if p.get('num') == 'above' else 8
    xs = [10]; [xs.append(xs[-1] + w) for w in colw]
    ys = [top]; [ys.append(ys[-1] + h) for h in rowh]
    width = xs[-1] + 22; height = ys[-1] + (18 if p.get('num') != 'above' else 8)
    hl, ink, nums = [], [], []
    for r in range(H):
        for c in range(W):
            x = cells[r][c]; t = x['t']
            if not t: continue
            x0, x1, y0, y1 = xs[c], xs[c + 1], ys[r], ys[r + 1]
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            if x['hl']:
                pad = 3
                # one even strip: every piece is 26 px tall (or 22 px wide when vertical) and overlaps its neighbours, so there are no gaps or lumps
                if x['atom']: hl.append((x0 - 1, cy - 13, x1 - x0 + 2, 26))
                elif t in ('|', '||'): hl.append((cx - 11, y0 - 8, 22, y1 - y0 + 16))
                else: hl.append((x0 - 6, cy - 13, x1 - x0 + 12, 26))
            if x['atom']:
                ink.append(text_svg(t, cx, cy + 6.5))
            elif t in ('-', '=', '#'):
                a, b = x0 + 2, x1 - 2
                offs = {'-': [0], '=': [-3, 3], '#': [-4.5, 0, 4.5]}[t]
                for o in offs: ink.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f"/>' % (a, cy + o, b, cy + o))
            elif t in ('|', '||'):
                a, b = y0 - 3, y1 + 3
                offs = {'|': [0], '||': [-3, 3]}[t]
                for o in offs: ink.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f"/>' % (cx + o, a, cx + o, b))
            if x['num'] is not None:
                if p.get('num') == 'above': nx, ny = cx, y0 - 9
                else:
                    nx = x1 + (xs[c + 2] - x1) / 2 if c + 2 < len(xs) else x1 + 8
                    ny = y1 + (ys[r + 2] - y1) / 2 if r + 2 < len(ys) else y1 + 10
                nums.append('<circle cx="%.1f" cy="%.1f" r="7.5" fill="#fff" stroke="#1f7373" stroke-width="1.3"/><text x="%.1f" y="%.1f" text-anchor="middle" font-size="11" font-weight="700" fill="#1f7373">%d</text>' % (nx, ny, nx, ny + 4, x['num']))
    s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" font-family="Arial, Helvetica, sans-serif">' % (width, height, width, height)
    s += ''.join('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="6" fill="%s"/>' % (a, b, c, d, HL_HEX) for a, b, c, d in hl)
    s += '<g stroke="%s" stroke-width="1.8" stroke-linecap="round">' % INK + ''.join(i for i in ink if i.startswith('<line')) + '</g>'
    s += ''.join(i for i in ink if i.startswith('<text')) + ''.join(nums)
    return s + '</svg>'


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {}; count = {}
    for p in PICS:
        count[p['s']] = count.get(p['s'], 0) + 1
        fn = '%s-%d.svg' % (p['s'], count[p['s']])
        check_series(p)
        if p['kind'] == 'skeletal':
            svg = skeletal(p)
        else:
            cells = parse_grid(p); check_grid(p, cells); svg = grid_svg(p, cells)
        # the group must really be in the molecule
        open(os.path.join(OUT, fn), 'w').write(svg)
        meta.setdefault(p['s'], []).append({'f': 'notes/' + fn, 'k': p['kind'], 'n': p['name'], 'g': FG[p['s']]})
        print('ok  %-13s %-10s %s' % (p['s'], p['kind'], p['name']))
    assert all(len(v) == 2 for v in meta.values()) and len(meta) == 17
    js = '/* Generated by tools/notes_build.py – do not edit by hand. */\nwindow.NOTES_PICS = ' + json.dumps(meta, ensure_ascii=False, indent=1) + ';\n'
    open(os.path.join(ROOT, 'js', 'notespics.js'), 'w').write(js)
    print('wrote', len(PICS), 'pictures')


if __name__ == '__main__':
    main()

"""Build js/drawq.js – the Draw It! question bank.

Every question is checked here with RDKit:
  * the example answer really is a correct answer (same marking rules the game uses),
  * condensed formulas have the same atom counts as their SMILES,
  * a few known wrong answers really are marked wrong.
Skeletal pictures for 'condensed' questions are drawn by RDKit.

Run:  python3 tools/draw_build.py
"""
import json, re, os
from rdkit import Chem
from rdkit.Chem import rdDepictor
from rdkit.Chem.Draw import rdMolDraw2D
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from expanded import expanded_svg

rdDepictor.SetPreferCoordGen(True)

# ---------------------------------------------------------------- series rules (shared with js/draw.js)
SERIES = [  # key, label, SMARTS
    ('carboxylic', 'carboxylic acid', '[CX3](=O)[OX2H1]'),
    ('ester', 'ester', '[CX3](=O)[OX2][#6;!$([#6]=O)]'),
    ('acylchloride', 'acyl chloride', '[CX3](=O)Cl'),
    ('amide', 'amide', '[CX3](=O)[NX3]'),
    ('nitrile', 'nitrile', '[CX2]#N'),
    ('aldehyde', 'aldehyde', '[$([CX3H1](=O)[#6]),$([CX3H2]=O)]'),
    ('ketone', 'ketone', '[#6][CX3](=O)[#6]'),
    ('alcohol', 'alcohol', '[CX4][OX2H]'),
    ('phenol', 'phenol', 'c[OX2H]'),
    ('amine', 'amine', '[NX3;!$(N[#6]=[#7,#8,#16])][#6]'),
    ('ether', 'ether', '[#6;!$([#6]=O)][OX2][#6;!$([#6]=O)]'),
    ('haloalkane', 'haloalkane', '[CX4][F,Cl,Br,I]'),
    ('alkyne', 'alkyne', '[CX2]#[CX2]'),
    ('alkene', 'alkene', '[CX3]=[CX3]'),
    ('arene', 'arene', 'c1ccccc1'),
]
PATT = [(k, l, Chem.MolFromSmarts(s)) for k, l, s in SERIES]
LABEL = {k: l for k, l, _ in SERIES}
LABEL.update({'alkane': 'alkane', 'cycloalkane': 'cycloalkane'})


def canon(m):
    m = Chem.Mol(m); Chem.RemoveStereochemistry(m)
    return Chem.MolToSmiles(m)


def series_of(m):
    s = [k for k, _, p in PATT if m.HasSubstructMatch(p)]
    if not s:
        if all(a.GetSymbol() in ('C',) for a in m.GetAtoms()):
            s = ['cycloalkane' if m.GetRingInfo().NumRings() else 'alkane']
    return s


def formula(m):
    mh = Chem.AddHs(m); c = {}
    for a in mh.GetAtoms():
        c[a.GetSymbol()] = c.get(a.GetSymbol(), 0) + 1
    keys = (['C', 'H'] if 'C' in c else []) + sorted(k for k in c if k not in ('C', 'H'))
    return ''.join(k + (str(c[k]) if c[k] > 1 else '') for k in keys)


def skeleton(m):
    """carbon-only graph, all bonds single – the 'carbon chain' of the molecule"""
    rw = Chem.RWMol(m)
    for b in rw.GetBonds():
        b.SetBondType(Chem.BondType.SINGLE); b.SetIsAromatic(False)
    for a in rw.GetAtoms():
        a.SetIsAromatic(False); a.SetNoImplicit(False); a.SetNumExplicitHs(0); a.SetFormalCharge(0)
    for a in sorted(rw.GetAtoms(), key=lambda a: -a.GetIdx()):
        if a.GetSymbol() != 'C':
            rw.RemoveAtom(a.GetIdx())
    mm = rw.GetMol(); Chem.SanitizeMol(mm)
    return Chem.MolToSmiles(mm)


def isomer_kind(given, drawn):
    if formula(given) != formula(drawn): return 'notisomer'
    if canon(given) == canon(drawn): return 'same'
    if sorted(series_of(given)) != sorted(series_of(drawn)): return 'functional'
    if skeleton(given) != skeleton(drawn): return 'chain'
    return 'positional'


def mark(q, smi):
    m = Chem.MolFromSmiles(smi)
    if m is None: return 'invalid'
    if q['t'] in ('condensed', 'name', 'toskel', 'toexp'):
        return 'right' if canon(m) == canon(Chem.MolFromSmiles(q['smi'])) else 'wrong'
    if q['t'] == 'formula':
        if formula(m) != q['formula']: return 'wrong'
        if series_of(m) != [q['series']]: return 'wrong'
        nd = q.get('need', {})
        if nd.get('nh2') and not m.HasSubstructMatch(NH2[q['series']]): return 'wrong'
        if 'ketone' in nd and sides(m, 'ketone') != nd['ketone']: return 'wrong'
        if 'ester' in nd and sides(m, 'ester') != nd['ester']: return 'wrong'
        return 'right'
    if q['t'] == 'isomer':
        return 'right' if isomer_kind(Chem.MolFromSmiles(q['smi']), m) == q['kind'] else 'wrong'


# ---------------------------------------------------------------- condensed-formula atom counter (check only)
def condensed_counts(s):
    s = s.replace('≡', '').replace('=', '')
    def parse(i):
        out, last = {}, None
        while i < len(s):
            ch = s[i]
            if ch == '(':
                sub, i = parse(i + 1); last = sub; i += 1
                n = re.match(r'\d*', s[i:]).group(); i += len(n)
                for k, v in sub.items(): out[k] = out.get(k, 0) + v * (int(n) if n else 1)
                continue
            if ch == ')': return out, i
            mm = re.match(r'(Cl|Br|[A-Z])(\d*)', s[i:])
            el, n = mm.group(1), mm.group(2); i += len(mm.group())
            out[el] = out.get(el, 0) + (int(n) if n else 1)
        return out, i
    return parse(0)[0]


def smiles_counts(smi):
    c = {}
    for a in Chem.AddHs(Chem.MolFromSmiles(smi)).GetAtoms():
        c[a.GetSymbol()] = c.get(a.GetSymbol(), 0) + 1
    return c


def skeletal_svg(smi):
    m = Chem.MolFromSmiles(smi); rdDepictor.Compute2DCoords(m)
    d = rdMolDraw2D.MolDraw2DSVG(260, 150)
    o = d.drawOptions(); o.clearBackground = False; o.bondLineWidth = 2.4; o.fixedBondLength = 34
    o.padding = 0.12; o.useBWAtomPalette(); o.minFontSize = 15; o.maxFontSize = 18
    d.DrawMolecule(m); d.FinishDrawing()
    svg = d.GetDrawingText()
    svg = re.sub(r'<\?xml[^>]*\?>\s*', '', svg)
    svg = re.sub(r'<!-- .*? -->\s*', '', svg)
    svg = svg.replace("xml:space='preserve'", '')
    svg = re.sub(r"<rect[^>]*style='opacity:1.0;fill:#FFFFFF[^>]*>\s*</rect>", '', svg)
    svg = re.sub(r'(\d+\.\d)\d+', r'\1', svg)
    svg = re.sub(r" class='[^']*'", '', svg)
    svg = svg.replace("style='fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:2.4px;stroke-linecap:butt;stroke-linejoin:miter;stroke-opacity:1'", "fill='none' stroke='#000' stroke-width='2.4'")
    return re.sub(r'\s+', ' ', svg).strip()


# ---------------------------------------------------------------- the questions
# A. skeletal -> condensed:  (name, smiles, condensed)
CONDENSED = [
    ('2-methylpentane', 'CC(C)CCC', 'CH3CH(CH3)CH2CH2CH3'),
    ('2,2-dimethylbutane', 'CC(C)(C)CC', '(CH3)3CCH2CH3'),
    ('pent-2-ene', 'CC=CCC', 'CH3CH=CHCH2CH3'),
    ('2-methylbut-1-ene', 'C=C(C)CC', 'CH2=C(CH3)CH2CH3'),
    ('but-1-yne', 'C#CCC', 'HC≡CCH2CH3'),
    ('4-methylpent-2-yne', 'CC#CC(C)C', 'CH3C≡CCH(CH3)2'),
    ('butan-2-ol', 'CC(O)CC', 'CH3CH(OH)CH2CH3'),
    ('2-methylpropan-2-ol', 'CC(C)(C)O', '(CH3)3COH'),
    ('3-methylbutan-1-ol', 'CC(C)CCO', '(CH3)2CHCH2CH2OH'),
    ('ethoxyethane', 'CCOCC', 'CH3CH2OCH2CH3'),
    ('butanal', 'CCCC=O', 'CH3CH2CH2CHO'),
    ('2-methylpropanal', 'CC(C)C=O', '(CH3)2CHCHO'),
    ('pentan-3-one', 'CCC(=O)CC', 'CH3CH2COCH2CH3'),
    ('3-methylbutan-2-one', 'CC(=O)C(C)C', 'CH3COCH(CH3)2'),
    ('3-methylbutanoic acid', 'CC(C)CC(=O)O', '(CH3)2CHCH2COOH'),
    ('methyl ethanoate', 'CC(=O)OC', 'CH3COOCH3'),
    ('ethyl propanoate', 'CCC(=O)OCC', 'CH3CH2COOCH2CH3'),
    ('propan-1-amine', 'CCCN', 'CH3CH2CH2NH2'),
    ('butanamide', 'CCCC(N)=O', 'CH3CH2CH2CONH2'),
    ('1-chloro-2-methylpropane', 'CC(C)CCl', '(CH3)2CHCH2Cl'),
    ('2-bromobutane', 'CC(Br)CC', 'CH3CHBrCH2CH3'),
    ('propanoyl chloride', 'CCC(=O)Cl', 'CH3CH2COCl'),
    ('butanenitrile', 'CCCC#N', 'CH3CH2CH2CN'),
    # Dec 2026: in the style of Sir Haikal's "Structural Formula of an Organic Compound" worksheets
    ('propan-2-ol', 'CC(C)O', 'CH3CH(OH)CH3'),
    ('N,N-dimethylethanamine', 'CCN(C)C', '(CH3)2NCH2CH3'),
    ('2-chloro-2-methylpentane', 'CCCC(C)(C)Cl', 'CH3CH2CH2CCl(CH3)2'),
    ('propanoic acid', 'CCC(=O)O', 'CH3CH2COOH'),
    ('3-chloro-2-methylpent-2-ene', 'CCC(Cl)=C(C)C', '(CH3)2C=C(Cl)CH2CH3'),
    ('benzaldehyde', 'O=Cc1ccccc1', 'C6H5CHO'),
    ('2-bromo-3,3,6,6-tetramethylheptanoic acid', 'CC(C)(C)CCC(C)(C)C(Br)C(=O)O', 'C(CH3)3CH2CH2C(CH3)2CHBrCOOH'),
    ('2-methylbutan-2-ol', 'CCC(C)(C)O', 'CH3CH2C(OH)(CH3)2'),
    ('N-methylpropan-1-amine', 'CCCNC', 'CH3CH2CH2NHCH3'),
    ('2-aminopropanoic acid', 'CC(N)C(=O)O', 'CH3CH(NH2)COOH'),
    ('3-hydroxybutanal', 'CC(O)CC=O', 'CH3CH(OH)CH2CHO'),
    ('phenylethanone', 'CC(=O)c1ccccc1', 'C6H5COCH3'),
    ('4-chlorobutan-2-one', 'CC(=O)CCCl', 'CH3COCH2CH2Cl'),
]

# A2. condensed -> skeletal (Dec 2026, worksheet style): (name, smiles, condensed formula shown in the question)
TOSKEL = [
    ('2-methylpropane', 'CC(C)C', '(CH3)3CH'),
    ('propan-2-ol', 'CC(C)O', 'CH3CH(OH)CH3'),
    ('N,N-dimethylethanamine', 'CCN(C)C', '(CH3)2NCH2CH3'),
    ('2-chloro-2-methylpentane', 'CCCC(C)(C)Cl', 'CH3CH2CH2CCl(CH3)2'),
    ('propanoic acid', 'CCC(=O)O', 'CH3CH2COOH'),
    ('3-chloro-2-methylpent-2-ene', 'CCC(Cl)=C(C)C', '(CH3)2C=C(Cl)CH2CH3'),
    ('2-bromo-3,3,6,6-tetramethylheptanoic acid', 'CC(C)(C)CCC(C)(C)C(Br)C(=O)O', 'C(CH3)3CH2CH2C(CH3)2CHBrCOOH'),
    ('butanoic acid', 'CCCC(=O)O', 'CH3CH2CH2COOH'),
    ('3-methylbut-1-ene', 'C=CC(C)C', 'CH2=CHCH(CH3)2'),
    ('propanamide', 'CCC(N)=O', 'CH3CH2CONH2'),
    ('2-methylpropanenitrile', 'CC(C)C#N', '(CH3)2CHCN'),
    ('1-methoxypropane', 'CCCOC', 'CH3CH2CH2OCH3'),
    ('but-2-yne', 'CC#CC', 'CH3C≡CCH3'),
    ('2-chlorobut-2-ene', 'CC=C(C)Cl', 'CH3CH=C(Cl)CH3'),
    ('ethanoic anhydride', 'CC(=O)OC(C)=O', '(CH3CO)2O'),
    ('3-hydroxybutanal', 'CC(O)CC=O', 'CH3CH(OH)CH2CHO'),
    ('2-aminopropanoic acid', 'CC(N)C(=O)O', 'CH3CH(NH2)COOH'),
    ('methylbenzene', 'Cc1ccccc1', 'C6H5CH3'),
    ('2-methylpropan-1-ol', 'CC(C)CO', '(CH3)2CHCH2OH'),
    ('benzaldehyde', 'O=Cc1ccccc1', 'C6H5CHO'),
]

# A3. skeletal -> expanded (every bond and every H drawn) (Dec 2026, worksheet style, rings included): (name, smiles)
TOEXP = [
    ('propan-2-ol', 'CC(C)O'),
    ('2-methylpropane', 'CC(C)C'),
    ('cyclopropanol', 'OC1CC1'),
    ('N,N-dimethylethanamine', 'CCN(C)C'),
    ('2-chloro-2-methylpentane', 'CCCC(C)(C)Cl'),
    ('propanoic acid', 'CCC(=O)O'),
    ('3-chloro-2-methylpent-2-ene', 'CCC(Cl)=C(C)C'),
    ('benzaldehyde', 'O=Cc1ccccc1'),
    ('cyclohexanol', 'OC1CCCCC1'),
    ('cyclopentene', 'C1=CCCC1'),
    ('ethyl ethanoate', 'CCOC(C)=O'),
    ('butan-2-one', 'CCC(C)=O'),
    ('2-chloropropane', 'CC(C)Cl'),
    ('ethanamide', 'CC(N)=O'),
    ('3-amino-2-(3-chlorocycloprop-1-en-1-yl)-5-hydroxypentanal', 'O=CC(C1=CC1Cl)C(N)CCO'),
    ('3-bromo-2-(cyclopenta-1,3-dien-1-yl)-2-methyl-6-oxo-5-phenylheptanoic acid', 'CC(=O)C(c1ccccc1)CC(Br)C(C)(C1=CC=CC1)C(=O)O'),
]

# B. functional group + formula -> any structure: (series, formula written like the notes' general formula,
#    example smiles, example condensed, example name). The marking follows what the formula says
#    (e.g. C3H7NH2 = a primary amine, CH3COC3H7 = a CH3 and a C3H7 on the two sides of C=O).
FORMULA = [
    ('aldehyde', 'C4H9COH', 'CCCCC=O', 'CH3CH2CH2CH2CHO', 'pentanal'),
    ('ketone', 'CH3COC2H5', 'CCC(C)=O', 'CH3COCH2CH3', 'butanone'),
    ('carboxylic', 'C2H5COOH', 'CCC(=O)O', 'CH3CH2COOH', 'propanoic acid'),
    ('amine', 'C3H7NH2', 'CCCN', 'CH3CH2CH2NH2', 'propan-1-amine'),
    ('amide', 'CH3CONH2', 'CC(N)=O', 'CH3CONH2', 'ethanamide'),
    ('alcohol', 'C2H5OH', 'CCO', 'CH3CH2OH', 'ethanol'),
    ('alkane', 'C5H12', 'CCCCC', 'CH3CH2CH2CH2CH3', 'pentane'),
    ('alkene', 'C4H8', 'C=CCC', 'CH2=CHCH2CH3', 'but-1-ene'),
    ('alkene', 'C5H10', 'C=CCCC', 'CH2=CHCH2CH2CH3', 'pent-1-ene'),
    ('alkyne', 'C4H6', 'C#CCC', 'HC≡CCH2CH3', 'but-1-yne'),
    ('alkyne', 'C5H8', 'CC#CCC', 'CH3C≡CCH2CH3', 'pent-2-yne'),
    ('haloalkane', 'C3H7Cl', 'CCCCl', 'CH3CH2CH2Cl', '1-chloropropane'),
    ('haloalkane', 'C4H9Br', 'CCCCBr', 'CH3CH2CH2CH2Br', '1-bromobutane'),
    ('alcohol', 'C3H7OH', 'CCCO', 'CH3CH2CH2OH', 'propan-1-ol'),
    ('alcohol', 'C4H9OH', 'CCCCO', 'CH3CH2CH2CH2OH', 'butan-1-ol'),
    ('ether', 'C3H8O', 'COCC', 'CH3OCH2CH3', 'methoxyethane'),
    ('ether', 'C4H10O', 'CCOCC', 'CH3CH2OCH2CH3', 'ethoxyethane'),
    ('aldehyde', 'C3H7COH', 'CCCC=O', 'CH3CH2CH2CHO', 'butanal'),
    ('aldehyde', 'C2H5COH', 'CCC=O', 'CH3CH2CHO', 'propanal'),
    ('ketone', 'CH3COC3H7', 'CCCC(C)=O', 'CH3COCH2CH2CH3', 'pentan-2-one'),
    ('ketone', 'CH3COCH3', 'CC(C)=O', 'CH3COCH3', 'propanone'),
    ('carboxylic', 'C3H7COOH', 'CCCC(=O)O', 'CH3CH2CH2COOH', 'butanoic acid'),
    ('carboxylic', 'CH3COOH', 'CC(=O)O', 'CH3COOH', 'ethanoic acid'),
    ('ester', 'CH3COOCH3', 'CC(=O)OC', 'CH3COOCH3', 'methyl ethanoate'),
    ('ester', 'CH3COOC2H5', 'CC(=O)OCC', 'CH3COOCH2CH3', 'ethyl ethanoate'),
    ('amine', 'C2H5NH2', 'CCN', 'CH3CH2NH2', 'ethanamine'),
    ('amine', 'C4H9NH2', 'CCCCN', 'CH3CH2CH2CH2NH2', 'butan-1-amine'),
    ('amide', 'C2H5CONH2', 'CCC(N)=O', 'CH3CH2CONH2', 'propanamide'),
    ('nitrile', 'C2H5CN', 'CCC#N', 'CH3CH2CN', 'propanenitrile'),
    ('acylchloride', 'CH3COCl', 'CC(=O)Cl', 'CH3COCl', 'ethanoyl chloride'),
]


def need_of(series, gf):
    """what the written formula fixes besides the molecular formula and the series"""
    if series in ('amine', 'amide'): return {'nh2': True}
    if series == 'ketone':
        a, b = re.match(r'^C(\d*)H\d+COC(\d*)H\d+$', gf).groups()
        return {'ketone': sorted([int(a or 1), int(b or 1)])}
    if series == 'ester':
        a, b = re.match(r'^C(\d*)H\d+COOC(\d*)H\d+$', gf).groups()
        return {'ester': [int(a or 1) + 1, int(b or 1)]}
    return {}


NH2 = {'amine': Chem.MolFromSmarts('[CX4,c][NX3H2]'), 'amide': Chem.MolFromSmarts('[CX3](=O)[NX3H2]')}
KET = Chem.MolFromSmarts('[#6][CX3](=O)[#6]')
EST = Chem.MolFromSmarts('[CX3](=O)[OX2][#6]')


def carbons_from(m, start, block):
    seen, todo, n = set(block) | {start}, [start], 0
    while todo:
        a = m.GetAtomWithIdx(todo.pop())
        if a.GetSymbol() == 'C': n += 1
        for nb in a.GetNeighbors():
            if nb.GetIdx() not in seen: seen.add(nb.GetIdx()); todo.append(nb.GetIdx())
    return n


def sides(m, kind):
    if kind == 'ketone':
        t = m.GetSubstructMatch(KET)
        return sorted([carbons_from(m, t[0], [t[1]]), carbons_from(m, t[3], [t[1]])]) if t else None
    t = m.GetSubstructMatch(EST)
    return [carbons_from(m, t[0], [t[2]]), carbons_from(m, t[3], [t[2]])] if t else None


# C. isomers of a given compound: (given name, given smiles, given condensed, kind, example smiles, example condensed, example name)
ISOMER = [
    ('but-1-ene', 'C=CCC', 'CH3CH2CH=CH2', 'chain', 'C=C(C)C', 'CH2=C(CH3)2', '2-methylpropene'),
    ('but-1-ene', 'C=CCC', 'CH3CH2CH=CH2', 'positional', 'CC=CC', 'CH3CH=CHCH3', 'but-2-ene'),
    ('but-1-ene', 'C=CCC', 'CH3CH2CH=CH2', 'functional', 'C1CCC1', 'cyclobutane (a ring of 4 CH2)', 'cyclobutane'),
    ('2,3-dimethylbutane', 'CC(C)C(C)C', 'CH3CH(CH3)CH(CH3)2', 'chain', 'CCCCCC', 'CH3CH2CH2CH2CH2CH3', 'hexane'),
    ('pentan-1-ol', 'CCCCCO', 'CH3CH2CH2CH2CH2OH', 'chain', 'CC(C)CCO', '(CH3)2CHCH2CH2OH', '3-methylbutan-1-ol'),
    ('pentan-1-ol', 'CCCCCO', 'CH3CH2CH2CH2CH2OH', 'positional', 'CCCC(C)O', 'CH3CH(OH)CH2CH2CH3', 'pentan-2-ol'),
    ('pentan-1-ol', 'CCCCCO', 'CH3CH2CH2CH2CH2OH', 'functional', 'CCCOCC', 'CH3CH2OCH2CH2CH3', '1-ethoxypropane'),
    ('pentane', 'CCCCC', 'CH3CH2CH2CH2CH3', 'chain', 'CC(C)CC', 'CH3CH(CH3)CH2CH3', '2-methylbutane'),
    ('pent-1-ene', 'C=CCCC', 'CH2=CHCH2CH2CH3', 'chain', 'C=CC(C)C', 'CH2=CHCH(CH3)2', '3-methylbut-1-ene'),
    ('pent-1-ene', 'C=CCCC', 'CH2=CHCH2CH2CH3', 'positional', 'CC=CCC', 'CH3CH=CHCH2CH3', 'pent-2-ene'),
    ('pent-1-ene', 'C=CCCC', 'CH2=CHCH2CH2CH3', 'functional', 'C1CCCC1', 'cyclopentane (a ring of 5 CH2)', 'cyclopentane'),
    ('butan-1-ol', 'CCCCO', 'CH3CH2CH2CH2OH', 'chain', 'CC(C)CO', '(CH3)2CHCH2OH', '2-methylpropan-1-ol'),
    ('butan-1-ol', 'CCCCO', 'CH3CH2CH2CH2OH', 'positional', 'CCC(C)O', 'CH3CH(OH)CH2CH3', 'butan-2-ol'),
    ('butan-1-ol', 'CCCCO', 'CH3CH2CH2CH2OH', 'functional', 'CCOCC', 'CH3CH2OCH2CH3', 'ethoxyethane'),
    ('propanal', 'CCC=O', 'CH3CH2CHO', 'functional', 'CC(C)=O', 'CH3COCH3', 'propanone'),
    ('butanal', 'CCCC=O', 'CH3CH2CH2CHO', 'chain', 'CC(C)C=O', '(CH3)2CHCHO', '2-methylpropanal'),
    ('butanal', 'CCCC=O', 'CH3CH2CH2CHO', 'functional', 'CCC(C)=O', 'CH3COCH2CH3', 'butanone'),
    ('pentan-2-one', 'CCCC(C)=O', 'CH3COCH2CH2CH3', 'chain', 'CC(=O)C(C)C', 'CH3COCH(CH3)2', '3-methylbutan-2-one'),
    ('pentan-2-one', 'CCCC(C)=O', 'CH3COCH2CH2CH3', 'positional', 'CCC(=O)CC', 'CH3CH2COCH2CH3', 'pentan-3-one'),
    ('pentan-2-one', 'CCCC(C)=O', 'CH3COCH2CH2CH3', 'functional', 'CCCCC=O', 'CH3CH2CH2CH2CHO', 'pentanal'),
    ('propanoic acid', 'CCC(=O)O', 'CH3CH2COOH', 'functional', 'CC(=O)OC', 'CH3COOCH3', 'methyl ethanoate'),
    ('butanoic acid', 'CCCC(=O)O', 'CH3CH2CH2COOH', 'chain', 'CC(C)C(=O)O', '(CH3)2CHCOOH', '2-methylpropanoic acid'),
    ('butanoic acid', 'CCCC(=O)O', 'CH3CH2CH2COOH', 'functional', 'CCC(=O)OC', 'CH3CH2COOCH3', 'methyl propanoate'),
    ('1-chlorobutane', 'CCCCCl', 'CH3CH2CH2CH2Cl', 'chain', 'CC(C)CCl', '(CH3)2CHCH2Cl', '1-chloro-2-methylpropane'),
    ('1-chlorobutane', 'CCCCCl', 'CH3CH2CH2CH2Cl', 'positional', 'CCC(C)Cl', 'CH3CHClCH2CH3', '2-chlorobutane'),
    ('propan-1-amine', 'CCCN', 'CH3CH2CH2NH2', 'positional', 'CC(C)N', 'CH3CH(NH2)CH3', 'propan-2-amine'),
    ('but-1-yne', 'C#CCC', 'HC≡CCH2CH3', 'positional', 'CC#CC', 'CH3C≡CCH3', 'but-2-yne'),
    ('but-1-yne', 'C#CCC', 'HC≡CCH2CH3', 'functional', 'C=CC=C', 'CH2=CHCH=CH2', 'buta-1,3-diene'),
    ('pent-1-yne', 'C#CCCC', 'HC≡CCH2CH2CH3', 'chain', 'C#CC(C)C', 'HC≡CCH(CH3)2', '3-methylbut-1-yne'),
    ('pent-1-yne', 'C#CCCC', 'HC≡CCH2CH2CH3', 'positional', 'CC#CCC', 'CH3C≡CCH2CH3', 'pent-2-yne'),
    ('hexane', 'CCCCCC', 'CH3CH2CH2CH2CH2CH3', 'chain', 'CCC(C)CC', 'CH3CH2CH(CH3)CH2CH3', '3-methylpentane'),
]

# D. IUPAC name -> structure: (name, smiles, condensed)
NAME = [
    ('2-methylbutane', 'CC(C)CC', 'CH3CH(CH3)CH2CH3'),
    ('2,2-dimethylpropane', 'CC(C)(C)C', 'C(CH3)4'),
    ('3-ethylpentane', 'CCC(CC)CC', 'CH3CH2CH(CH2CH3)CH2CH3'),
    ('pent-2-ene', 'CC=CCC', 'CH3CH=CHCH2CH3'),
    ('2-methylbut-2-ene', 'CC=C(C)C', 'CH3CH=C(CH3)2'),
    ('3-methylbut-1-ene', 'C=CC(C)C', 'CH2=CHCH(CH3)2'),
    ('but-2-yne', 'CC#CC', 'CH3C≡CCH3'),
    ('propan-2-ol', 'CC(C)O', 'CH3CH(OH)CH3'),
    ('2-methylbutan-2-ol', 'CCC(C)(C)O', 'CH3CH2C(CH3)2OH'),
    ('pentan-3-ol', 'CCC(O)CC', 'CH3CH2CH(OH)CH2CH3'),
    ('methoxyethane', 'CCOC', 'CH3OCH2CH3'),
    ('propanal', 'CCC=O', 'CH3CH2CHO'),
    ('2-methylpropanal', 'CC(C)C=O', '(CH3)2CHCHO'),
    ('butanone', 'CCC(C)=O', 'CH3COCH2CH3'),
    ('pentan-2-one', 'CCCC(C)=O', 'CH3COCH2CH2CH3'),
    ('ethanoic acid', 'CC(=O)O', 'CH3COOH'),
    ('2-methylpropanoic acid', 'CC(C)C(=O)O', '(CH3)2CHCOOH'),
    ('methyl propanoate', 'CCC(=O)OC', 'CH3CH2COOCH3'),
    ('ethyl ethanoate', 'CCOC(C)=O', 'CH3COOCH2CH3'),
    ('ethanamine', 'CCN', 'CH3CH2NH2'),
    ('butan-2-amine', 'CCC(C)N', 'CH3CH(NH2)CH2CH3'),
    ('propanamide', 'CCC(N)=O', 'CH3CH2CONH2'),
    ('2-chloropropane', 'CC(C)Cl', 'CH3CHClCH3'),
    ('1-bromo-2-methylpropane', 'CC(C)CBr', '(CH3)2CHCH2Br'),
    ('2-iodobutane', 'CCC(C)I', 'CH3CHICH2CH3'),
    ('ethanoyl chloride', 'CC(=O)Cl', 'CH3COCl'),
    ('propanenitrile', 'CCC#N', 'CH3CH2CN'),
    ('methylbenzene', 'Cc1ccccc1', 'C6H5CH3'),
    ('cyclohexene', 'C1=CCCCC1', 'a 6-carbon ring with one C=C'),
    ('cyclopentanol', 'OC1CCCC1', 'a 5-carbon ring with one –OH'),
    ('benzoic acid', 'OC(=O)c1ccccc1', 'C6H5COOH'),
]

# known wrong answers – each must be marked wrong (sanity check of the rules)
WRONG = {
    ('formula', 'aldehyde', 'C4H9COH'): ['CCCC(C)=O', 'CCCCCO', 'C=CCCCO', 'OC1CCCC1'],
    ('formula', 'carboxylic', 'C2H5COOH'): ['CC(=O)OC', 'CCC(=O)O.C'],
    ('formula', 'amine', 'C3H7NH2'): ['CCC(N)=O', 'CNCC', 'CN(C)C'],
    ('formula', 'amide', 'CH3CONH2'): ['CNC=O'],
    ('formula', 'ketone', 'CH3COC3H7'): ['CCC(=O)CC'],
    ('formula', 'ketone', 'C2H5COC2H5'): ['CCCC(C)=O', 'CC(=O)C(C)C'],
    ('formula', 'ester', 'CH3COOC2H5'): ['CCC(=O)OC', 'CCCOC=O'],
    ('formula', 'ester', 'C2H5COOCH3'): ['CC(=O)OCC'],
}
RIGHT = {   # other right answers the marking must accept
    ('formula', 'amine', 'C3H7NH2'): ['CC(C)N'],
    ('formula', 'ketone', 'CH3COC3H7'): ['CC(=O)C(C)C'],
    ('formula', 'aldehyde', 'C4H9COH'): ['CC(C)CC=O', 'CCC(C)C=O', 'CC(C)(C)C=O'],
    ('formula', 'alcohol', 'C4H9OH'): ['CC(C)(C)O', 'CCC(C)O'],
}


def counts_ok(cond, smi):
    if cond.startswith('a ') or 'ring' in cond or 'C6H5' in cond: return True
    return condensed_counts(cond) == smiles_counts(smi)


def build():
    qs = []
    for name, smi, cond in CONDENSED:
        assert counts_ok(cond, smi), ('condensed count', name, cond)
        q = {'t': 'condensed', 'smi': smi, 'name': name, 'ans': cond, 'svg': skeletal_svg(smi),
             'formula': formula(Chem.MolFromSmiles(smi))}
        assert mark(q, smi) == 'right'
        qs.append(q)
    for ser, gf, smi, cond, nm in FORMULA:
        assert counts_ok(cond, smi), ('formula count', nm)
        f = formula(Chem.MolFromSmiles(smi))
        assert condensed_counts(gf) == smiles_counts(smi), ('written formula does not add up', gf, nm)
        q = {'t': 'formula', 'series': ser, 'gf': gf, 'formula': f, 'need': need_of(ser, gf), 'ex': smi, 'ans': cond, 'exName': nm}
        assert mark(q, smi) == 'right', (nm, series_of(Chem.MolFromSmiles(smi)))
        for bad in WRONG.get(('formula', ser, gf), []):
            assert mark(q, bad) != 'right', ('should be wrong', gf, bad)
        for good in RIGHT.get(('formula', ser, gf), []):
            assert mark(q, good) == 'right', ('should be right', gf, good)
        qs.append(q)
    for gname, gsmi, gcond, kind, smi, cond, nm in ISOMER:
        assert counts_ok(gcond, gsmi) and counts_ok(cond, smi), ('isomer count', gname, nm)
        q = {'t': 'isomer', 'smi': gsmi, 'name': gname, 'given': gcond, 'kind': kind, 'ex': smi, 'ans': cond, 'exName': nm,
             'formula': formula(Chem.MolFromSmiles(gsmi))}
        assert mark(q, smi) == 'right', (gname, kind, nm, isomer_kind(Chem.MolFromSmiles(gsmi), Chem.MolFromSmiles(smi)))
        assert mark(q, gsmi) == 'wrong'
        qs.append(q)
    for name, smi, cond in TOSKEL:
        assert counts_ok(cond, smi), ('toskel count', name, cond)
        q = {'t': 'toskel', 'smi': smi, 'name': name, 'given': cond, 'ans': cond, 'formula': formula(Chem.MolFromSmiles(smi))}
        assert mark(q, smi) == 'right'
        qs.append(q)
    for name, smi in TOEXP:
        q = {'t': 'toexp', 'smi': smi, 'name': name, 'ans': '', 'svg': skeletal_svg(smi), 'formula': formula(Chem.MolFromSmiles(smi))}
        assert mark(q, smi) == 'right'
        qs.append(q)
    for name, smi, cond in NAME:
        assert counts_ok(cond, smi), ('name count', name)
        q = {'t': 'name', 'smi': smi, 'name': name, 'ans': cond, 'formula': formula(Chem.MolFromSmiles(smi))}
        assert mark(q, smi) == 'right'
        qs.append(q)
    for i, q in enumerate(qs):
        q['id'] = 'd%03d' % i
        if q['t'] != 'condensed':   # answers shown in all 3 forms: skeletal, condensed (q['ans']), expanded
            a = q['ex'] if 'ex' in q else q['smi']
            q['askel'] = skeletal_svg(a); q['aexp'] = expanded_svg(a)
    out = {'series': [[k, l, s] for k, l, s in SERIES], 'labels': LABEL, 'qs': qs}
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, '..', 'js', 'drawq.js'), 'w') as fh:
        fh.write('/* Draw It! question bank – built and checked by tools/draw_build.py (RDKit). Do not edit by hand. */\n')
        fh.write('window.DRAWQ = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    # cases for the JS marking test: [question index, smiles, expected]
    cases = []
    extra = ['CNCC', 'CCC(=O)CC', 'CC(=O)C(C)C', 'CCCOC=O', 'CC(C)N', 'CCCC(C)=O', 'CCCCCO', 'C=CCCCO', 'OC1CCCC1', 'CC(=O)OC', 'CCC(N)=O', 'CNC(C)C', 'CN(C)C', 'CC(C)=CC', 'C1CCC1', 'CC1CC1',
             'CCOC', 'OC(C)(C)C', 'CCC(C)(C)O', 'C=O', 'O=CC', 'CNC=O', 'Clc1ccccc1', 'Oc1ccccc1', 'CC#N']
    for i, q in enumerate(qs):
        for smi in [q.get('ex', q.get('smi'))] + extra[i % 7::7]:
            cases.append([i, smi, mark(q, smi)])
    with open('/tmp/draw_cases.json', 'w') as fh: json.dump(cases, fh)
    by = {}
    for q in qs: by[q['t']] = by.get(q['t'], 0) + 1
    print('questions', len(qs), by, 'cases', len(cases))


if __name__ == '__main__':
    build()

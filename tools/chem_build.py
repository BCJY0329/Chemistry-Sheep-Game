"""Builds js/chem.js: boss molecules + question compounds, all checked with RDKit."""
import json, sys
from rdkit import Chem
from rdkit.Chem import rdDepictor, rdMolDescriptors
rdDepictor.SetPreferCoordGen(True)

SMARTS = {
 'alkene': '[C;!a]=[C;!a]', 'alkyne': 'C#C',
 'alcohol': '[OX2H][#6;!$(C=O)]', 'carboxylic': '[CX3](=O)[OX2H1]',
 'ester': '[#6,#1;!$([#6]=O)]~[CX3](=O)[OX2H0][#6]', 'haloalkane': '[#6;!$(C=O)][F,Cl,Br,I]',
 'aldehyde': '[CX3;H1,H2;!$(C[O,N,Cl,Br,F;!$(*=*)])]=O', 'ketone': '[#6][CX3](=O)[#6]',
 'ether': '[OD2;!$(O[#6]=O)]([#6])[#6]', 'acylchloride': '[CX3](=O)Cl',
 'amide': '[CX3](=O)[NX3]', 'amine': '[NX3;!$(N[#6]=O);!$(N#*)]', 'nitrile': 'C#N'}
PAT = {k: Chem.MolFromSmarts(v) for k, v in SMARTS.items()}
ORDER = ['alkene','alkyne','alcohol','carboxylic','ester','haloalkane','aldehyde','ketone','ether','acylchloride','amide','amine','nitrile']

CIRCLE = {'alkene': [0,1], 'alkyne': [0,1], 'alcohol': [0], 'carboxylic': [0,1,2], 'ester': [1,2,3], 'haloalkane': [1],
          'aldehyde': [0,1], 'ketone': [1,2], 'ether': [0], 'acylchloride': [0,1,2], 'amide': [0,1,2], 'amine': [0], 'nitrile': [0,1]}
def marks(m):
    mh = Chem.AddHs(m); n = m.GetNumAtoms(); out = {}
    for k in ORDER:
        seen = []
        for match in mh.GetSubstructMatches(PAT[k]):
            atoms = sorted(set(match[i] for i in CIRCLE[k] if match[i] < n))
            if atoms and atoms not in seen: seen.append(atoms)
        if seen: out[k] = seen
    return out

def groups(m):
    mh = Chem.AddHs(m)
    g = [k for k in ORDER if mh.HasSubstructMatch(PAT[k])]
    # formate esters: H-C(=O)-O-C
    if 'ester' not in g and m.HasSubstructMatch(Chem.MolFromSmarts('[CX3H1](=O)[OX2][#6]')): g.append('ester')
    return g

def coords(m, explicitH=False):
    m = Chem.Mol(m)
    if explicitH: m = Chem.AddHs(m)
    rdDepictor.Compute2DCoords(m)
    c = m.GetConformer()
    pts = [c.GetAtomPosition(i) for i in range(m.GetNumAtoms())]
    bl = sum(((pts[b.GetBeginAtomIdx()].x-pts[b.GetEndAtomIdx()].x)**2+(pts[b.GetBeginAtomIdx()].y-pts[b.GetEndAtomIdx()].y)**2)**.5 for b in m.GetBonds())/max(1,m.GetNumBonds())
    minx = min(p.x for p in pts); maxy = max(p.y for p in pts)
    atoms = []
    for a, p in zip(m.GetAtoms(), pts):
        atoms.append([round((p.x-minx)/bl, 2), round((maxy-p.y)/bl, 2), a.GetSymbol(), a.GetTotalNumHs() if not explicitH else 0])
    bonds = []
    ri = m.GetRingInfo()
    for b in m.GetBonds():
        o = {Chem.BondType.SINGLE:1, Chem.BondType.DOUBLE:2, Chem.BondType.TRIPLE:3}.get(b.GetBondType(), 1)
        # ring centre side for ring double bonds
        side = None
        if o == 2 and b.IsInRing():
            for ring in ri.BondRings():
                if b.GetIdx() in ring:
                    ats = set()
                    for bi in ring: bb = m.GetBondWithIdx(bi); ats.update([bb.GetBeginAtomIdx(), bb.GetEndAtomIdx()])
                    cx = sum(atoms[i][0] for i in ats)/len(ats); cy = sum(atoms[i][1] for i in ats)/len(ats)
                    side = [round(cx,2), round(cy,2)]; break
        bonds.append([b.GetBeginAtomIdx(), b.GetEndAtomIdx(), o] + ([side] if side else []))
    return {'a': atoms, 'b': bonds}

def check(smi, formula=None, want=None, label=''):
    m = Chem.MolFromSmiles(smi)
    assert m is not None, (label, smi)
    f = rdMolDescriptors.CalcMolFormula(m)
    if formula: assert f == formula, (label, f, formula)
    g = groups(m)
    if want is not None: assert sorted(g) == sorted(want), (label, g, want)
    return m, f, g

# ---------------- Boss molecules (real compounds) ----------------
BOSS = [
 # name, smiles, formula, groups, tier
 ('Vitamin C (ascorbic acid)', 'OC[C@H](O)[C@H]1OC(=O)C(O)=C1O', 'C6H8O6', ['alcohol','ester','alkene'], 'medium'),
 ('Serine (an amino acid)', 'OC[C@H](N)C(=O)O', 'C3H7NO3', ['alcohol','amine','carboxylic'], 'medium'),
 ('Asparagine (an amino acid)', 'NC(=O)C[C@H](N)C(=O)O', 'C4H8N2O3', ['amide','amine','carboxylic'], 'medium'),
 ('Vigabatrin (epilepsy medicine)', 'C=CC(N)CCC(=O)O', 'C6H11NO2', ['alkene','amine','carboxylic'], 'medium'),
 ('Testosterone (a hormone)', 'C[C@]12CC[C@H]3[C@@H](CCC4=CC(=O)CC[C@]34C)[C@@H]1CC[C@@H]2O', 'C19H28O2', ['ketone','alkene','alcohol'], 'medium'),
 ('Prednisolone (anti-inflammatory)', 'C[C@]12C[C@H](O)[C@H]3[C@@H](CCC4=CC(=O)C=C[C@]34C)[C@@H]1CC[C@]2(O)C(=O)CO', 'C21H28O5', ['ketone','alkene','alcohol'], 'medium'),
 ('Methyl jasmonate (jasmine scent)', 'CC/C=C\\C[C@@H]1[C@H](CCC1=O)CC(=O)OC', 'C13H20O3', ['ketone','alkene','ester'], 'medium'),
 ('Pantothenic acid (vitamin B5)', 'CC(C)(CO)[C@@H](O)C(=O)NCCC(=O)O', 'C9H17NO5', ['alcohol','amide','carboxylic'], 'medium'),
 ('Methyl 2-cyanoacrylate (superglue)', 'C=C(C#N)C(=O)OC', 'C5H5NO2', ['alkene','nitrile','ester'], 'medium'),
 ('Kainic acid (from seaweed)', 'CC(=C)[C@H]1CN[C@@H]([C@H]1CC(=O)O)C(=O)O', 'C10H15NO4', ['alkene','amine','carboxylic'], 'medium'),
 ('Oseltamivir (Tamiflu, flu medicine)', 'CCOC(=O)C1=C[C@@H](OC(CC)CC)[C@H](NC(C)=O)[C@@H](N)C1', 'C16H28N2O4', ['ester','alkene','ether','amide','amine'], 'hard'),
 ('Clavulanic acid (antibiotic helper)', 'OC/C=C1/O[C@@H]2CC(=O)N2[C@H]1C(=O)O', 'C8H9NO5', ['alcohol','alkene','ether','amide','carboxylic'], 'hard'),
 ('Triamcinolone acetonide (steroid cream)', 'CC1(C)O[C@@H]2C[C@H]3[C@@H]4CCC5=CC(=O)C=C[C@]5(C)[C@@]4(F)[C@@H](O)C[C@]3(C)[C@@]2(O1)C(=O)CO', 'C24H31FO6', ['ketone','alkene','haloalkane','alcohol','ether'], 'hard'),
 ('Betamethasone valerate (steroid cream)', 'CCCCC(=O)O[C@]1([C@@H](C)C[C@H]2[C@@H]3CCC4=CC(=O)C=C[C@]4(C)[C@@]3(F)[C@@H](O)C[C@@]21C)C(=O)CO', 'C27H37FO6', ['ketone','alkene','haloalkane','alcohol','ester'], 'hard'),
 ('Clobetasol propionate (steroid cream)', 'CCC(=O)O[C@]1([C@@H](C)C[C@H]2[C@@H]3CCC4=CC(=O)C=C[C@]4(C)[C@@]3(F)[C@@H](O)C[C@@]21C)C(=O)CCl', 'C25H32ClFO5', ['ketone','alkene','haloalkane','alcohol','ester'], 'hard'),
 ('Beclomethasone dipropionate (asthma inhaler)', 'CCC(=O)OCC(=O)[C@@]1(OC(=O)CC)[C@@H](C)C[C@H]2[C@@H]3CCC4=CC(=O)C=C[C@]4(C)[C@@]3(Cl)[C@@H](O)C[C@@]21C', 'C28H37ClO7', ['ketone','alkene','haloalkane','alcohol','ester'], 'hard'),
 ('Fluocinolone acetonide (steroid cream)', 'CC1(C)O[C@@H]2C[C@H]3[C@@H]4C[C@H](F)C5=CC(=O)C=C[C@]5(C)[C@@]4(F)[C@@H](O)C[C@]3(C)[C@@]2(O1)C(=O)CO', 'C24H30F2O6', ['ketone','alkene','haloalkane','alcohol','ether'], 'hard'),
]
boss_out = []
for name, smi, f, want, tier in BOSS:
    m, _, g = check(smi, f, want, name)
    boss_out.append({'name': name, 'formula': f, 'groups': [x for x in ORDER if x in g], 'tier': tier, 'mol': coords(m), 'marks': marks(m)})

# ---------------- Question compounds (IUPAC names as used in SK025) ----------------
# name, smiles, condensed (notation as data.js: _ for subscript), series, alcohol class
COMP = [
 ('butane','CCCC','CH_3CH_2CH_2CH_3','alkane'), ('2-methylpropane','CC(C)C','CH_3CH(CH_3)CH_3','alkane'),
 ('2-methylbutane','CCC(C)C','CH_3CH(CH_3)CH_2CH_3','alkane'), ('2,2-dimethylpropane','CC(C)(C)C','C(CH_3)_4','alkane'),
 ('3-methylpentane','CCC(C)CC','CH_3CH_2CH(CH_3)CH_2CH_3','alkane'), ('2,3-dimethylbutane','CC(C)C(C)C','CH_3CH(CH_3)CH(CH_3)CH_3','alkane'),
 ('but-1-ene','C=CCC','CH_2=CHCH_2CH_3','alkene'), ('but-2-ene','CC=CC','CH_3CH=CHCH_3','alkene'),
 ('2-methylpropene','C=C(C)C','CH_2=C(CH_3)_2','alkene'), ('pent-2-ene','CCC=CC','CH_3CH=CHCH_2CH_3','alkene'),
 ('2-methylbut-2-ene','CC=C(C)C','(CH_3)_2C=CHCH_3','alkene'),
 ('but-1-yne','C#CCC','HC≡CCH_2CH_3','alkyne'), ('but-2-yne','CC#CC','CH_3C≡CCH_3','alkyne'),
 ('3-methylbut-1-yne','C#CC(C)C','HC≡CCH(CH_3)_2','alkyne'), ('pent-2-yne','CC#CCC','CH_3C≡CCH_2CH_3','alkyne'),
 ('propan-1-ol','CCCO','CH_3CH_2CH_2OH','alcohol','primary'), ('propan-2-ol','CC(C)O','CH_3CH(OH)CH_3','alcohol','secondary'),
 ('butan-1-ol','CCCCO','CH_3CH_2CH_2CH_2OH','alcohol','primary'), ('butan-2-ol','CCC(C)O','CH_3CH(OH)CH_2CH_3','alcohol','secondary'),
 ('2-methylpropan-1-ol','CC(C)CO','(CH_3)_2CHCH_2OH','alcohol','primary'), ('2-methylpropan-2-ol','CC(C)(C)O','(CH_3)_3COH','alcohol','tertiary'),
 ('pentan-3-ol','CCC(O)CC','CH_3CH_2CH(OH)CH_2CH_3','alcohol','secondary'), ('2-methylbutan-2-ol','CCC(C)(C)O','CH_3CH_2C(OH)(CH_3)_2','alcohol','tertiary'),
 ('1-chloropropane','CCCCl','CH_3CH_2CH_2Cl','haloalkane'), ('2-chloropropane','CC(C)Cl','CH_3CHClCH_3','haloalkane'),
 ('1-bromobutane','CCCCBr','CH_3CH_2CH_2CH_2Br','haloalkane'), ('2-bromo-2-methylpropane','CC(C)(C)Br','(CH_3)_3CBr','haloalkane'),
 ('1,2-dichloroethane','ClCCCl','ClCH_2CH_2Cl','haloalkane'), ('2-chlorobutane','CCC(C)Cl','CH_3CHClCH_2CH_3','haloalkane'),
 ('propanal','CCC=O','CH_3CH_2CHO','aldehyde'), ('butanal','CCCC=O','CH_3CH_2CH_2CHO','aldehyde'),
 ('2-methylpropanal','CC(C)C=O','(CH_3)_2CHCHO','aldehyde'), ('pentanal','CCCCC=O','CH_3(CH_2)_3CHO','aldehyde'),
 ('butanone','CCC(C)=O','CH_3COCH_2CH_3','ketone'), ('pentan-2-one','CCCC(C)=O','CH_3COCH_2CH_2CH_3','ketone'),
 ('pentan-3-one','CCC(=O)CC','CH_3CH_2COCH_2CH_3','ketone'), ('3-methylbutan-2-one','CC(C)C(C)=O','CH_3COCH(CH_3)_2','ketone'),
 ('propanoic acid','CCC(=O)O','CH_3CH_2COOH','carboxylic'), ('butanoic acid','CCCC(=O)O','CH_3CH_2CH_2COOH','carboxylic'),
 ('2-methylpropanoic acid','CC(C)C(=O)O','(CH_3)_2CHCOOH','carboxylic'), ('methanoic acid','OC=O','HCOOH','carboxylic'),
 ('methyl ethanoate','COC(C)=O','CH_3COOCH_3','ester'), ('ethyl ethanoate','CCOC(C)=O','CH_3COOCH_2CH_3','ester'),
 ('methyl propanoate','CCC(=O)OC','CH_3CH_2COOCH_3','ester'), ('propyl methanoate','CCCOC=O','HCOOCH_2CH_2CH_3','ester'),
 ('ethyl propanoate','CCOC(=O)CC','CH_3CH_2COOCH_2CH_3','ester'),
 ('methoxyethane','CCOC','CH_3OCH_2CH_3','ether'), ('ethoxyethane','CCOCC','CH_3CH_2OCH_2CH_3','ether'),
 ('methoxypropane','CCCOC','CH_3OCH_2CH_2CH_3','ether'), ('2-methoxypropane','COC(C)C','CH_3OCH(CH_3)_2','ether'),
 ('propanoyl chloride','CCC(=O)Cl','CH_3CH_2COCl','acylchloride'), ('butanoyl chloride','CCCC(=O)Cl','CH_3CH_2CH_2COCl','acylchloride'),
 ('ethanoyl chloride','CC(=O)Cl','CH_3COCl','acylchloride'),
 ('propanamide','CCC(N)=O','CH_3CH_2CONH_2','amide'), ('butanamide','CCCC(N)=O','CH_3CH_2CH_2CONH_2','amide'),
 ('N-methylethanamide','CNC(C)=O','CH_3CONHCH_3','amide'),
 ('propylamine','CCCN','CH_3CH_2CH_2NH_2','amine'), ('dimethylamine','CNC','(CH_3)_2NH','amine'), ('trimethylamine','CN(C)C','(CH_3)_3N','amine'),
 ('ethylmethylamine','CCNC','CH_3CH_2NHCH_3','amine'),
 ('butanenitrile','CCCC#N','CH_3CH_2CH_2CN','nitrile'), ('2-methylpropanenitrile','CC(C)C#N','(CH_3)_2CHCN','nitrile'),
 ('pentanenitrile','CCCCC#N','CH_3(CH_2)_3CN','nitrile'),
]
SERIES_GROUP = {'alkane': [], 'alkene':['alkene'],'alkyne':['alkyne'],'alcohol':['alcohol'],'haloalkane':['haloalkane'],'aldehyde':['aldehyde'],
 'ketone':['ketone'],'carboxylic':['carboxylic'],'ester':['ester'],'ether':['ether'],'acylchloride':['acylchloride'],'amide':['amide'],'amine':['amine'],'nitrile':['nitrile']}
comp_out = []
for row in COMP:
    name, smi, cond, series = row[:4]
    m, f, g = check(smi, None, SERIES_GROUP[series], name)
    # condensed text must have the same molecular formula
    ct = cond.replace('_', '')
    d = {'name': name, 'cond': cond, 'series': series, 'formula': f, 'mol': coords(m)}
    if len(row) > 4: d['cls'] = row[4]
    if m.GetNumAtoms() <= 5: d['exp'] = coords(m, True)
    # amine class
    if series == 'amine':
        n = [a for a in m.GetAtoms() if a.GetSymbol() == 'N'][0]
        d['cls'] = {1:'primary',2:'secondary',3:'tertiary'}[n.GetDegree()]
        d['nC'] = n.GetDegree()
    if series == 'alcohol':
        o = [a for a in m.GetAtoms() if a.GetSymbol() == 'O'][0]
        c = o.GetNeighbors()[0]
        d['nC'] = sum(1 for x in c.GetNeighbors() if x.GetSymbol() == 'C')
        assert d['cls'] == {1:'primary',2:'secondary',3:'tertiary'}[d['nC']], d['name']
    comp_out.append(d)

# verify condensed formula atom counts with a tiny parser
import re
def count(cond):
    s = cond.replace('≡','').replace('=','')
    def parse(s, i=0):
        tot = {}
        while i < len(s):
            ch = s[i]
            if ch == '(':
                sub, i = parse(s, i+1); mult = 1
                mm = re.match(r'_(\d+)', s[i:])
                if mm: mult = int(mm.group(1)); i += len(mm.group(0))
                for k,v in sub.items(): tot[k] = tot.get(k,0)+v*mult
                continue
            if ch == ')': return tot, i+1
            mm = re.match(r'(Cl|Br|[A-Z])(_\d+|\d*)', s[i:])
            el = mm.group(1); n = mm.group(2).replace('_','')
            tot[el] = tot.get(el,0)+(int(n) if n else 1); i += len(mm.group(0))
        return tot, i
    return parse(s)[0]
for d in comp_out:
    c = count(d['cond'])
    m = Chem.AddHs(Chem.MolFromSmiles([r for r in COMP if r[0]==d['name']][0][1]))
    real = {}
    for a in m.GetAtoms(): real[a.GetSymbol()] = real.get(a.GetSymbol(),0)+1
    assert c == real, (d['name'], d['cond'], c, real)

open(sys.argv[1], 'w').write('/* Generated by tools/chem_build.py – every structure, formula and functional group checked with RDKit. */\n'
  '(function (root) {\n  root.CHEM_EXTRA = ' + json.dumps({'boss': boss_out, 'compounds': comp_out}, ensure_ascii=False, separators=(',',':')) + ';\n})(typeof window !== "undefined" ? window : globalThis);\n')
print('boss', len(boss_out), 'compounds', len(comp_out))
for b in boss_out: print(' ', b['tier'], b['name'], b['formula'], b['groups'])

# ---------------- Orgo-Snap!: household items (real compounds) ----------------
SNAP_ORDER = ['alkane','hydroxyl','phenol','carboxylic','ester','ether','aldehyde','ketone','alkene','alkyne','arene','amine','amide','haloalkane','nitrile','acylchloride']
# Dec 2026: phenol is its own class (user's notes). –OH on a benzene ring = phenol (ring + OH circled together);
# –OH on any other carbon = hydroxyl; a benzene ring counts as arene only if no –OH sits on it.
SNAP_PAT = dict(PAT); SNAP_PAT['hydroxyl'] = Chem.MolFromSmarts('[OX2H][#6;!a;!$(C=O)]'); SNAP_PAT['arene'] = Chem.MolFromSmarts('c1ccccc1')
SNAP_PAT['phenol'] = Chem.MolFromSmarts('[OX2H]c1ccccc1')
SNAP_PAT['alkene'] = Chem.MolFromSmarts('[C;!a]=[C;!a]')
SNAP_PAT['ether'] = Chem.MolFromSmarts('[OD2;!$(O[#6]=O)]([#6])[#6]')
SNAP_CIRCLE = dict(CIRCLE); SNAP_CIRCLE['hydroxyl'] = [0]; SNAP_CIRCLE['arene'] = [0,1,2,3,4,5]; SNAP_CIRCLE['phenol'] = [0,1,2,3,4,5,6]
OH_ON = Chem.MolFromSmarts('[OX2H]')
def snap_matches(mh, k):
    ms = mh.GetSubstructMatches(SNAP_PAT[k]) if k in SNAP_PAT else ()
    if k == 'arene':   # a ring carrying an –OH belongs to the phenol group, not to arene
        oh_c = set(x[1] for x in mh.GetSubstructMatches(Chem.MolFromSmarts('[OX2H]c')))
        ms = [x for x in ms if not oh_c.intersection(x)]
    return ms
def is_alkane(m):   # only C and H, only single bonds (open chain or ring): no functional group
    return all(a.GetAtomicNum() == 6 for a in m.GetAtoms()) and all(b.GetBondType() == Chem.BondType.SINGLE for b in m.GetBonds())
def snap_groups(m):
    if is_alkane(m): return ['alkane']
    mh = Chem.AddHs(m); return [k for k in SNAP_ORDER if k != 'alkane' and len(snap_matches(mh, k))]
def snap_marks(m):
    mh = Chem.AddHs(m); n = m.GetNumAtoms(); out = {}
    if is_alkane(m): return out
    for k in SNAP_ORDER:
        if k == 'alkane': continue
        seen = []
        for match in snap_matches(mh, k):
            atoms = sorted(set(match[i] for i in SNAP_CIRCLE[k] if match[i] < n))
            if atoms and atoms not in seen: seen.append(atoms)
        if seen: out[k] = seen
    return out
# item, where to find it, compound, smiles, formula, groups, {group: what it does in the product}
SNAP = [
 ('Toothpaste', 'bathroom', 'Menthol', 'CC(C)C1CCC(C)CC1O', 'C10H20O', ['hydroxyl'],
  {'hydroxyl': 'The –OH lets menthol hydrogen-bond and mix into the paste, and menthol switches on the cold-sensing receptors in your mouth, which is why toothpaste feels minty and cool.'}),
 ('Shampoo', 'bathroom', 'Panthenol (pro-vitamin B5)', 'CC(C)(CO)C(O)C(=O)NCCCO', 'C9H19NO4', ['hydroxyl', 'amide'],
  {'hydroxyl': 'Its three –OH groups attract and hold water, which is why panthenol is added to shampoo to keep hair moist and soft.',
   'amide': 'The amide group joins the two halves of the molecule. Your body turns panthenol into vitamin B5 (pantothenic acid), and the amide stays in place.'}),
 ('Bar soap or shower gel', 'bathroom', 'Glycerol (glycerin)', 'OCC(O)CO', 'C3H8O3', ['hydroxyl'],
  {'hydroxyl': 'Its three –OH groups hold on to water, so glycerol keeps skin moist. Glycerol is also made when soap is produced from fats and oils.'}),
 ('Hand sanitiser', 'bag or table', 'Ethanol', 'CCO', 'C2H6O', ['hydroxyl'],
  {'hydroxyl': 'The –OH lets ethanol mix with water; the mixture breaks open the outer layer of germs, and it evaporates quickly from your hands.'}),
 ('Vinegar', 'kitchen', 'Ethanoic acid (acetic acid)', 'CC(=O)O', 'C2H4O2', ['carboxylic'],
  {'carboxylic': 'The –COOH group gives away H⁺ ions in water. That makes vinegar sour and acidic enough to dissolve limescale and slow down bacteria.'}),
 ('Banana', 'kitchen or fruit basket', 'Isopentyl acetate (3-methylbutyl ethanoate)', 'CC(C)CCOC(C)=O', 'C7H14O2', ['ester'],
  {'ester': 'Small esters are volatile and smell fruity. This ester is the main smell of bananas and of banana-flavoured sweets.'}),
 ('Orange or lemon', 'kitchen or fruit basket', 'Limonene (in the peel)', 'CC1=CCC(CC1)C(=C)C', 'C10H16', ['alkene'],
  {'alkene': 'Its two C=C bonds make limonene a greasy, citrus-smelling liquid. That is why lemon-scented cleaners use it to help dissolve grease.'}),
 ('Lime (limau nipis)', 'kitchen', 'Citric acid', 'OC(=O)CC(O)(CC(=O)O)C(=O)O', 'C6H8O7', ['hydroxyl', 'carboxylic'],
  {'carboxylic': 'Three –COOH groups make limes very sour, and citric acid is added to drinks for the same tang.', 'hydroxyl': 'The –OH helps it dissolve and helps it hold onto metal ions, so it also works in cleaners.'}),
 ('Apple', 'kitchen or fruit basket', 'Malic acid', 'OC(=O)CC(O)C(=O)O', 'C4H6O5', ['hydroxyl', 'carboxylic'],
  {'carboxylic': 'Its two –COOH groups give apples, especially green ones, their sour taste.', 'hydroxyl': 'The –OH helps malic acid dissolve completely in apple juice.'}),
 ('Sugar', 'kitchen', 'Sucrose', 'OC[C@H]1O[C@@](CO)(O[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)[C@@H](O)[C@@H]1O', 'C12H22O11', ['hydroxyl', 'ether'],
  {'hydroxyl': 'Eight –OH groups hydrogen-bond with water, which is why sugar dissolves so easily in your drink.', 'ether': 'C–O–C bridges close each ring and join the glucose part to the fructose part.'}),
 ('MSG (Ajinomoto) or seasoning', 'kitchen', 'Glutamic acid (MSG is its sodium salt)', 'NC(CCC(=O)O)C(=O)O', 'C5H9NO4', ['amine', 'carboxylic'],
  {'amine': 'The –NH₂ group is part of the glutamate shape that the umami (savoury) taste receptors on your tongue detect.',
   'carboxylic': 'In MSG one –COOH has swapped its H for sodium (–COO⁻ Na⁺), which makes it dissolve easily. The structure here shows the acid form.'}),
 ('Panadol (paracetamol)', 'medicine box', 'Paracetamol', 'CC(=O)Nc1ccc(O)cc1', 'C8H9NO2', ['phenol', 'amide'],
  {'phenol': 'The –OH sits straight on the benzene ring, so this part is a phenol. It helps paracetamol dissolve and be processed by the body, and the flat ring gives the molecule its rigid shape.',
   'amide': 'The amide group is very stable, so the tablet keeps well on the shelf.'}),
 ('Vitamin C tablet', 'medicine box', 'Ascorbic acid', 'OC[C@H](O)[C@H]1OC(=O)C(O)=C1O', 'C6H8O6', ['hydroxyl', 'ester', 'alkene'],
  {'hydroxyl': 'The –OH groups on the C=C easily give away H, which is how vitamin C works as an antioxidant.', 'alkene': 'The C=C carries two of the –OH groups and makes them acidic.',
   'ester': 'The ring is a cyclic ester that holds the molecule in shape. Even though it is called ascorbic acid, it has no –COOH.'}),
 ('Minyak kayu putih or eucalyptus oil', 'medicine box', 'Eucalyptol (cineole)', 'CC12CCC(CC1)C(C)(C)O2', 'C10H18O', ['ether'],
  {'ether': 'The O bridge (C–O–C) locks eucalyptol into a compact cage shape. It is the main part of eucalyptus and kayu putih oil and gives their strong, cooling smell.'}),
 ('Insect repellent', 'store room or drawer', 'DEET', 'CCN(CC)C(=O)c1cccc(C)c1', 'C12H17NO', ['amide', 'arene'],
  {'amide': 'The amide group is very stable, so DEET does not break down on your skin and keeps confusing mosquitoes\' sense of smell for hours.', 'arene': 'The benzene ring makes DEET oily, so it stays on skin instead of washing off quickly.'}),
 ('Perfume', 'bedroom', 'Geraniol (rose scent)', 'CC(C)=CCC/C(C)=C/CO', 'C10H18O', ['hydroxyl', 'alkene'],
  {'hydroxyl': 'The –OH hydrogen-bonds, so geraniol evaporates slowly and the rose smell lingers on skin.', 'alkene': 'The C=C bonds and branched chain give it its flowery, rose-like smell.'}),
 # ---- everyday things college students carry or own ----
 ('Spearmint chewing gum', 'bag or desk', '(R)-Carvone (spearmint oil)', 'CC1=CC[C@@H](CC1=O)C(C)=C', 'C10H14O', ['ketone', 'alkene'],
  {'ketone': 'Carvone is the main compound in spearmint oil. Its ketone C=O is part of the shape your smell receptors pick up as fresh spearmint.',
   'alkene': 'Its two C=C bonds belong to a small, oily molecule that evaporates easily, so the minty smell reaches your nose as you chew.'}),
 ('Medicated lip balm (e.g. Carmex, Mentholatum)', 'bag or pocket', 'Camphor', 'CC1(C)C2CCC1(C)C(=O)C2', 'C10H16O', ['ketone'],
  {'ketone': 'Camphor is a small, cage-shaped ketone. It evaporates easily and gives medicated lip balm its strong smell and cool, tingly feel.'}),
 ('Permanent marker (e.g. Sharpie)', 'pencil case', 'Diacetone alcohol (one of the ink solvents)', 'CC(=O)CC(C)(C)O', 'C6H12O2', ['hydroxyl', 'ketone'],
  {'ketone': 'The polar C=O helps dissolve the dyes and resins of the ink, so it flows onto almost any surface.',
   'hydroxyl': 'The –OH lets it mix with the alcohol solvents in the marker; together they evaporate and leave the ink stuck behind.'}),
 ('Super glue', 'desk drawer', 'Ethyl cyanoacrylate', 'C=C(C#N)C(=O)OCC', 'C6H7NO2', ['alkene', 'nitrile', 'ester'],
  {'alkene': 'The C=C is the reactive part: traces of water on a surface start the C=C bonds joining up into long chains, so the glue sets in seconds.',
   'nitrile': 'The –C≡N pulls electrons away from the C=C, which makes it react very quickly.',
   'ester': 'The ester group also pulls electrons from the C=C, and it ends up along the hard plastic chain that holds the two surfaces together.'}),
 ('Sunscreen', 'bag or bathroom', 'Avobenzone (UVA filter)', 'COc1ccc(cc1)C(=O)CC(=O)c1ccc(cc1)C(C)(C)C', 'C20H22O3', ['ketone', 'ether', 'arene'],
  {'ketone': 'The two C=O groups, together with the two rings, absorb UVA light, so that energy does not reach your skin.',
   'arene': 'The benzene rings spread electrons across the whole molecule, which is what lets it absorb UV light.',
   'ether': 'The –OCH₃ group on one ring fine-tunes which UV wavelengths are absorbed.'}),
 ('Chilli sauce or chilli', 'kitchen, fridge or canteen', 'Capsaicin', 'COc1cc(CNC(=O)CCCC/C=C/C(C)C)ccc1O', 'C18H27NO3', ['phenol', 'ether', 'alkene', 'amide'],
  {'phenol': 'The –OH sits straight on the benzene ring (a phenol). This ring "head" fits the heat receptor (TRPV1) on your tongue, which is why chilli feels hot.',
   'ether': 'The –OCH₃ next to the –OH is part of the shape that the heat receptor recognises.',
   'amide': 'The amide group links the ring "head" to the long tail.',
   'alkene': 'The C=C sits in the long oily tail. Because of the oily tail, capsaicin dissolves in fat, not water – so milk cools the burn better than water.'}),
 ('Mouthwash (e.g. Listerine)', 'bathroom', 'Thymol', 'Cc1ccc(C(C)C)c(O)c1', 'C10H14O', ['phenol'],
  {'phenol': 'Thymol is a phenol: an –OH straight on a benzene ring. The –OH and the oily ring with its small carbon groups let thymol slip into and damage the fatty outer membrane of germs in your mouth.'}),
 ('Acne face wash or cream (salicylic acid)', 'bathroom', 'Salicylic acid', 'OC(=O)c1ccccc1O', 'C7H6O3', ['phenol', 'carboxylic'],
  {'carboxylic': 'The –COOH makes it a mild acid that loosens dead skin cells and helps unclog pores.',
   'phenol': 'The –OH sits straight on the benzene ring (a phenol), right next to the –COOH. This is what makes salicylic acid a "BHA" that can get into oily pores; the same ring is the core of aspirin.'}),
 ('Ibuprofen (e.g. Nurofen)', 'bag or medicine box', 'Ibuprofen', 'CC(C)Cc1ccc(cc1)C(C)C(=O)O', 'C13H18O2', ['carboxylic', 'arene'],
  {'carboxylic': 'The –COOH group anchors ibuprofen inside the COX enzyme that makes pain and swelling signals, blocking it.',
   'arene': 'The benzene ring and the branched carbon chain give the molecule the right shape to fit into that enzyme.'}),
 ('Plastic drink bottle (PET)', 'bag or desk', 'BHET – the building block of PET plastic', 'OCCOC(=O)c1ccc(cc1)C(=O)OCCO', 'C12H14O6', ['hydroxyl', 'ester', 'arene'],
  {'ester': 'PET is a very long chain of these units joined by ester links (–COO–). Your bottle is made of millions of them.',
   'arene': 'The flat benzene rings make PET stiff and strong enough to hold a fizzy drink.',
   'hydroxyl': 'The –OH ends are where the next unit joins on, making another ester link as the chain grows.'}),
 ('Rubber band', 'desk or pencil case', 'Isoprene – the building block of natural rubber', 'C=CC(C)=C', 'C5H8', ['alkene'],
  {'alkene': 'Natural rubber is a long chain made from isoprene. Each unit in the chain keeps one C=C, which keeps the chain bendy – that is why a rubber band stretches and snaps back.'}),
 ('Fruity sweets or gummies', 'bag or snack drawer', 'Ethyl butanoate (fruity flavouring)', 'CCCC(=O)OCC', 'C6H12O2', ['ester'],
  {'ester': 'Small esters evaporate easily and smell fruity. Ethyl butanoate is used to give sweets and drinks a pineapple-like fruity flavour.'}),
 ('Hair conditioner or hand lotion', 'bathroom', 'Cetyl alcohol', 'CCCCCCCCCCCCCCCCO', 'C16H34O', ['hydroxyl'],
  {'hydroxyl': 'The –OH end likes water while the long carbon tail likes oil, so cetyl alcohol helps keep the cream smooth and leaves hair and skin feeling soft.'}),
 ('Deodorant (stick or roll-on)', 'bathroom or bag', 'Propane-1,2-diol (propylene glycol)', 'CC(O)CO', 'C3H8O2', ['hydroxyl'],
  {'hydroxyl': 'Its two –OH groups hold onto water, so the deodorant stays soft and glides on smoothly.'}),
 ('Alcohol wipes or screen cleaner', 'bag or desk', 'Propan-2-ol (isopropyl alcohol)', 'CC(C)O', 'C3H8O', ['hydroxyl'],
  {'hydroxyl': 'The –OH lets it mix with water; the mixture kills germs and dissolves skin oil and fingerprints, then evaporates quickly.'}),
 ('Milk or milk tea (teh tarik)', 'fridge or canteen', 'Lactose (milk sugar)', 'C([C@@H]1[C@@H]([C@@H]([C@H]([C@@H](O1)O[C@@H]2[C@H](O[C@H]([C@@H]([C@H]2O)O)O)CO)O)O)O)O', 'C12H22O11', ['hydroxyl', 'ether'],
  {'hydroxyl': 'Its many –OH groups hydrogen-bond with water, so lactose dissolves in milk. Lactose is less sweet than table sugar.',
   'ether': 'C–O–C links close each ring and join the two sugar units (galactose and glucose) together. Your body needs the enzyme lactase to break this link.'}),
 ('Rice or bread', 'canteen or kitchen', 'Glucose – the building block of starch', 'OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O', 'C6H12O6', ['hydroxyl', 'ether'],
  {'ether': 'Starch in rice and bread is a long chain of glucose units joined by C–O–C links. The O inside each ring is also an ether link that holds glucose in its ring shape.',
   'hydroxyl': 'The –OH groups are where the next glucose unit joins on. The enzyme in your saliva breaks starch back into sugars – chew plain rice for a while and it starts to taste sweet.'}),
 ('Polystyrene food box (tapau box)', 'canteen or hostel room', 'Styrene – the building block of polystyrene', 'C=Cc1ccccc1', 'C8H8', ['alkene', 'arene'],
  {'alkene': 'Polystyrene is a long chain made from styrene: each C=C opens up and joins onto the next unit as the chain grows.',
   'arene': 'The bulky benzene rings stick out along the chain and make polystyrene stiff. The foam box is this plastic puffed up with gas.'}),
 ('Nylon backpack or jacket', 'bag or wardrobe', 'Caprolactam – the building block of nylon-6', 'O=C1CCCCCN1', 'C6H11NO', ['amide'],
  {'amide': 'The ring opens and the units join into long nylon-6 chains through amide links (–CO–NH–). The amide links hydrogen-bond between neighbouring chains, which makes nylon strong and hard to tear.'}),
 ('Correction fluid (e.g. Tipp-Ex)', 'pencil case', 'Methylcyclohexane (the solvent)', 'CC1CCCCC1', 'C7H14', ['alkane'],
  {'alkane': 'No functional group – only C–C and C–H single bonds, so it is an alkane (a cycloalkane). Being non-polar, it dissolves the white pigment mix, then evaporates quickly so the fluid dries.'}),
]
snap_out = []
for item, where, comp, smi, f, want, facts in SNAP:
    m = Chem.MolFromSmiles(smi); assert m is not None, item
    assert rdMolDescriptors.CalcMolFormula(m) == f, (item, rdMolDescriptors.CalcMolFormula(m), f)
    g = snap_groups(m); assert sorted(g) == sorted(want), (item, g, want)
    assert sorted(facts) == sorted(want), (item, 'facts')
    k = Chem.Mol(m); Chem.Kekulize(k, clearAromaticFlags=True)
    snap_out.append({'item': item, 'where': where, 'compound': comp, 'formula': f, 'groups': [x for x in SNAP_ORDER if x in g],
                     'facts': facts, 'mol': coords(k), 'marks': snap_marks(m),
                     })
src = open(sys.argv[1]).read()
src = src.replace("'compounds':", "'snap':").replace(json.dumps({'boss': boss_out, 'compounds': comp_out}, ensure_ascii=False, separators=(',',':'))[:0], '')
open(sys.argv[1], 'w').write('/* Generated by tools/chem_build.py – every structure, formula and functional group checked with RDKit. */\n'
  '(function (root) {\n  root.CHEM_EXTRA = ' + json.dumps({'boss': boss_out, 'compounds': comp_out, 'snap': snap_out}, ensure_ascii=False, separators=(',',':')) + ';\n})(typeof window !== "undefined" ? window : globalThis);\n')
print('snap items', len(snap_out))

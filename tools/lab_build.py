"""Builds js/labdata.js – the data for the lab experiments (Dec 2026) – and checks every compound with RDKit:
   * its class of compound (same SMARTS patterns as Draw It!),
   * that the condensed formula shown has exactly the atoms of its SMILES.
   Run:  python3 tools/lab_build.py js/labdata.js"""
import json, re, sys, os
from rdkit import Chem, RDLogger
RDLogger.DisableLog('rdApp.*')
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'draw_build.py')).read().split('# ---------------------------------------------------------------- the questions')[0]
ns = {'__file__': os.path.join(HERE, 'draw_build.py')}; exec(src, ns)
condensed_counts, smiles_counts = ns['condensed_counts'], ns['smiles_counts']
PAT = {
    'carboxylic': '[CX3](=O)[OX2H1]', 'ester': '[CX3](=O)[OX2][#6;!$([#6]=O)]', 'acylchloride': '[CX3](=O)Cl', 'amide': '[CX3](=O)[NX3]',
    'nitrile': '[CX2]#N', 'aldehyde': '[$([CX3H1](=O)[#6]),$([CX3H2]=O)]', 'ketone': '[#6][CX3](=O)[#6]', 'alcohol': '[CX4][OX2H]', 'phenol': 'c[OX2H]',
    'amine': '[NX3;!$(N[#6]=[#7,#8,#16])][#6]', 'ether': '[#6;!$([#6]=O)][OX2][#6;!$([#6]=O)]', 'haloalkane': '[CX4][Cl,Br,I,F]', 'alkene': '[CX3]=[CX3]', 'alkyne': 'C#C',
    'arene': 'a', 'anhydride': '[CX3](=O)[OX2][CX3](=O)'}
PAT = {k: Chem.MolFromSmarts(v) for k, v in PAT.items()}
def classes(smi):
    m = Chem.MolFromSmiles(smi); assert m, smi
    g = sorted(k for k, p in PAT.items() if m.HasSubstructMatch(p))
    if 'anhydride' in g: g = [x for x in g if x not in ('ester',)]
    if 'phenol' in g: g = [x for x in g if x != 'arene']
    if len(g) > 1 and 'arene' in g: g = [x for x in g if x != 'arene']
    return g or ['alkane']
def carbons(smi): return sum(1 for a in Chem.MolFromSmiles(smi).GetAtoms() if a.GetSymbol() == 'C')
def check(name, cond, smi, cls):
    got = classes(smi)
    assert got == [cls], (name, got, cls)
    assert condensed_counts(cond.replace('_', '')) == smiles_counts(smi), (name, cond)

# ---------- 1. functional group tests (beaker set) ----------
REAGENTS = [
    ['br2', 'Bromine water', 'orange'],
    ['tollens', "Tollens' reagent (warm)", 'clear'],
    ['dnph', "2,4-DNPH (Brady's reagent)", 'orange'],
    ['nahco3', 'Sodium hydrogencarbonate solution', 'clear'],
    ['fecl3', 'Neutral iron(III) chloride solution', 'yellow'],
    ['na', 'A small piece of sodium', 'metal']]
NONE = ['none', 'No visible change.']
OBS = {   # result shown in the tube + what the student SEES (never the class – that is in EXPLAIN, shown after answering)
    'alkane':     {},
    'alkene':     {'br2': ['decolour', 'The orange colour disappears quickly.']},
    'alcohol':    {'na': ['fizz', 'Fizzes – hydrogen gas is given off.']},
    'aldehyde':   {'br2': ['decolour', 'The orange colour fades slowly.'],
                   'tollens': ['mirror', 'A silver mirror forms on the inside of the tube.'],
                   'dnph': ['orangeppt', 'An orange precipitate forms.']},
    'ketone':     {'dnph': ['orangeppt', 'An orange precipitate forms.']},
    'carboxylic': {'nahco3': ['fizz', 'Fizzes – the gas turns limewater milky (carbon dioxide).'],
                   'na': ['fizz', 'Fizzes – hydrogen gas is given off.']},
    'phenol':     {'br2': ['whiteppt', 'The orange colour disappears and a white precipitate forms.'],
                   'fecl3': ['violet', 'A violet colour appears.'],
                   'na': ['fizz', 'Fizzes – hydrogen gas is given off.']}}
DEFAULT = {'br2': ['orange', 'Stays orange – no change.'], 'tollens': ['clear', 'No silver mirror.'], 'dnph': ['clear', 'No precipitate.'],
           'nahco3': ['clear', 'No fizzing.'], 'fecl3': ['yellow', 'Stays yellow-orange – no violet colour.'], 'na': ['clear', 'No fizzing.']}
EXPLAIN = {   # why the results point to each class (shown after answering, right or wrong)
    'alkane': 'No reagent reacted. Alkanes have only C–C and C–H single bonds, so they do not react in these tests (bromine only reacts with alkanes in UV light).',
    'alkene': 'Bromine water was decolourised quickly, but nothing else reacted. Bromine adds across the C=C double bond (an addition reaction), so it is an alkene.',
    'alcohol': 'Only sodium reacted: the –OH group fizzes with sodium, giving hydrogen. No fizzing with NaHCO\u2083, so it is not a carboxylic acid; no violet colour with FeCl\u2083, so it is not a phenol.',
    'aldehyde': 'The orange precipitate with 2,4-DNPH shows a C=O group (aldehyde or ketone). The silver mirror with Tollens\u2019 reagent shows it is easily oxidised, so it is an aldehyde. (Aldehydes also slowly decolourise bromine water.)',
    'ketone': 'The orange precipitate with 2,4-DNPH shows a C=O group (aldehyde or ketone). There is no silver mirror with Tollens\u2019 reagent, so it is not easily oxidised – a ketone.',
    'carboxylic': 'Fizzing with NaHCO\u2083 (carbon dioxide) shows an acid strong enough to react with a carbonate: a carboxylic acid (–COOH). It also fizzes with sodium. The C=O in –COOH does not react with 2,4-DNPH.',
    'phenol': 'A violet colour with neutral FeCl\u2083 and a white precipitate with bromine water show a phenol. It fizzes with sodium (–OH) but not with NaHCO\u2083, because phenol is a weaker acid than a carboxylic acid.'}
UNKNOWNS = [
    ['hexane', 'CH_3CH_2CH_2CH_2CH_2CH_3', 'CCCCCC', 'alkane'], ['heptane', 'CH_3CH_2CH_2CH_2CH_2CH_2CH_3', 'CCCCCCC', 'alkane'],
    ['hex-1-ene', 'CH_2=CHCH_2CH_2CH_2CH_3', 'C=CCCCC', 'alkene'], ['pent-1-ene', 'CH_2=CHCH_2CH_2CH_3', 'C=CCCC', 'alkene'],
    ['ethanol', 'CH_3CH_2OH', 'CCO', 'alcohol'], ['propan-1-ol', 'CH_3CH_2CH_2OH', 'CCCO', 'alcohol'], ['propan-2-ol', 'CH_3CH(OH)CH_3', 'CC(O)C', 'alcohol'],
    ['ethanal', 'CH_3CHO', 'CC=O', 'aldehyde'], ['propanal', 'CH_3CH_2CHO', 'CCC=O', 'aldehyde'],
    ['propanone', 'CH_3COCH_3', 'CC(C)=O', 'ketone'], ['butanone', 'CH_3COCH_2CH_3', 'CCC(C)=O', 'ketone'],
    ['ethanoic acid', 'CH_3COOH', 'CC(=O)O', 'carboxylic'], ['propanoic acid', 'CH_3CH_2COOH', 'CCC(=O)O', 'carboxylic'],
    ['phenol', 'C_6H_5OH', 'Oc1ccccc1', 'phenol']]
for u in UNKNOWNS: check(*u)
TESTS = {'reagents': REAGENTS, 'unknowns': [], 'classes': sorted(OBS), 'explain': EXPLAIN}
for name, cond, smi, cls in UNKNOWNS:
    TESTS['unknowns'].append({'name': name, 'f': cond, 'cls': cls, 'obs': {r[0]: OBS[cls].get(r[0], DEFAULT[r[0]]) for r in REAGENTS}})
# every class must be told apart by the 6 tests
sig = {}
for u in TESTS['unknowns']:
    k = tuple(u['obs'][r[0]][0] for r in REAGENTS); sig.setdefault(k, set()).add(u['cls'])
assert all(len(v) == 1 for v in sig.values()), sig

# ---------- 2. distillation: smell / use (distillation kit) ----------
DISTIL = [
    ['ethanol', 'CH_3CH_2OH', 'CCO', 'alcohol', 78, 'Used in hand sanitiser. Made by fermenting sugar.'],
    ['propanone', 'CH_3COCH_3', 'CC(C)=O', 'ketone', 56, 'The main liquid in nail polish remover.'],
    ['ethanoic acid', 'CH_3COOH', 'CC(=O)O', 'carboxylic', 118, 'Gives vinegar its sharp, sour smell.'],
    ['butanoic acid', 'CH_3CH_2CH_2COOH', 'CCCC(=O)O', 'carboxylic', 164, 'Smells of rancid (spoilt) butter.'],
    ['ethyl ethanoate', 'CH_3COOCH_2CH_3', 'CCOC(C)=O', 'ester', 77, 'Sweet, fruity smell. Used as a solvent in glues.'],
    ['3-methylbutyl ethanoate', 'CH_3COOCH_2CH_2CH(CH_3)_2', 'CC(C)CCOC(C)=O', 'ester', 142, 'Smells of bananas. Used in banana flavouring.'],
    ['ethyl butanoate', 'CH_3CH_2CH_2COOCH_2CH_3', 'CCCC(=O)OCC', 'ester', 121, 'Smells of pineapple.'],
    ['benzaldehyde', 'C_6H_5CHO', 'O=Cc1ccccc1', 'aldehyde', 179, 'Smells of almonds.'],
    ['propylamine', 'CH_3CH_2CH_2NH_2', 'CCCN', 'amine', 48, 'A strong fishy smell.'],
    ['methylbenzene', 'C_6H_5CH_3', 'Cc1ccccc1', 'arene', 111, 'A solvent in paints and paint thinners.'],
    ['octane', 'CH_3(CH_2)_6CH_3', 'CCCCCCCC', 'alkane', 126, 'A main part of petrol.'],
    ['ethoxyethane', 'CH_3CH_2OCH_2CH_3', 'CCOCC', 'ether', 35, 'A very volatile liquid, once used as an anaesthetic.'],
    ['phenol', 'C_6H_5OH', 'Oc1ccccc1', 'phenol', 182, 'An antiseptic smell. Used in the first antiseptics (carbolic acid).']]
for d in DISTIL: check(*d[:4])
DCLASSES = sorted(set(d[3] for d in DISTIL))
NOT_WITH = {'aldehyde': ['arene'], 'phenol': ['arene', 'alcohol']}   # options that would also be partly true / confusing
WHY = {
    'ethanol': 'Ethanol is the alcohol in drinks and hand sanitisers. It has an –OH group on a saturated carbon.',
    'propanone': 'Propanone (acetone) is a ketone, C=O between two carbons. It is a good solvent, so it dissolves nail polish.',
    'ethanoic acid': 'Vinegar is a solution of ethanoic acid, a carboxylic acid (–COOH). Carboxylic acids often have sharp, sour smells.',
    'butanoic acid': 'Butanoic acid is a carboxylic acid (–COOH). It forms when butter goes off, giving the rancid smell.',
    'ethyl ethanoate': 'Ethyl ethanoate is an ester (–COO–). Esters often have sweet, fruity smells and are good solvents.',
    '3-methylbutyl ethanoate': 'This ester (–COO–) gives bananas their smell. Esters often have fruity smells, so they are used as flavourings.',
    'ethyl butanoate': 'Ethyl butanoate is an ester (–COO–) with a pineapple smell. Esters often have fruity smells.',
    'benzaldehyde': 'Benzaldehyde is an aldehyde: a –CHO group on a benzene ring. It gives almonds their smell.',
    'propylamine': 'Propylamine is an amine (–NH\u2082). Amines often smell fishy – rotting fish gives off amines.',
    'methylbenzene': 'Methylbenzene is an arene: a benzene ring with a CH\u2083 group. It is used as a solvent in paints.',
    'octane': 'Octane is an alkane (only C–C and C–H single bonds). Petrol is mostly alkanes, burned as fuels.',
    'ethoxyethane': 'Ethoxyethane is an ether (C–O–C). Ethers have low boiling points, so they evaporate easily; it was an early anaesthetic.',
    'phenol': 'Phenol is an –OH joined straight to a benzene ring. Called carbolic acid, it was one of the first antiseptics.'}
DIST = [{'name': d[0], 'f': d[1], 'cls': d[3], 'bp': d[4], 'clue': d[5], 'why': WHY[d[0]], 'avoid': NOT_WITH.get(d[3], [])} for d in DISTIL]

# ---------- 3. build a molecule (model kit) ----------
# block: [id, label, left bond, right bond, smiles, carbons, kind]  kind: h = hydrocarbon, m = middle group, e = end group
BLOCKS = [
    ['s_ch3', 'CH_3', 0, 1, 'C', 1, 'h'], ['s_ch2', 'CH_2', 0, 2, 'C', 1, 'h'], ['s_ch', 'HC', 0, 3, 'C', 1, 'h'], ['s_ph', 'C_6H_5', 0, 1, 'c1ccccc1', 6, 'h'],
    ['m_ch2', 'CH_2', 1, 1, 'C', 1, 'h'], ['m_ch_d', 'CH', 1, 2, 'C', 1, 'h'], ['m_d_ch', 'CH', 2, 1, 'C', 1, 'h'], ['m_c_t', 'C', 1, 3, 'C', 1, 'h'], ['m_t_c', 'C', 3, 1, 'C', 1, 'h'],
    ['m_co', 'CO', 1, 1, 'C(=O)', 1, 'm'], ['m_o', 'O', 1, 1, 'O', 0, 'm'], ['m_coo', 'COO', 1, 1, 'C(=O)O', 1, 'm'],
    ['e_ch3', 'CH_3', 1, 0, 'C', 1, 'h'], ['e_ch2', 'CH_2', 2, 0, 'C', 1, 'h'], ['e_ch', 'CH', 3, 0, 'C', 1, 'h'],
    ['e_oh', 'OH', 1, 0, 'O', 0, 'e'], ['e_cho', 'CHO', 1, 0, 'C=O', 1, 'e'], ['e_cooh', 'COOH', 1, 0, 'C(=O)O', 1, 'e'], ['e_nh2', 'NH_2', 1, 0, 'N', 0, 'e'],
    ['e_cl', 'Cl', 1, 0, 'Cl', 0, 'e'], ['e_br', 'Br', 1, 0, 'Br', 0, 'e'], ['e_cn', 'CN', 1, 0, 'C#N', 1, 'e'], ['e_cocl', 'COCl', 1, 0, 'C(=O)Cl', 1, 'e'], ['e_conh2', 'CONH_2', 1, 0, 'C(=O)N', 1, 'e']]
BY = {b[0]: b for b in BLOCKS}
def chain_ok(seq):
    if not seq or BY[seq[0]][2] != 0 or BY[seq[-1]][3] != 0: return False
    for a, b in zip(seq, seq[1:]):
        if BY[a][3] == 0 or BY[a][3] != BY[b][2]: return False
    for i, x in enumerate(seq):   # O, CO and COO need carbon (hydrocarbon) blocks on both sides; end groups need a hydrocarbon before them
        if BY[x][6] == 'm' and not (BY[seq[i - 1]][6] == 'h' and BY[seq[i + 1]][6] == 'h'): return False
        if BY[x][6] == 'e' and BY[seq[i - 1]][6] != 'h': return False
    return True
def smiles_of(seq):
    out = ''
    for i, x in enumerate(seq):
        if i: out += {1: '', 2: '=', 3: '#'}[BY[x][2]]
        out += BY[x][4]
    return out
ONLY_AFTER = {'e_oh': ['s_ch3', 'm_ch2', 's_ph'], 'e_nh2': ['s_ch3', 'm_ch2', 's_ph'], 'e_cl': ['s_ch3', 'm_ch2'], 'e_br': ['s_ch3', 'm_ch2']}   # –OH, –NH2 and halogens on an sp3 carbon (or –OH / –NH2 on the ring)
_chain_ok = chain_ok
def chain_ok(seq):
    if not _chain_ok(seq): return False
    return all(not (x in ONLY_AFTER and seq[i - 1] not in ONLY_AFTER[x]) for i, x in enumerate(seq))
def enumerate_chains(maxlen):
    out = []
    def go(seq):
        if seq and BY[seq[-1]][3] == 0:
            if chain_ok(seq): out.append(list(seq))
            return
        if len(seq) >= maxlen: return
        for b in BLOCKS:
            if not seq and b[2] != 0: continue
            if seq and b[2] != BY[seq[-1]][3]: continue
            go(seq + [b[0]])
    go([]); return out
chains = enumerate_chains(6)
expected, targets = [], set()
for seq in chains:
    smi = smiles_of(seq); g = classes(smi); cls = g[0] if len(g) == 1 else 'multi'; n = carbons(smi)
    expected.append([seq, cls, n])
    if cls != 'multi' and (n <= 6 or cls == 'arene'): targets.add((cls, n))
targets = sorted(targets)
BUILD = {'blocks': [{'id': b[0], 'label': b[1], 'l': b[2], 'r': b[3], 'c': b[5], 'kind': b[6]} for b in BLOCKS], 'onlyAfter': ONLY_AFTER, 'targets': [list(t) for t in targets]}


# ---------- shared: drawings ----------
sys.path.insert(0, HERE)
from expanded import expanded_svg
_cb = open(os.path.join(HERE, 'chem_build.py')).read(); _cb = _cb[:_cb.index('def check(')]
_ns = {}; exec(_cb, _ns); coords = _ns['coords']
def pic(smi):   # skeletal (drawn in the browser by MolView) + expanded (worksheet style SVG)
    return {'mol': coords(Chem.MolFromSmiles(smi)), 'exp': expanded_svg(smi)}

# ---------- 4. naming station (chalkboard): structure -> IUPAC name ----------
NAMES = [   # smiles, IUPAC name, condensed formula, 3 wrong names
    ['CC(O)C', 'propan-2-ol', 'CH_3CH(OH)CH_3', ['propan-1-ol', 'propanal', 'propanone']],
    ['CCCO', 'propan-1-ol', 'CH_3CH_2CH_2OH', ['propan-2-ol', 'propanal', 'propanoic acid']],
    ['CC(O)CC', 'butan-2-ol', 'CH_3CH(OH)CH_2CH_3', ['butan-1-ol', 'butanone', '2-methylpropan-1-ol']],
    ['CC(C)(C)O', '2-methylpropan-2-ol', '(CH_3)_3COH', ['butan-2-ol', '2-methylpropan-1-ol', 'butan-1-ol']],
    ['CC=CC', 'but-2-ene', 'CH_3CH=CHCH_3', ['but-1-ene', 'butane', 'but-2-yne']],
    ['C=CCC', 'but-1-ene', 'CH_2=CHCH_2CH_3', ['but-2-ene', 'butane', 'prop-1-ene']],
    ['CC#CC', 'but-2-yne', 'CH_3C≡CCH_3', ['but-1-yne', 'but-2-ene', 'butane']],
    ['CC(C)C', '2-methylpropane', 'CH_3CH(CH_3)CH_3', ['butane', '2-methylbutane', 'propane']],
    ['CCC(C)C', '2-methylbutane', 'CH_3CH(CH_3)CH_2CH_3', ['pentane', '3-methylbutane', '2-methylpentane']],
    ['CC(C)(C)C', '2,2-dimethylpropane', 'C(CH_3)_4', ['pentane', '2-methylbutane', '2,2-dimethylbutane']],
    ['CC=O', 'ethanal', 'CH_3CHO', ['methanal', 'propanal', 'ethanol']],
    ['CCC=O', 'propanal', 'CH_3CH_2CHO', ['propanone', 'propan-1-ol', 'propanoic acid']],
    ['CCCC=O', 'butanal', 'CH_3CH_2CH_2CHO', ['butanone', 'butan-1-ol', 'butanoic acid']],
    ['CCC(C)=O', 'butanone', 'CH_3COCH_2CH_3', ['butanal', 'butan-2-ol', 'propanone']],
    ['CCC(=O)CC', 'pentan-3-one', 'CH_3CH_2COCH_2CH_3', ['pentan-2-one', 'pentanal', 'butanone']],
    ['CCCC(C)=O', 'pentan-2-one', 'CH_3COCH_2CH_2CH_3', ['pentan-3-one', 'pentanal', 'pentan-2-ol']],
    ['CCC(=O)O', 'propanoic acid', 'CH_3CH_2COOH', ['propanal', 'ethanoic acid', 'propan-1-ol']],
    ['CC(C)C(=O)O', '2-methylpropanoic acid', 'CH_3CH(CH_3)COOH', ['butanoic acid', '2-methylbutanoic acid', '3-methylpropanoic acid']],
    ['COC(C)=O', 'methyl ethanoate', 'CH_3COOCH_3', ['ethyl methanoate', 'methyl propanoate', 'ethyl ethanoate']],
    ['CCOC=O', 'ethyl methanoate', 'HCOOCH_2CH_3', ['methyl ethanoate', 'ethyl ethanoate', 'propanoic acid']],
    ['CCOC(=O)CC', 'ethyl propanoate', 'CH_3CH_2COOCH_2CH_3', ['propyl ethanoate', 'ethyl butanoate', 'methyl propanoate']],
    ['CCCOC(C)=O', 'propyl ethanoate', 'CH_3COOCH_2CH_2CH_3', ['ethyl propanoate', 'propyl methanoate', 'butyl ethanoate']],
    ['CCC(N)=O', 'propanamide', 'CH_3CH_2CONH_2', ['propanoic acid', 'ethanamide', 'butanamide']],
    ['CCC(=O)Cl', 'propanoyl chloride', 'CH_3CH_2COCl', ['1-chloropropane', 'ethanoyl chloride', 'propanoic acid']],
    ['CC#N', 'ethanenitrile', 'CH_3CN', ['methanenitrile', 'propanenitrile', 'ethanamide']],
    ['CCCC#N', 'butanenitrile', 'CH_3CH_2CH_2CN', ['propanenitrile', 'pentanenitrile', 'butanamide']],
    ['CC(C)Cl', '2-chloropropane', 'CH_3CHClCH_3', ['1-chloropropane', '2-chlorobutane', 'chloroethane']],
    ['CCCCBr', '1-bromobutane', 'CH_3CH_2CH_2CH_2Br', ['2-bromobutane', '1-bromopropane', '1-chlorobutane']],
    ['CCOC', 'methoxyethane', 'CH_3OCH_2CH_3', ['ethoxymethane', 'methoxypropane', 'ethoxyethane']],
    ['CCOCC', 'ethoxyethane', 'CH_3CH_2OCH_2CH_3', ['methoxypropane', 'ethoxymethane', 'butan-1-ol']],
    ['Cc1ccccc1', 'methylbenzene', 'C_6H_5CH_3', ['ethylbenzene', 'phenol', 'benzene']],
    ['CCc1ccccc1', 'ethylbenzene', 'C_6H_5CH_2CH_3', ['methylbenzene', 'propylbenzene', 'ethylcyclohexane']],
    ['Oc1ccccc1', 'phenol', 'C_6H_5OH', ['benzene', 'methylbenzene', 'cyclohexanol']]]
NAMING = []
for smi, nm, cond, wrong in NAMES:
    assert condensed_counts(cond.replace('_', '')) == smiles_counts(smi), nm
    assert len(set(wrong)) == 3 and nm not in wrong, nm
    NAMING.append(dict(pic(smi), name=nm, f=cond, wrong=wrong))

# ---------- 5. carbon classifier (magnifying glass) ----------
def cneigh(m, i): return sum(1 for n in m.GetAtomWithIdx(i).GetNeighbors() if n.GetSymbol() == 'C')
DEG = ['', 'primary', 'secondary', 'tertiary', 'quaternary']
CARB_CHAINS = [['CCC(C)C', '2-methylbutane', 'CH_3CH(CH_3)CH_2CH_3'], ['CC(C)(C)C', '2,2-dimethylpropane', 'C(CH_3)_4'], ['CC(C)C(C)C', '2,3-dimethylbutane', 'CH_3CH(CH_3)CH(CH_3)CH_3'],
               ['CCC(C)CC', '3-methylpentane', 'CH_3CH_2CH(CH_3)CH_2CH_3'], ['CCC(C)(C)C', '2,2-dimethylbutane', 'CH_3CH_2C(CH_3)_3'], ['CC(C)CCC', '2-methylpentane', 'CH_3CH(CH_3)CH_2CH_2CH_3']]
CARB_GROUPS = [   # smiles, name, condensed, group ('alcohol' | 'haloalkane' | 'amine')
    ['CCO', 'ethanol', 'CH_3CH_2OH', 'alcohol'], ['CC(C)O', 'propan-2-ol', 'CH_3CH(OH)CH_3', 'alcohol'], ['CC(C)(C)O', '2-methylpropan-2-ol', '(CH_3)_3COH', 'alcohol'],
    ['CCCCO', 'butan-1-ol', 'CH_3CH_2CH_2CH_2OH', 'alcohol'], ['CCC(C)O', 'butan-2-ol', 'CH_3CH(OH)CH_2CH_3', 'alcohol'], ['CCC(C)(C)O', '2-methylbutan-2-ol', 'CH_3CH_2C(CH_3)_2OH', 'alcohol'],
    ['CCCCl', '1-chloropropane', 'CH_3CH_2CH_2Cl', 'haloalkane'], ['CC(C)Br', '2-bromopropane', 'CH_3CHBrCH_3', 'haloalkane'], ['CC(C)(C)Cl', '2-chloro-2-methylpropane', '(CH_3)_3CCl', 'haloalkane'],
    ['CCC(C)Br', '2-bromobutane', 'CH_3CHBrCH_2CH_3', 'haloalkane'],
    ['CCN', 'ethylamine', 'CH_3CH_2NH_2', 'amine'], ['CNC', 'dimethylamine', 'CH_3NHCH_3', 'amine'], ['CCNC', 'ethylmethylamine', 'CH_3CH_2NHCH_3', 'amine'],
    ['CN(C)C', 'trimethylamine', '(CH_3)_3N', 'amine'], ['CC(C)N', '2-aminopropane', 'CH_3CH(NH_2)CH_3', 'amine']]
CARBON = {'chains': [], 'groups': []}
for smi, nm, cond in CARB_CHAINS:
    assert condensed_counts(cond.replace('_', '')) == smiles_counts(smi), nm
    m = Chem.MolFromSmiles(smi)
    CARBON['chains'].append(dict(pic(smi), name=nm, f=cond, deg=[cneigh(m, i) if a.GetSymbol() == 'C' else -1 for i, a in enumerate(m.GetAtoms())]))
for smi, nm, cond, grp in CARB_GROUPS:
    assert condensed_counts(cond.replace('_', '')) == smiles_counts(smi), nm
    m = Chem.MolFromSmiles(smi)
    if grp == 'amine':
        n = [a for a in m.GetAtoms() if a.GetSymbol() == 'N'][0]; k = sum(1 for x in n.GetNeighbors() if x.GetSymbol() == 'C'); at = n.GetIdx()
    else:
        het = [a for a in m.GetAtoms() if a.GetSymbol() in ('O', 'Cl', 'Br')][0]; c = het.GetNeighbors()[0]; k = cneigh(m, c.GetIdx()); at = c.GetIdx()
    CARBON['groups'].append(dict(pic(smi), name=nm, f=cond, grp=grp, k=k, at=at))
assert sorted(set(g['k'] for g in CARBON['groups'] if g['grp'] == 'alcohol')) == [1, 2, 3]

# ---------- 6. mirror test: chiral carbon + cis–trans ----------
from rdkit.Chem.EnumerateStereoisomers import EnumerateStereoisomers
CHIRAL = [   # smiles, name, condensed, why (checked: RDKit finds exactly this many chiral carbons)
    ['CCC(C)O', 'butan-2-ol', 'CH_3CH(OH)CH_2CH_3', 'Carbon 2 has four different groups: H, OH, CH<sub>3</sub> and CH<sub>2</sub>CH<sub>3</sub>.'],
    ['CCC(C)Cl', '2-chlorobutane', 'CH_3CHClCH_2CH_3', 'Carbon 2 has four different groups: H, Cl, CH<sub>3</sub> and CH<sub>2</sub>CH<sub>3</sub>.'],
    ['CCC(C)Br', '2-bromobutane', 'CH_3CHBrCH_2CH_3', 'Carbon 2 has four different groups: H, Br, CH<sub>3</sub> and CH<sub>2</sub>CH<sub>3</sub>.'],
    ['CC(O)C(=O)O', '2-hydroxypropanoic acid (lactic acid)', 'CH_3CH(OH)COOH', 'The middle carbon has four different groups: H, OH, CH<sub>3</sub> and COOH.'],
    ['CCCC(C)O', 'pentan-2-ol', 'CH_3CH(OH)CH_2CH_2CH_3', 'Carbon 2 has four different groups: H, OH, CH<sub>3</sub> and CH<sub>2</sub>CH<sub>2</sub>CH<sub>3</sub>.'],
    ['CCCC(C)CC', '3-methylhexane', 'CH_3CH_2CH(CH_3)CH_2CH_2CH_3', 'Carbon 3 has four different groups: H, CH<sub>3</sub>, CH<sub>2</sub>CH<sub>3</sub> and CH<sub>2</sub>CH<sub>2</sub>CH<sub>3</sub>.'],
    ['CCC(C)C(=O)O', '2-methylbutanoic acid', 'CH_3CH_2CH(CH_3)COOH', 'Carbon 2 has four different groups: H, CH<sub>3</sub>, CH<sub>2</sub>CH<sub>3</sub> and COOH.'],
    ['CC(N)C(=O)O', '2-aminopropanoic acid (alanine)', 'CH_3CH(NH_2)COOH', 'The middle carbon has four different groups: H, NH<sub>2</sub>, CH<sub>3</sub> and COOH.'],
    ['CC(C)O', 'propan-2-ol', 'CH_3CH(OH)CH_3', 'The C–OH carbon has two identical CH<sub>3</sub> groups, so no carbon has four different groups.'],
    ['CC(C)Cl', '2-chloropropane', 'CH_3CHClCH_3', 'The C–Cl carbon has two identical CH<sub>3</sub> groups, so no carbon has four different groups.'],
    ['CCC(Cl)CC', '3-chloropentane', 'CH_3CH_2CHClCH_2CH_3', 'The C–Cl carbon has two identical CH<sub>2</sub>CH<sub>3</sub> groups, so it is not chiral.'],
    ['CCC(O)CC', 'pentan-3-ol', 'CH_3CH_2CH(OH)CH_2CH_3', 'The C–OH carbon has two identical CH<sub>2</sub>CH<sub>3</sub> groups, so it is not chiral.'],
    ['CCC(C)=O', 'butanone', 'CH_3COCH_2CH_3', 'No carbon has four different groups: the C=O carbon has only three groups, and the others have two or three H atoms.'],
    ['CC(C)(C)O', '2-methylpropan-2-ol', '(CH_3)_3COH', 'The C–OH carbon has three identical CH<sub>3</sub> groups, so it is not chiral.']]
CISTRANS = [   # smiles, name, condensed, why (checked: RDKit says the C=C can / cannot be cis or trans)
    ['CC=CC', 'but-2-ene', 'CH_3CH=CHCH_3', 'Each C of the C=C has two different groups (H and CH<sub>3</sub>), so cis and trans isomers exist.'],
    ['C=CCC', 'but-1-ene', 'CH_2=CHCH_2CH_3', 'One C of the C=C has two identical groups (two H atoms), so there are no cis–trans isomers.'],
    ['C=CC', 'propene', 'CH_2=CHCH_3', 'One C of the C=C has two identical groups (two H atoms), so there are no cis–trans isomers.'],
    ['C=C(C)C', '2-methylpropene', 'CH_2=C(CH_3)_2', 'Both C atoms of the C=C have two identical groups (two H, two CH<sub>3</sub>), so there are no cis–trans isomers.'],
    ['CCC=CC', 'pent-2-ene', 'CH_3CH=CHCH_2CH_3', 'Each C of the C=C has two different groups (H and an alkyl group), so cis and trans isomers exist.'],
    ['CC=C(C)C', '2-methylbut-2-ene', 'CH_3CH=C(CH_3)_2', 'One C of the C=C has two identical CH<sub>3</sub> groups, so there are no cis–trans isomers.'],
    ['ClC=CCl', '1,2-dichloroethene', 'ClCH=CHCl', 'Each C of the C=C has two different groups (H and Cl), so cis and trans isomers exist.'],
    ['C=C(Cl)Cl', '1,1-dichloroethene', 'CH_2=CCl_2', 'Both C atoms of the C=C have two identical groups (two H, two Cl), so there are no cis–trans isomers.'],
    ['CCC=CCC', 'hex-3-ene', 'CH_3CH_2CH=CHCH_2CH_3', 'Each C of the C=C has two different groups (H and CH<sub>2</sub>CH<sub>3</sub>), so cis and trans isomers exist.'],
    ['CCC(C)=CC', '3-methylpent-2-ene', 'CH_3CH=C(CH_3)CH_2CH_3', 'Each C of the C=C has two different groups (H and CH<sub>3</sub>; CH<sub>3</sub> and CH<sub>2</sub>CH<sub>3</sub>), so cis and trans isomers exist.'],
    ['CC=CC(=O)O', 'but-2-enoic acid', 'CH_3CH=CHCOOH', 'Each C of the C=C has two different groups (H and CH<sub>3</sub>; H and COOH), so cis and trans isomers exist.'],
    ['CC(C)=C(C)C', '2,3-dimethylbut-2-ene', '(CH_3)_2C=C(CH_3)_2', 'Both C atoms of the C=C have two identical CH<sub>3</sub> groups, so there are no cis–trans isomers.'],
    ['CC=CCl', '1-chloropropene', 'CH_3CH=CHCl', 'Each C of the C=C has two different groups (H and CH<sub>3</sub>; H and Cl), so cis and trans isomers exist.'],
    ['C=CCCC', 'pent-1-ene', 'CH_2=CHCH_2CH_2CH_3', 'One C of the C=C has two identical groups (two H atoms), so there are no cis–trans isomers.']]
MIRROR = {'chiral': [], 'cistrans': []}
for smi, nm, cond, why in CHIRAL:
    assert condensed_counts(cond.replace('_', '')) == smiles_counts(smi), nm
    m = Chem.MolFromSmiles(smi); cc = Chem.FindMolChiralCenters(m, includeUnassigned=True, useLegacyImplementation=False)
    assert len(cc) <= 1, nm
    MIRROR['chiral'].append(dict(pic(smi), name=nm, f=cond, at=cc[0][0] if cc else -1, why=why))
assert sum(1 for x in MIRROR['chiral'] if x['at'] < 0) >= 4
for smi, nm, cond, why in CISTRANS:
    assert condensed_counts(cond.replace('_', '')) == smiles_counts(smi), nm
    m = Chem.MolFromSmiles(smi); n = len(list(EnumerateStereoisomers(m)))
    yes = n == 2; assert ('exist' in why) == yes, (nm, n)
    MIRROR['cistrans'].append(dict(pic(smi), name=nm, f=cond, yes=yes, why=why))

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'js', 'labdata.js')
data = {'tests': TESTS, 'distil': DIST, 'build': BUILD, 'naming': NAMING, 'carbon': CARBON, 'mirror': MIRROR}
open(out, 'w').write('/* Lab experiments data – built and checked by tools/lab_build.py (RDKit). Do not edit by hand. */\nwindow.LABDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
json.dump(expected, open(os.path.join(HERE, '..', 'tests', 'lab_expected.json'), 'w'), separators=(',', ':'))
print('unknowns', len(TESTS['unknowns']), '· distil', len(DIST), '· blocks', len(BLOCKS), '· chains checked', len(chains), '· targets', len(targets))
print(' '.join('%s%d' % t for t in targets))

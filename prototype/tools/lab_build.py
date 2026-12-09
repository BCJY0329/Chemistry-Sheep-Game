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

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'js', 'labdata.js')
data = {'tests': TESTS, 'distil': DIST, 'build': BUILD}
open(out, 'w').write('/* Lab experiments data – built and checked by tools/lab_build.py (RDKit). Do not edit by hand. */\nwindow.LABDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
json.dump(expected, open(os.path.join(HERE, '..', 'tests', 'lab_expected.json'), 'w'), separators=(',', ':'))
print('unknowns', len(TESTS['unknowns']), '· distil', len(DIST), '· blocks', len(BLOCKS), '· chains checked', len(chains), '· targets', len(targets))
print(' '.join('%s%d' % t for t in targets))

"""Build js/flashpics.js: plain skeletal pictures (no highlight, so the group isn't given away) of example
compounds for the "What is the class of compound of this structure?" flashcards. Each picture is checked:
the SMILES must contain its series' functional group (same SMARTS as tools/draw_build.py) and no other series."""
import json, os, re, sys
from rdkit import Chem
from rdkit.Chem import rdDepictor
from rdkit.Chem.Draw import rdMolDraw2D
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from draw_build import series_of
rdDepictor.SetPreferCoordGen(True)
PICS = {
    'alkane': [('2-methylpentane', 'CC(C)CCC'), ('3-ethyl-2-methylpentane', 'CC(C)C(CC)CC')],
    'alkene': [('but-1-ene', 'C=CCC'), ('2-methylbut-2-ene', 'CC=C(C)C')],
    'alkyne': [('but-2-yne', 'CC#CC'), ('4-methylpent-2-yne', 'CC#CC(C)C')],
    'alcohol': [('butan-2-ol', 'CC(O)CC'), ('2-methylbutan-2-ol', 'CCC(C)(C)O')],
    'ether': [('ethoxyethane', 'CCOCC'), ('2-methoxypropane', 'COC(C)C')],
    'aldehyde': [('butanal', 'CCCC=O'), ('2-methylpropanal', 'CC(C)C=O')],
    'ketone': [('butanone', 'CCC(C)=O'), ('3-methylbutan-2-one', 'CC(=O)C(C)C')],
    'carboxylic': [('propanoic acid', 'CCC(=O)O'), ('2-methylpropanoic acid', 'CC(C)C(=O)O')],
    'ester': [('methyl ethanoate', 'CC(=O)OC'), ('ethyl propanoate', 'CCC(=O)OCC')],
    'acylchloride': [('ethanoyl chloride', 'CC(=O)Cl'), ('butanoyl chloride', 'CCCC(=O)Cl')],
    'anhydride': [('ethanoic anhydride', 'CC(=O)OC(C)=O'), ('propanoic anhydride', 'CCC(=O)OC(=O)CC')],
    'amide': [('propanamide', 'CCC(N)=O'), ('2-methylpropanamide', 'CC(C)C(N)=O')],
    'haloalkane': [('2-bromobutane', 'CCC(C)Br'), ('1-chloropropane', 'CCCCl')],
    'arene': [('methylbenzene', 'Cc1ccccc1'), ('ethylbenzene', 'CCc1ccccc1')],
    'amine': [('propan-1-amine', 'CCCN'), ('butan-2-amine', 'CCC(C)N')],
    'nitrile': [('propanenitrile', 'CCC#N'), ('butanenitrile', 'CCCC#N')],
    'phenol': [('2-methylphenol', 'Cc1ccccc1O'), ('4-ethylphenol', 'CCc1ccc(O)cc1')],
}
ANH = Chem.MolFromSmarts('[CX3](=O)[OX2][CX3](=O)')
def svg(smi):
    m = Chem.MolFromSmiles(smi); rdDepictor.Compute2DCoords(m)
    d = rdMolDraw2D.MolDraw2DSVG(240, 150); o = d.drawOptions()
    o.clearBackground = False; o.bondLineWidth = 2.4; o.fixedBondLength = 34; o.padding = 0.12; o.minFontSize = 15; o.maxFontSize = 18
    d.DrawMolecule(m); d.FinishDrawing(); s = d.GetDrawingText()
    s = re.sub(r'<\?xml[^>]*\?>\s*', '', s); s = re.sub(r'<!-- .*? -->\s*', '', s); s = re.sub(r" class='[^']*'", '', s)
    s = re.sub(r"<rect[^>]*style='opacity:1.0;fill:#FFFFFF[^>]*>\s*</rect>", '', s); s = re.sub(r'(\d+\.\d)\d+', r'\1', s)
    return re.sub(r'\s+', ' ', s).strip()
out = {}
for ser, lst in PICS.items():
    for name, smi in lst:
        m = Chem.MolFromSmiles(smi)
        got = series_of(m)
        if ser == 'anhydride':   # not in the Draw It! list: check its own group, and that it is not an acid/alcohol
            assert m.HasSubstructMatch(ANH) and 'carboxylic' not in got and 'alcohol' not in got, (name, got)
        elif ser == 'phenol':   # the –OH sits on a benzene ring, so the ring rule matches too
            assert sorted(got) == ['arene', 'phenol'], (name, got)
        else:
            assert got == [ser], (ser, name, got)
        out.setdefault(ser, []).append({'name': name, 'svg': svg(smi)})
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, '..', 'js', 'flashpics.js'), 'w') as fh:
    fh.write('/* Flashcard pictures – built and checked by tools/flash_build.py (RDKit). */\nwindow.FLASHPICS = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('ok', sum(len(v) for v in out.values()), 'pictures')

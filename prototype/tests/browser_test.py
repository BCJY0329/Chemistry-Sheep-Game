"""Headless browser test: drives the real UI by clicking DOM elements."""
import sys, os, json
from playwright.sync_api import sync_playwright

ROOT = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
url = 'file://' + os.path.join(ROOT, 'index.html')
problems = []

def check(cond, msg):
    if not cond:
        problems.append(msg); print('FAIL:', msg)

def run(page, tag):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(url)
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_timeout(700)
    # opened from a folder: the guest form (username + class, with the device disclaimer) comes first
    check('progress will be lost' in page.inner_text('#modal'), f'{tag}: guest form with disclaimer')
    page.click('#modal .btns >> text=Start playing'); page.wait_for_timeout(100)
    check('Username' in page.inner_text('#pf-err'), f'{tag}: username required')
    page.fill('#pf-user', 'tester'); page.fill('#pf-class', 'h16')
    page.click('#modal .btns >> text=Start playing'); page.wait_for_timeout(300)
    check(page.evaluate("ChemSheep.store().profile.className") == 'H16', f'{tag}: guest username and class saved')
    page.screenshot(path=f'{OUT}/{tag}_1_home.png')
    check(page.locator('#mode-seg button.locked').count() == 4, f'{tag}: 4 locked modes at start (only Beginner open)')
    # Beginner round: 3 series, Name + Group + Example only, no boss
    page.click('#btn-play'); page.wait_for_selector('#screen-game.active')
    st = page.evaluate("[ChemSheep.state().mode, ChemSheep.state().tiles.length]")
    check(st == ['beginner', 9], f'{tag}: beginner round {st}')
    for tid in page.evaluate("ChemSheep.state().solutionOrder"):
        page.click(f'#board .tile[data-id="{tid}"]', timeout=3000); page.wait_for_timeout(50)
    page.wait_for_selector('#overlay:not(.hidden)', timeout=3000)
    check('Beginner wins: 1/3' in page.inner_text('#modal'), f'{tag}: beginner progress shown')
    page.click('#modal .btns >> text=Home'); page.wait_for_timeout(200)
    page.evaluate("(() => { const s = ChemSheep.store(); s.wins.beginner = 3; s.lastMode = 'easy'; ChemSheep.show('home'); })()")
    page.wait_for_timeout(200)
    check(page.locator('#mode-seg button.locked').count() == 3, f'{tag}: Easy open after 3 Beginner wins')
    check(page.locator('#home-scene .lab-svg').count() == 1, f'{tag}: home lab drawn')
    check(page.locator('#shelf .pjar').count() == 16, f'{tag}: 16 plushie jars')

    # 3 easy wins by clicking real tiles in solution order
    for rnd in range(3):
        if rnd == 0:
            page.click('#btn-play')
        page.wait_for_selector('#screen-game.active')
        page.wait_for_timeout(200)
        check('match 4 cards' in page.inner_text('#modal'), f'{tag}: Easy reminder round {rnd}')
        page.click('#modal .btns >> text=Got it')
        if rnd == 0:
            page.screenshot(path=f'{OUT}/{tag}_3_easy_start.png')
        order = page.evaluate("ChemSheep.state().solutionOrder")
        st = page.evaluate("({n: ChemSheep.state().tiles.length, theme: ChemSheep.state().theme, shape: ChemSheep.state().shape})")
        check(st['n'] == 20, f'{tag}: easy has 20 tiles')
        for i, tid in enumerate(order):
            page.click(f'#board .tile[data-id="{tid}"]', timeout=3000, force=True)
            page.wait_for_timeout(60)
            if rnd == 0 and i == 5:
                page.screenshot(path=f'{OUT}/{tag}_4_easy_mid.png')
        page.wait_for_selector('#overlay:not(.hidden)', timeout=3000)
        check('Board cleared' in page.inner_text('#modal'), f'{tag}: win modal round {rnd}')
        if rnd == 2:
            page.screenshot(path=f'{OUT}/{tag}_5_win_unlock.png')
            check('Medium mode unlocked' in page.inner_text('#modal'), f'{tag}: medium unlocked message')
        page.click('#modal .btns >> text=Next round')

    # UI undo test on a medium game
    page.evaluate("ChemSheep.start('medium', {seed: 777})")
    st = page.evaluate("""(() => { const g = ChemSheep.state();
        const free = g.tiles.filter(t => ChemEngine.isFree(g, t.id));
        const top = free.find(t => g.tiles.some(o => g.coveredBy[o.id].includes(t.id)));
        const under = g.tiles.find(o => g.coveredBy[o.id].includes(top.id));
        return {top: top.id, under: under.id, slot: top.slot}; })()""")
    box_before = page.locator(f'#board .tile[data-id="{st["top"]}"]').bounding_box()
    page.click(f'#board .tile[data-id="{st["top"]}"]')
    page.wait_for_timeout(350)
    check(page.locator(f'#tray .tcard[data-id="{st["top"]}"]').count() == 1, f'{tag}: card in tray')
    # tapping a covered tile does nothing
    page.click(f'#board .tile[data-id="{st["under"]}"]', force=True) if page.evaluate(f"!ChemEngine.isFree(ChemSheep.state(), {st['under']})") else None
    page.click(f'#tray .tcard[data-id="{st["top"]}"]')
    page.wait_for_timeout(100)
    page.screenshot(path=f'{OUT}/{tag}_6_undo_armed.png')
    page.click(f'#tray .tcard[data-id="{st["top"]}"]')
    page.wait_for_timeout(450)
    box_after = page.locator(f'#board .tile[data-id="{st["top"]}"]').bounding_box()
    check(box_before and box_after and abs(box_before['x'] - box_after['x']) < 1 and abs(box_before['y'] - box_after['y']) < 1,
          f'{tag}: undo returns to exact position {box_before} {box_after}')
    check(page.evaluate("ChemSheep.state().undosUsed") == 1 and page.evaluate("ChemSheep.state().timePenaltyMs") == 20000, f'{tag}: undo adds 20s')
    check(page.inner_text('#cnt-undo') == '∞', f'{tag}: unlimited undo badge')
    check(page.evaluate("ChemSheep.elapsed()") >= 20000, f'{tag}: timer includes penalty')
    check(page.evaluate(f"ChemEngine.isFree(ChemSheep.state(), {st['under']})") is False, f'{tag}: covered again after undo')

    # hint + shuffle
    page.click('#btn-hint'); page.wait_for_timeout(200)
    check(page.locator('#board .tile.hinted').count() == 1, f'{tag}: hint highlights a tile')
    page.screenshot(path=f'{OUT}/{tag}_7_hint.png')
    page.screenshot(path=f'{OUT}/{tag}_7b_tray.png')
    page.click('#btn-shuffle'); page.click('#modal .btns >> text=Shuffle'); page.wait_for_timeout(400)
    check(page.evaluate("ChemSheep.state().shufflesLeft") == 0, f'{tag}: shuffle used')

    # lose path
    page.evaluate("ChemSheep.start('hard', {seed: 5})")
    for _ in range(20):
        if page.evaluate("ChemSheep.state().status") != 'playing': break
        tid = page.evaluate("""(() => { const g = ChemSheep.state(); const used = new Set(g.tray.map(i => g.tiles[i].card.series));
            const f = g.tiles.filter(t => ChemEngine.isFree(g, t.id)); return (f.find(t => !used.has(t.card.series)) || f[0]).id; })()""")
        page.click(f'#board .tile[data-id="{tid}"]'); page.wait_for_timeout(80)
    page.wait_for_selector('#overlay:not(.hidden)', timeout=3000)
    check('Tray full' in page.inner_text('#modal'), f'{tag}: lose modal')
    page.screenshot(path=f'{OUT}/{tag}_8_lose.png')

    # progression after 3 easy wins + a loss
    st = page.evaluate("ChemSheep.reload()")
    check(st['xp'] > 0, f'{tag}: xp earned {st["xp"]}')
    check(st['streak']['days'] == 1, f'{tag}: streak started')
    check(sum(st['mastery'].values()) >= 15, f'{tag}: specimens counted {st["mastery"]}')
    page.evaluate("ChemSheep.show('home')"); page.wait_for_timeout(1300)
    page.screenshot(path=f'{OUT}/{tag}_1b_home_progress.png')
    check(page.locator('#mode-seg button.locked').count() == 2, f'{tag}: medium unlocked on home')
    # daily experiment
    page.click('#btn-daily'); page.wait_for_selector('#screen-game.active')
    check('Experiment' in page.inner_text('#hud-theme'), f'{tag}: daily label')
    page.wait_for_timeout(300)
    if page.locator('#overlay:not(.hidden) >> text=Got it').count(): page.click('#modal .btns >> text=Got it'); page.wait_for_timeout(200)
    order = page.evaluate("ChemSheep.state().solutionOrder")
    for tid in order:
        if page.evaluate(f"ChemSheep.state().tiles[{tid}].card.type") == 'q':
            page.evaluate(f"ChemEngine.answerQuestion(ChemSheep.state(), {tid}, true)"); continue
        page.click(f'#board .tile[data-id="{tid}"]', timeout=3000); page.wait_for_timeout(40)
    page.wait_for_selector('#overlay:not(.hidden)', timeout=3000)
    if page.locator('#boss-chips').count():
        name = page.evaluate("ChemSheep.store().recentBoss.slice(-1)[0]")
        for g in page.evaluate("(n)=>CHEM_EXTRA.boss.find(b=>b.name===n).groups", name):
            page.click(f'.chip[data-g="{g}"]')
        page.click('#modal .btns >> text=Submit'); page.wait_for_timeout(200)
        check('Boss beaten' in page.inner_text('#modal'), f'{tag}: boss beaten')
        page.click('#modal .btns >> text=Continue'); page.wait_for_timeout(200)
    check('bonus' in page.inner_text('#modal'), f'{tag}: daily bonus shown')
    page.screenshot(path=f'{OUT}/{tag}_5b_daily_win.png')
    page.click('#modal .btns >> text=Home'); page.wait_for_timeout(200)
    check('Replay' in page.inner_text('#daily'), f'{tag}: daily marked done')
    # settings
    page.click('#btn-settings'); page.wait_for_timeout(150)
    page.screenshot(path=f'{OUT}/{tag}_13_settings.png')
    page.click('#modal .btns >> text=Done')
    # sky states
    for code, nm in [(None, 'clock'), (61, 'rain'), (3, 'cloudy')]:
        if code is None: continue
        page.evaluate(f"(() => {{ const s = ChemSheep.store(); s.weather = {{on: true, lat: 3, lon: 101, city: 'Test', cache: {{code: {code}, temp: 27.4, t: Date.now()}}}}; }})()")
        page.evaluate("ChemSheep.show('home')"); page.wait_for_timeout(200)
        page.screenshot(path=f'{OUT}/{tag}_14_sky_{nm}.png', clip={'x': 0, 'y': 0, 'width': page.viewport_size['width'], 'height': 160})
    page.evaluate("ChemSheep.store().weather = {on: false}")

    # screenshots of every shape (medium board; Hard and Extreme use the tidy Mirror/Rings layouts)
    for theme in ['pyramid', 'circle', 'hexagon', 'diamond']:
        page.evaluate(f"ChemSheep.start('medium', {{shape: '{theme}', seed: 11}})")
        page.wait_for_timeout(150)
        page.screenshot(path=f'{OUT}/{tag}_9_{theme}.png')
        # check that every covered tile's text is not hidden: element at the centre of its top strip must be the tile itself
        hidden = page.evaluate("""(() => { let bad = 0; document.querySelectorAll('#board .tile').forEach(t => {
            const r = t.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height * 0.25;
            const w = document.querySelector('#board-wrap').getBoundingClientRect();
            if (r.top < w.top || r.bottom > w.bottom) return;
            const tt = t.querySelector('.tile-top'); if (tt.scrollWidth > tt.clientWidth + 1) { bad++; return; }
            const e = document.elementFromPoint(x, y); if (!e || e.closest('.tile') !== t) bad++; }); return bad; })()""")
        check(hidden == 0, f'{tag}: {theme} tiles with hidden text = {hidden}')

    # other screens
    page.evaluate("ChemSheep.show('notes')"); page.screenshot(path=f'{OUT}/{tag}_10_notes.png', full_page=True)
    page.evaluate("ChemSheep.show('tutorial')"); page.click('#tut-next'); page.click('#tut-next')
    page.screenshot(path=f'{OUT}/{tag}_11_tutorial.png')
    page.evaluate("ChemSheep.show('records')"); page.screenshot(path=f'{OUT}/{tag}_12_records.png', full_page=True)
    check(not errors, f'{tag}: console errors {errors}')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    run(b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True), 'mobile')
    run(b.new_page(viewport={'width': 1366, 'height': 768}), 'desktop')
    b.close()

print('PROBLEMS:', len(problems))
for x in problems: print(' -', x)

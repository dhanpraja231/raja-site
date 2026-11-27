import re, json, os, pathlib, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent
src = (HERE / 'app.js').read_text()
SHOTS = tempfile.mkdtemp(prefix='raja-shots-'); os.chdir(SHOTS); print('screenshots in', SHOTS)
KINDS = {m[1]: int(m[0]) for m in re.findall(r"\[([0-3]), '([^']+)'\]", src)}
KINDS = {k.replace('\\u2019', '’'): v for k, v in KINDS.items()}
print('resources', len(KINDS))
URL = (HERE.parent / 'index.html').as_uri()

def page(b, **kw):
    ctx = b.new_context(**kw); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and errs.append(m.text))
    pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
    pg.goto(URL); pg.wait_for_timeout(1500)
    return pg, errs

def state(pg):
    return pg.evaluate("()=>({tab:document.querySelector('[aria-selected=true]').id,panels:[...document.querySelectorAll('.panel')].filter(p=>!p.hidden).map(p=>p.id),label:[...document.querySelectorAll('.rack svg text')].map(t=>t.textContent),overflow:document.documentElement.scrollWidth-innerWidth})")

def drawer_point(pg, i):
    return pg.evaluate("""(i)=>{const r=document.querySelector('.rack svg').getBoundingClientRect();
      for(let y=r.bottom-4;y>r.top;y-=5)for(let x=r.left+4;x<r.right;x+=5){const e=document.elementFromPoint(x,y);const d=e&&e.closest&&e.closest('.drawer');if(d&&+d.dataset.i===i)return [x,y]}return null}""", i)

def play_who(pg, mode, tap=False):
    """Play a whole Human or AI round with mixed answers. Checks the score matches the verdicts."""
    g = '#whowrote'
    act = (lambda sel: pg.locator(sel).tap()) if tap else (lambda sel: pg.click(sel))
    act(f'{g} .modes button >> nth={mode}'); act(f'{g} .start')
    n = int(pg.inner_text(f'{g} .round').split(' of ')[1]); rights = 0; shots = 0
    for k in range(n):
        pg.wait_for_function("()=>!document.querySelector('#whowrote [data-ai]').disabled", timeout=4000)
        if k % 3 == 1 and not tap: pg.locator(g).focus(); pg.keyboard.press('a' if k % 2 else 'h')
        else: act(f'{g} [data-ai]' if k % 2 else f'{g} [data-human]')
        v = pg.inner_text(f'{g} .verdict'); rights += v.startswith('Right')
        if shots < 2: pg.locator(g).screenshot(path=f'who-{mode}-{k}{"-mobile" if tap else ""}.png'); shots += 1
        if k == 0: print('  verdict:', v)
        act(f'{g} .next')
    final = pg.inner_text(f'{g} .sample')
    print('  mode', mode, 'samples', n, '| hud', pg.inner_text(f'{g} .correct'), '| counted', rights, '| final', final.replace(chr(10), ' '), '| ok', f'You got {rights} of {n}.' in final)

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg, errs = page(b, viewport={'width': 1280, 'height': 860})
    print('load', state(pg))
    pg.screenshot(path='first-screen.png')
    for i in (2, 1, 0):
        pt = drawer_point(pg, i); pg.mouse.click(*pt); pg.wait_for_timeout(1100)
        print('mouse drawer', i, state(pg))
    pg.locator('#tab-1').click(); pg.wait_for_timeout(1300); pg.locator('.bench').screenshot(path='desktop-drawer1.png')
    print('stats', pg.inner_text('#panel-1 .figures'))
    pg.locator('#tab-2').click(); pg.wait_for_timeout(1300); pg.locator('.bench').screenshot(path='desktop-drawer2.png')
    pg.locator('#tab-0').click()
    seen = set()
    for _ in range(12):
        pg.wait_for_timeout(500)
        seen.add(pg.evaluate("()=>document.querySelector('.loop .on')?.className"))
    print('loop steps seen', len(seen))
    pg.wait_for_timeout(300); pg.locator('.bench').screenshot(path='desktop-drawer0.png')

    # human or AI
    pg.locator('#whowrote').scroll_into_view_if_needed(); pg.locator('#whowrote').screenshot(path='who-idle.png')
    play_who(pg, 0); play_who(pg, 1)
    print('best kept', pg.evaluate("()=>[localStorage.getItem('sr-whowrote-posts-best'),localStorage.getItem('sr-whowrote-sites-best')]"))

    # file it
    pg.locator('#filing').scroll_into_view_if_needed(); pg.click('#filing .start')
    for n in range(12):
        pg.wait_for_function("()=>!document.querySelector('.bin').disabled", timeout=6000)
        want = KINDS[pg.inner_text('.slip-text').strip()]
        pick = (want + 1) % 4 if n == 3 else want
        if n == 2: pg.wait_for_timeout(400); pg.locator('#filing').screenshot(path='game2-playing.png')
        if n % 2: pg.locator('#filing').focus(); pg.keyboard.press(str(pick + 1))
        else: pg.locator('.bin').nth(pick).click()
        if n == 3: pg.wait_for_timeout(500); pg.locator('#filing').screenshot(path='game2-wrong.png'); print('wrong msg:', pg.inner_text('#filing .verdict'))
    pg.wait_for_function("()=>document.querySelector('.slip-text').textContent.startsWith('All filed')", timeout=6000)
    print(pg.inner_text('.slip-text'), '|', pg.inner_text('#filing .filed'))

    # motion switch
    pg.click('.motion'); pg.wait_for_timeout(200)
    print('pause motion: running animations', pg.evaluate("()=>document.getAnimations().filter(a=>a.playState==='running').length"), pg.inner_text('.motion'))
    pg.click('.motion'); pg.wait_for_timeout(300)
    print('motion on: running animations', pg.evaluate("()=>document.getAnimations().filter(a=>a.playState==='running').length"))
    pg.evaluate('()=>scrollTo(0,0)'); pg.wait_for_timeout(500); pg.screenshot(path='desktop-full.png', full_page=True)
    print('desktop errors', errs)

    # reduced motion
    pg, errs = page(b, viewport={'width': 1280, 'height': 860}, reduced_motion='reduce')
    print('reduced: still', pg.evaluate("()=>document.documentElement.classList.contains('still')"), 'anims', pg.evaluate("()=>document.getAnimations().length"), state(pg))
    play_who(pg, 0); print('reduced errors', errs)

    # phone with touch
    pg, errs = page(b, viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    print('mobile load', state(pg))
    pt = drawer_point(pg, 2)
    if pt: pg.touchscreen.tap(*pt); pg.wait_for_timeout(1100); print('mobile tap drawer', state(pg))
    pg.locator('#tab-0').tap()
    pg.locator('#whowrote').scroll_into_view_if_needed(); play_who(pg, 1, tap=True)
    pg.locator('#filing').scroll_into_view_if_needed(); pg.locator('#filing .start').tap(); pg.wait_for_timeout(600)
    pg.locator('#filing').screenshot(path='mobile-game2.png')
    pg.evaluate('()=>scrollTo(0,0)'); pg.wait_for_timeout(500); pg.screenshot(path='mobile-full.png', full_page=True)
    print('mobile overflow', state(pg)['overflow'], 'errors', errs)
    pg.set_viewport_size({'width': 320, 'height': 700}); pg.wait_for_timeout(300); print('320px overflow', state(pg)['overflow'])

    ctx = b.new_context(java_script_enabled=False, viewport={'width': 1280, 'height': 860}); pg = ctx.new_page(); pg.goto(URL)
    print('no-js panels', sum(pg.locator(f'#panel-{i}').is_visible() for i in range(3)), 'games hidden', not pg.locator('#games').is_visible(), 'motion btn hidden', not pg.locator('.motion').is_visible(), 'cabinet drawn', pg.locator('.rack polygon').count() > 10)
    b.close()

print('--- regression checks')
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg, errs = page(b, viewport={'width': 1280, 'height': 860})
    pg.locator('#whowrote').scroll_into_view_if_needed(); pg.click('#whowrote .start'); pg.click('#whowrote [data-ai]')
    pg.click('#whowrote .modes button >> nth=1')
    print('switching mode mid-round resets:', pg.inner_text('#whowrote .round'), '| start shown', pg.is_visible('#whowrote .start'), '| answer buttons hidden', not pg.is_visible('#whowrote [data-ai]'))
    pg.locator('#whowrote').focus(); pg.keyboard.press('a'); print('keys ignored before start:', pg.inner_text('#whowrote .round'), errs)
    b.close()

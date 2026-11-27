(function () {
  'use strict';
  var doc = document.documentElement;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function load(key) { try { return Number(localStorage.getItem(key)) || 0; } catch (e) { return 0; } }
  function save(key, v) { try { localStorage.setItem(key, String(v)); } catch (e) {} }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  doc.classList.add('js');
  $$('[data-needs-js]').forEach(function (el) { el.hidden = false; });

  /* ---------- motion switch ---------- */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = reduce.matches;
  var motionButton = $('.motion');
  var motionListeners = [];
  function setStill(v) {
    still = v;
    doc.classList.toggle('still', v);
    motionButton.textContent = v ? 'Turn motion on' : 'Pause motion';
    motionListeners.forEach(function (f) { f(); });
  }
  motionButton.addEventListener('click', function () { setStill(!still); });
  if (reduce.addEventListener) reduce.addEventListener('change', function () { setStill(reduce.matches); });

  /* ---------- the cabinet, redrawn as drawers move ---------- */
  var CFG = JSON.parse($('#cabinet-data').textContent);
  var svg = $('.rack svg');
  var C = 0.8660254, O = CFG.O, W = CFG.W, D = CFG.D, DH = CFG.DH, GAP = CFG.GAP, PULL = CFG.PULL;
  var H = 3 * DH + 4 * GAP, col = CFG.colors;
  var pulls = [0, 0, 0], speed = [0, 0, 0], selected = 0, hovered = -1, cabinetFrame = 0, booted = false;

  function P(x, y, z) { return [O[0] + (x - y) * C, O[1] + (x + y) * 0.5 - z + H]; }
  function poly(pts, fill, stroke) {
    var s = pts.map(function (p) { var q = P(p[0], p[1], p[2]); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
    return '<polygon points="' + s + '" fill="' + fill + '" stroke="' + (stroke || col.edge) + '" stroke-width="1.3" stroke-linejoin="round"/>';
  }
  function zof(i) { return GAP + (2 - i) * (DH + GAP); }
  function front(y, i) {
    var on = i === selected, z = zof(i), x0 = 12, x1 = W - 12;
    var out = poly([[x0, y, z], [x1, y, z], [x1, y, z + DH], [x0, y, z + DH]], on ? col.green : col.left) +
      poly([[x0 + 100, y, z + 15], [x1 - 100, y, z + 15], [x1 - 100, y, z + 25], [x0 + 100, y, z + 25]], on ? col.deep : col.hole, on ? col.deep : col.hole);
    if (on) {
      var q = P(W / 2, y, z + 41);
      out += '<text text-anchor="middle" transform="matrix(' + C + ',0.5,0,1,' + q[0].toFixed(1) + ',' + q[1].toFixed(1) + ')" font-size="23" font-weight="700" fill="' + col.deep + '">' + CFG.labels[i] + '</text>';
    }
    return out;
  }
  function drawer(i) {
    var pull = Math.max(0, pulls[i]), z = zof(i), x0 = 12, x1 = W - 12, y0 = D, y1 = D + pull;
    if (pull < 0.6) return '<g class="drawer" data-i="' + i + '">' + front(D, i) + '</g>';
    var out = poly([[x0, y0, z], [x1, y0, z], [x1, y0, z + DH], [x0, y0, z + DH]], col.hole, col.hole) +
      poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], col.hole) +
      poly([[x0, y0, z], [x0, y1, z], [x0, y1, z + DH - 14], [x0, y0, z + DH - 14]], col.left);
    if (i === selected) {
      for (var k = 0, yy = D + 20; yy < y1 - 6 && k < 3; k++, yy += 20) {
        var rise = Math.min(1.12, Math.max(0, (pull - 24 - k * 14) / (PULL - 52)));
        var top = z + 8 + (DH - 14) * rise, tab = x0 + 28 + k * 56, fill = k === 1 ? col.green : col.ink;
        out += poly([[x0 + 14, yy, z + 8], [x1 - 14, yy, z + 8], [x1 - 14, yy, top], [x0 + 14, yy, top]], fill, col.deep) +
          poly([[tab, yy, top], [tab + 44, yy, top], [tab + 44, yy, top + 12 * rise], [tab, yy, top + 12 * rise]], fill, col.deep);
      }
    }
    out += poly([[x1, y0, z], [x1, y1, z], [x1, y1, z + DH - 14], [x1, y0, z + DH - 14]], col.right) + front(y1, i);
    return '<g class="drawer" data-i="' + i + '">' + out + '</g>';
  }
  var body = (function () {
    var out = poly([[0, D, 0], [W, D, 0], [W, D, H], [0, D, H]], col.right) +
      poly([[W, 0, 0], [W, D, 0], [W, D, H], [W, 0, H]], col.right) +
      poly([[0, 0, H], [W, 0, H], [W, D, H], [0, D, H]], col.top);
    for (var k = 0; k < 7; k++) {
      var y = 34 + k * 17, a = P(W, y, H - 46), b = P(W, y, H - 20);
      out += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + col.edge + '" stroke-width="2"/>';
    }
    return out;
  })();
  function paint() {
    var order = [2, 1, 0].sort(function (a, b) { return pulls[a] - pulls[b]; });
    svg.innerHTML = body + order.map(drawer).join('');
  }
  function target(i) { return !booted ? 0 : i === selected ? PULL : i === hovered ? 14 : 0; }
  function stepCabinet() {
    cabinetFrame = 0;
    var moving = false;
    for (var i = 0; i < 3; i++) {
      var t = target(i);
      if (still) { pulls[i] = t; speed[i] = 0; continue; }
      speed[i] = (speed[i] + (t - pulls[i]) * 0.11) * 0.74;
      pulls[i] += speed[i];
      if (Math.abs(speed[i]) > 0.05 || Math.abs(t - pulls[i]) > 0.1) moving = true;
      else { pulls[i] = t; speed[i] = 0; }
    }
    paint();
    if (moving) moveCabinet();
  }
  function moveCabinet() { if (!cabinetFrame) cabinetFrame = requestAnimationFrame(stepCabinet); }
  function drawerAt(e) { var d = e.target.closest ? e.target.closest('.drawer') : null; return d ? Number(d.getAttribute('data-i')) : -1; }
  /* pointerdown is used because the drawing is repainted between press and release */
  svg.addEventListener('pointerdown', function (e) { var i = drawerAt(e); if (i >= 0) openDrawer(i); });
  svg.addEventListener('pointermove', function (e) { var i = drawerAt(e); if (i !== hovered) { hovered = i; moveCabinet(); } });
  svg.addEventListener('pointerleave', function () { hovered = -1; moveCabinet(); });

  /* ---------- tabs and what moves inside each panel ---------- */
  var tabs = $$('.tabs [role="tab"]');
  var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
  panels.forEach(function (p) { p.setAttribute('role', 'tabpanel'); });

  function countUp(el) {
    var end = Number(el.getAttribute('data-count')), dec = Number(el.getAttribute('data-dec') || 0), t0 = 0;
    if (still) { el.textContent = end.toFixed(dec); return; }
    (function tick(now) {
      if (!t0) t0 = now || performance.now();
      var p = Math.min(1, ((now || performance.now()) - t0) / 900);
      el.textContent = (end * (1 - Math.pow(1 - p, 3))).toFixed(dec);
      if (p < 1 && !still) requestAnimationFrame(tick); else el.textContent = end.toFixed(dec);
    })();
  }
  function openDrawer(i) {
    selected = i; booted = true;
    tabs.forEach(function (t, k) {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
    $$('[data-count]', panels[i]).forEach(countUp);
    var stamp = $('.stamp', panels[i]);
    if (stamp) { stamp.classList.remove('hit'); void stamp.offsetWidth; stamp.classList.add('hit'); }
    moveCabinet();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { openDrawer(i); });
    t.addEventListener('keydown', function (e) {
      var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      var next = (i + step + tabs.length) % tabs.length;
      openDrawer(next);
      tabs[next].focus();
    });
  });
  panels.forEach(function (p, k) { p.hidden = k !== 0; });
  paint();
  setTimeout(function () { if (!booted) openDrawer(0); }, 450);

  /* the factory loop: one job travelling round the four steps */
  var loopOrder = ['.a', '.ab', '.b', '.bc', '.c', '.cd', '.d', '.da'], loopAt = 0;
  function loopTick() {
    var loop = $('.loop');
    if (still || document.hidden || panels[0].hidden) return;
    $$('li', loop).forEach(function (li) { li.classList.remove('on'); });
    $(loopOrder[loopAt], loop).classList.add('on');
    loopAt = (loopAt + 1) % loopOrder.length;
  }
  setInterval(loopTick, 750);
  motionListeners.push(function () { if (still) $$('.loop li').forEach(function (li) { li.classList.remove('on'); }); moveCabinet(); });

  /* numbers further down count up the first time they are seen */
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { countUp(en.target); seen.unobserve(en.target); } });
    }, { threshold: 0.6 });
    $$('footer [data-count]').forEach(function (el) { seen.observe(el); });
  }

  /* ---------- game: file it ---------- */
  var KINDS = ['Skills', 'MCP servers', 'Hooks', 'Prompts'];
  var RESOURCES = [
    [0, 'A SKILL.md with your team’s steps for writing release notes'],
    [0, 'A folder of instructions and scripts for reviewing a pull request'],
    [0, 'Know-how an agent loads only when it has to write a migration'],
    [1, 'Lets an agent query your Postgres database through tools'],
    [1, 'Exposes Jira tickets to agents over the Model Context Protocol'],
    [1, 'Offers a search_docs tool to any compatible client'],
    [2, 'A script that runs before every tool call and blocks rm -rf'],
    [2, 'Runs the formatter each time the agent edits a file'],
    [2, 'Saves a log automatically when the agent stops'],
    [3, 'A saved template: summarize this diff for [audience]'],
    [3, 'Reusable wording for asking to triage a bug, with blanks to fill in'],
    [3, 'A one-message template for drafting a standup update']
  ];
  (function () {
    var root = $('#filing'), card = $('.slip', root), text = $('.slip-text', root), say = $('.verdict', root);
    var start = $('.start', root), bins = $$('.bin', root);
    var deck = [], current = null, right = 0, done = 0, t0 = 0, clock = 0, busy = true;
    function hud() { $('.filed', root).textContent = done + ' of ' + RESOURCES.length; $('.correct', root).textContent = right; }
    function seconds() { return Math.round((Date.now() - t0) / 1000); }
    function enable(on) { bins.forEach(function (b) { b.disabled = !on; }); }
    function next() {
      bins.forEach(function (b) { b.classList.remove('open', 'wrong'); });
      if (!deck.length) { finish(); return; }
      current = deck.pop(); busy = false;
      text.textContent = current[1];
      card.style.transform = ''; card.classList.remove('gone'); void card.offsetWidth; card.classList.add('dealt');
      enable(true);
    }
    function finish() {
      clearInterval(clock); current = null; busy = true; enable(false);
      var took = seconds();
      card.style.transform = '';
      text.textContent = 'All filed. ' + right + ' of ' + RESOURCES.length + ' correct in ' + took + ' seconds.';
      card.classList.remove('gone');
      start.hidden = false; start.textContent = 'Play again';
    }
    function file(i) {
      if (busy || !current) return;
      busy = true; enable(false); done += 1;
      var ok = i === current[0];
      if (ok) right += 1;
      say.textContent = ok ? 'Filed under ' + KINDS[i] + '.' : 'That one belongs in ' + KINDS[current[0]] + '.';
      bins[current[0]].classList.add('open');
      if (!ok) bins[i].classList.add('wrong');
      var a = card.getBoundingClientRect(), b = bins[current[0]].getBoundingClientRect();
      card.classList.remove('dealt'); card.classList.add('gone');
      card.style.transform = 'translate(' + (b.left + b.width / 2 - a.left - a.width / 2) + 'px,' + (b.top + 12 - a.top - a.height / 2) + 'px) scale(.12)';
      hud();
      setTimeout(next, ok ? 750 : 1700);
    }
    start.addEventListener('click', function () {
      deck = shuffle(RESOURCES.slice()); right = 0; done = 0; t0 = Date.now(); say.textContent = '';
      start.hidden = true; hud();
      clearInterval(clock);
      clock = setInterval(function () { $('.clock', root).textContent = seconds() + 's'; }, 250);
      $('.clock', root).textContent = '0s';
      next(); root.focus({ preventScroll: true });
    });
    bins.forEach(function (b, i) { b.addEventListener('click', function () { file(i); }); });
    root.addEventListener('keydown', function (e) {
      var i = ['1', '2', '3', '4'].indexOf(e.key);
      if (i >= 0) { e.preventDefault(); file(i); }
    });
    enable(false); hud();
  })();

  /* ---------- game: human or AI ---------- */
  /* All samples were written for this game. The "ai" ones use the habits AI output falls into. */
  var POSTS = [
    { ai: true, name: 'Brandon Hale', handle: 'brandonhale_', time: '2h', stats: '84 replies  312 reposts  2.1k likes',
      text: 'Most founders don’t have a product problem.\n\nThey have a distribution problem.\n\nBuild less. Ship more. Talk to users.',
      why: '“Don’t have X, they have Y”, then three tiny orders in a row. It sounds wise and tells you nothing you could act on.' },
    { ai: true, name: 'Maya Reyes', handle: 'mayabuilds', time: '5h', stats: '41 replies  97 reposts  860 likes',
      text: 'I’ve been using AI coding agents for ~3 weeks.\n\nHonest take: it’s not a tool, it’s a teammate.\n\nOutput is up ~4x. Bugs are down ~60%. I genuinely can’t go back.',
      why: 'Numbers with a ~ that nobody measured, “Honest take”, “not a tool, it’s a teammate” and “genuinely”. No project, no repo, nothing you could check.' },
    { ai: true, name: 'Growth Notes', handle: 'growthnotes', time: '1d', stats: '19 replies  540 reposts  3.4k likes',
      text: '🧵 I analyzed 500 landing pages so you don’t have to.\n\nHere’s what actually converts (and what doesn’t):',
      card: ['The anatomy of a high-converting landing page', 'A breakdown of the patterns that separate the top 1% from the rest.'],
      why: '“So you don’t have to”, a thread emoji, and an image with a bold title over grey subtext that could sit under any post.' },
    { ai: true, name: 'Kyle Mercer', handle: 'kylemercer', time: '3h', stats: '62 replies  88 reposts  1.4k likes',
      text: 'To be completely transparent: I almost didn’t post this.\n\nBut vulnerability is a strength, not a weakness.\n\nSo here it is. Raw. Unfiltered. Real.',
      why: 'It announces its own honesty, says “X, not Y”, and ends on three one-word sentences. It never says what happened.' },
    { ai: true, name: 'Lumen', handle: 'lumenhq', time: '6h', stats: '12 replies  45 reposts  390 likes',
      text: 'Excited to share something we’ve been working on 👀\n\nIt changes everything about how teams work.\n\nMore soon.',
      card: ['Introducing Lumen', 'A new way to think about work. Built for what’s next.'],
      why: '“Changes everything”, an emoji and a card with grey subtext. You get to the end and still don’t know what Lumen does.' },
    { ai: true, name: 'Jason Ward', handle: 'jwardtech', time: '8h', stats: '230 replies  1.1k reposts  9.8k likes',
      text: 'AI won’t replace developers.\n\nDevelopers who use AI will replace developers who don’t.\n\nRead that again.',
      why: 'An old line with “AI” swapped in, then “Read that again.” Built for reposts.' },
    { ai: false, name: 'tessa', handle: 'tessa_codes', time: '14m', stats: '3 replies  1 repost  22 likes',
      text: 'spent 40 min debugging why my cron didn’t run. it was set to UTC. I live in SF. that’s the post',
      why: 'A specific mistake, how long it took, where they live and no lesson attached.' },
    { ai: false, name: 'Marcus O', handle: 'marcuso', time: '1h', stats: '9 replies  4 reposts  71 likes',
      text: 'our SoMa office coffee machine now wants a firmware update before it’ll make coffee. it’s 9:14am',
      why: 'An exact time and a small complaint. People post annoyances. AI posts lessons.' },
    { ai: false, name: 'Dan Kowalski', handle: 'dankow', time: '4h', stats: '6 replies  2 reposts  38 likes',
      text: 'Shipped the CSV export people kept asking for. It’s in Settings > Data. If your file has more than 50k rows it’ll email you a link instead, sorry, working on it',
      why: 'Where the feature is, what breaks past 50k rows and an apology. It’s written for users who’ll go try it.' },
    { ai: false, name: 'Rachel', handle: 'rachel_inthemission', time: '2h', stats: '17 replies  3 reposts  12 likes',
      text: 'anyone in the Mission figured out how to get PG&E to fix a wrong meter reading? third month of being billed for my neighbor’s space heater',
      why: 'A neighborhood, a utility, a specific grievance and a question to strangers. It wants an answer, not likes.' },
    { ai: false, name: 'Leo Park', handle: 'leopark', time: '1d', stats: '5 replies  2 reposts  54 likes',
      text: 'Slides from Saturday’s talk are in the reply. The demo died halfway through because the venue wifi blocked port 5432, which in hindsight is fair',
      why: 'A broken demo, the exact port and a dry joke at their own expense.' }
  ];
  var SITES = [
    { ai: true, url: 'flowbase.app',
      html: '<div class="m m-a"><div class="m-nav"><b>Flowbase</b><span>Features</span><span>Pricing</span><span>Blog</span><i class="m-btn">Sign up</i></div>' +
        '<span class="m-pill">✨ Now powered by AI</span><h4>Supercharge your <em class="m-grad">workflow</em></h4>' +
        '<p>Unlock seamless productivity with intelligent automation built for modern teams.</p><i class="m-btn">Get Started</i> <i class="m-btn ghost">Learn more</i>' +
        '<div class="m-cards"><div><s>⚡</s><b>Lightning fast</b><p>Blazing performance at any scale.</p></div><div><s>🔒</s><b>Secure by default</b><p>Enterprise-grade protection.</p></div><div><s>🚀</s><b>Built to scale</b><p>Grows with your team.</p></div></div></div>',
      why: 'A pill badge with a sparkle, a gradient on one word, “Get Started” and three matching cards with emoji icons. You could swap in any product name.' },
    { ai: true, url: 'nimbuspay.io',
      html: '<div class="m m-b"><div class="m-nav"><b>Nimbus</b><span>Product</span><span>Company</span><i class="m-btn">Request a demo</i></div>' +
        '<div class="m-glass"><h4>The future of payments, reimagined.</h4><p>Next-generation infrastructure that empowers businesses to move money effortlessly.</p><i class="m-btn">Request a demo</i></div>' +
        '<div class="m-stats"><span><b>10k+</b> teams</span><span><b>99.9%</b> uptime</span><span><b>24/7</b> support</span></div></div>',
      why: 'Near-black with a purple glow, a frosted glass panel, “reimagined”, a stat row and “Request a demo”. It never says what the product does.' },
    { ai: true, url: 'quillo.ai',
      html: '<div class="m m-c"><div class="m-nav"><b>Quillo</b><span>Features</span><span>Pricing</span><i class="m-btn">Try free</i></div>' +
        '<h4>Write faster. Think <em>clearer.</em></h4><p>Your all-in-one AI writing companion.</p>' +
        '<div class="m-bento"><div class="t1"><b>AI summaries</b><p>Turn hours of notes into key takeaways.</p></div><div class="t2"><b>Smart tags</b></div><div class="t3"><b>Real-time sync</b></div><div class="t4"><b>Built for teams</b><p>Collaborate without limits.</p></div></div></div>',
      why: 'A bento grid in pastel gradients and one serif italic word in a sans headline. AI page builders reach for both.' },
    { ai: true, url: 'jordan.design',
      html: '<div class="m m-d"><div class="m-avatar"><i></i></div><p class="m-hi">Hey, I’m Jordan 👋</p>' +
        '<h4>I craft <em class="m-grad">delightful</em> digital experiences</h4>' +
        '<div class="m-skills"><span>React</span><span>Figma</span><span>Next.js</span><span>Tailwind</span></div>' +
        '<i class="m-btn">Let’s build something amazing together →</i></div>',
      why: 'A waving emoji, a gradient avatar, “craft delightful digital experiences” and skill pills. Nothing in it is about Jordan.' },
    { ai: false, url: 'marigoldbakery.com',
      html: '<div class="m m-e"><div class="m-e-top"><h4>Marigold Bakery</h4><span>Valencia Street, Mission District</span></div>' +
        '<p class="m-e-note">Closed 12 to 15 June for a family wedding. Back on the 16th.</p>' +
        '<div class="m-e-cols"><div><h5>Hours</h5><p>Tuesday to Saturday, 7am to 2pm<br>Sunday, 8am to noon<br>Closed Mondays</p></div>' +
        '<div><h5>Bread today</h5><p>Sourdough (gone by 11)<br>Seeded rye<br>Cardamom buns, Saturdays only</p></div></div>' +
        '<p class="m-e-foot">We don’t take orders over the phone, sorry. Come in and say hi.</p></div>',
      why: 'A family wedding, bread that sells out by 11 and no phone orders. A person who runs the place wrote this for regulars.' },
    { ai: false, url: 'nora.blog',
      html: '<div class="m m-f"><div class="m-f-top"><b>Nora’s notes</b><span>RSS | About</span></div>' +
        '<p>I write here when something breaks and I manage to fix it.</p><ul>' +
        '<li><span>2026-10-02</span><u>Fixing the rear hub on my 2009 Surly</u></li>' +
        '<li><span>2026-08-19</span><u>What I got wrong about sourdough starters</u></li>' +
        '<li><span>2026-05-03</span><u>A week without Wi-Fi, mostly fine</u></li>' +
        '<li><span>2025-12-28</span><u>Moving my photos off Google, part 2</u></li></ul></div>',
      why: 'Default blue links, dates and oddly specific titles. Someone made it for themselves and didn’t try to sell anything.' },
    { ai: false, url: 'foglinecycles.com',
      html: '<div class="m m-g"><div class="m-g-top"><h4>FOGLINE CYCLE WORKS</h4><p>Since 1987. Across from the old post office on 24th Street.</p></div>' +
        '<table><tr><td>Flat fix</td><td>$15</td></tr><tr><td>Brake adjust</td><td>$25</td></tr><tr><td>Chain replace</td><td>from $45</td></tr><tr><td>Full tune-up</td><td>$95</td></tr></table>' +
        '<p class="m-g-red">Closed Sundays. Kids’ bikes fixed while you wait.</p></div>',
      why: 'Plain prices, a landmark instead of a map and “fixed while you wait”. It answers what customers ask, and it doesn’t care about looking modern.' },
    { ai: false, url: 'coachhouse.pub/openmic',
      html: '<div class="m m-h"><h4>Open mic at The Coach House, Clement Street</h4><p>Thursdays, 8pm. Free.</p><ul>' +
        '<li><b>4 Dec</b> Covers only night</li><li><b>11 Dec</b> Normal night</li><li><b>18 Dec</b> No show, staff party</li></ul>' +
        '<p>Sign-up sheet goes up at 7. Two songs each. Bring your own strings, we’ve run out.</p></div>',
      why: 'House rules like “two songs each” and “we’ve run out” of strings. Someone who runs the night wrote that.' }
  ];
  (function () {
    var root = $('#whowrote'), box = $('.sample', root), say = $('.verdict', root), modes = $$('.modes button', root);
    var start = $('.start', root), human = $('[data-human]', root), ai = $('[data-ai]', root), nextB = $('.next', root);
    var SETS = [POSTS, SITES], KEYS = ['sr-whowrote-posts-best', 'sr-whowrote-sites-best'];
    var best = [load(KEYS[0]), load(KEYS[1])];
    var mode = 0, deck = [], cur = null, round = 0, right = 0, state = 'idle';
    var INTRO = [
      ['Eleven posts from your feed', 'Some read like a person typed them. Some read like AI on autopilot. All of them, and the accounts, were made up for this game.'],
      ['Eight homepages, shrunk down', 'Some look like a person made them for a reason. Others look like an AI page builder’s defaults. All of them were made for this game.']
    ];
    function hud() {
      $('.round', root).textContent = round + ' of ' + SETS[mode].length;
      $('.correct', root).textContent = right;
      $('.best', root).textContent = best[mode];
    }
    function show(which) {
      human.hidden = ai.hidden = which !== 'ask';
      human.disabled = ai.disabled = state !== 'asking';
      start.hidden = which !== 'start';
      nextB.hidden = state !== 'answered';
    }
    function card(title, text) {
      box.className = 'sample opener';
      box.innerHTML = '<div class="quote"><p class="quote-title"></p><p></p></div>';
      $('.quote-title', box).textContent = title;
      $('.quote p+p', box).textContent = text;
    }
    function deal() { box.classList.remove('dealt'); void box.offsetWidth; box.classList.add('dealt'); }
    function idle() {
      state = 'idle'; round = 0; right = 0; say.textContent = '';
      card(INTRO[mode][0], INTRO[mode][1]);
      start.textContent = mode ? 'Start the websites' : 'Start the posts';
      show('start'); hud();
    }
    function next() {
      if (!deck.length) { finish(); return; }
      cur = deck.pop(); round += 1; state = 'asking'; say.textContent = '';
      if (mode === 0) {
        box.className = 'sample';
        box.innerHTML = '<div class="post"><div class="post-head"><i aria-hidden="true"></i><b></b><span></span></div><p class="post-text"></p>' +
          (cur.card ? '<div class="post-card"><b></b><span></span></div>' : '') + '<p class="post-stats"></p></div><p class="mark" aria-hidden="true"></p>';
        $('.post-head b', box).textContent = cur.name;
        $('.post-head span', box).textContent = '@' + cur.handle + ' \u00b7 ' + cur.time;
        $('.post-head i', box).textContent = cur.name.charAt(0).toUpperCase();
        $('.post-text', box).textContent = cur.text;
        $('.post-stats', box).textContent = cur.stats;
        if (cur.card) { $('.post-card b', box).textContent = cur.card[0]; $('.post-card span', box).textContent = cur.card[1]; }
      } else {
        box.className = 'sample';
        box.innerHTML = '<div class="browser"><div class="bar" aria-hidden="true"><i></i><i></i><i></i><span></span></div>' +
          '<div class="screen">' + cur.html + '</div></div><p class="mark" aria-hidden="true"></p>';
        $('.bar span', box).textContent = cur.url;
      }
      deal(); show('ask'); hud();
    }
    function answer(saysAI) {
      if (state !== 'asking') return;
      state = 'answered';
      var ok = saysAI === cur.ai;
      if (ok) right += 1;
      if (right > best[mode]) { best[mode] = right; save(KEYS[mode], right); }
      $('.mark', box).textContent = cur.ai ? 'AI' : 'Person';
      box.classList.add(cur.ai ? 'is-ai' : 'is-person');
      say.textContent = (ok ? 'Right, ' : 'Not quite, ') + (cur.ai ? 'it\u2019s AI. ' : 'it\u2019s a person. ') + cur.why;
      nextB.textContent = deck.length ? 'Next sample' : 'See your score';
      show('ask'); hud();
      nextB.focus({ preventScroll: true });
    }
    function finish() {
      state = 'idle';
      var n = SETS[mode].length, r = right / n;
      var rank = r >= 0.9 ? 'You’d catch slop in code review.' : r >= 0.6 ? 'Good eye. A few got past you.' : 'The slop fooled you this time. Look for the tells and try again.';
      card('You got ' + right + ' of ' + n + '.', rank);
      say.textContent = '';
      start.textContent = 'Play again';
      show('start'); deal();
      start.focus({ preventScroll: true });
    }
    start.addEventListener('click', function () {
      deck = shuffle(SETS[mode].slice()); round = 0; right = 0;
      next(); root.focus({ preventScroll: true });
    });
    human.addEventListener('click', function () { answer(false); });
    ai.addEventListener('click', function () { answer(true); });
    nextB.addEventListener('click', function () { state = 'between'; next(); root.focus({ preventScroll: true }); });
    modes.forEach(function (b, i) {
      b.addEventListener('click', function () {
        mode = i;
        modes.forEach(function (m, k) { m.setAttribute('aria-pressed', String(k === i)); });
        idle();
      });
    });
    root.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key.toLowerCase();
      if (k === 'h' || k === 'a') { if (state === 'asking') { e.preventDefault(); answer(k === 'a'); } }
    });
    idle();
  })();

  setStill(still);
})();

/* Trachtenberg Math Quest — game logic. No accounts, no tracking, no ads. */
(function () {
  'use strict';
  const T = window.Trachtenberg;
  const app = document.getElementById('app');
  const KEY = 'trachtenberg-quest-v1';

  const LEVELS = [
    { m: 11, color: '#5B4BF5', c2: '#7A6BFF', digits: [2, 3], ex: 352, tag: 'The neighbor rule' },
    { m: 12, color: '#FF5C8A', c2: '#FF86A8', digits: [2, 3], ex: 316, tag: 'Double + neighbor' },
    { m: 6, color: '#14B8A6', c2: '#3FE0C8', digits: [3, 3], ex: 358, tag: 'Half the neighbor' },
    { m: 7, color: '#FF8A3D', c2: '#FFB070', digits: [3, 4], ex: 413, tag: 'Double, half + odd' },
    { m: 5, color: '#3DB8FF', c2: '#7ED0FF', digits: [3, 4], ex: 746, tag: 'Half + odd, no carry' },
    { m: 9, color: '#8B5CF6', c2: '#B18CFF', digits: [3, 4], ex: 384, tag: 'Advanced: start from 10 and 9', adv: true },
    { m: 8, color: '#E0457B', c2: '#FF7AA6', digits: [3, 4], ex: 215, tag: 'Advanced: double the subtraction', adv: true },
  ];
  const PRACTICE_ROUNDS = 5;
  const CHALLENGE_SECONDS = 60;

  /* ---------- storage ---------- */
  const fresh = () => ({ points: 0, bestStreak: 0, levels: {} });
  let state = load();
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return Object.assign(fresh(), s); } catch (e) {}
    return fresh();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} updateStats(); }
  function L(m) {
    if (!state.levels[m]) state.levels[m] = {};
    const l = state.levels[m];
    if (typeof l.challengeBest !== 'number') l.challengeBest = 0;
    if (typeof l.practiceBest !== 'number') l.practiceBest = 0;
    return l;
  }
  function stars(m) { const l = L(m); return (l.learn ? 1 : 0) + (l.practice ? 1 : 0) + (l.challengeBest >= 5 ? 1 : 0); }
  function unlocked(i) { return i === 0 || L(LEVELS[i - 1].m).practice; }
  function totalStars() { return LEVELS.reduce((a, l) => a + stars(l.m), 0); }
  function updateStats() {
    document.getElementById('stat-points').textContent = state.points;
    document.getElementById('stat-stars').textContent = totalStars();
  }

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const levelByM = (m) => LEVELS.find((l) => l.m === m);
  const levelIndex = (m) => LEVELS.findIndex((l) => l.m === m);
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function randomNumber(level, avoid) {
    const d = level.digits[randInt(0, level.digits.length - 1)];
    let n;
    do { n = randInt(Math.pow(10, d - 1), Math.pow(10, d) - 1); } while (n === avoid || n % 10 === 0 && Math.random() < 0.7);
    return n;
  }
  function starsHtml(n, cls) {
    let s = '<span class="stars ' + (cls || '') + '" aria-label="' + n + ' of 3 stars">';
    for (let i = 0; i < 3; i++) s += '<i class="' + (i < n ? 'on' : '') + '">★</i>';
    return s + '</span>';
  }
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function celebrate() {
    const box = document.getElementById('celebrate');
    box.innerHTML = '';
    const colors = ['#FFD23F', '#FF5C8A', '#5B4BF5', '#14C8B0', '#FF8A3D', '#3DB8FF'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = 2.2 + Math.random() * 1.8 + 's';
      c.style.animationDelay = Math.random() * 0.6 + 's';
      if (i % 3 === 0) c.style.borderRadius = '50%';
      box.appendChild(c);
    }
    setTimeout(() => { box.innerHTML = ''; }, 5000);
  }

  /* ---------- board rendering ---------- */
  /* opts: { showPad, step (step object or null), finished, answerShown: Set of step indices whose written digits are shown,
             activeStep: step whose answer cells are active, wrong: bool, carries: map index-> 'show'|'used' } */
  function boardHtml(sol, opts) {
    const padded = sol.padded;
    const cols = padded.length;
    const stepByIndex = {};
    sol.steps.forEach((s) => { stepByIndex[s.index] = s; });
    const cur = opts.step;
    let h = '<div class="board' + (opts.steady ? ' steady' : '') + '" style="--cols:' + cols + '">';
    // carries row: carry produced by step at index i moves to column i-1
    h += '<div class="rowlbl">carry</div>';
    for (let i = 0; i < cols; i++) {
      const producer = stepByIndex[i + 1];
      const st = producer && opts.carries && opts.carries[i + 1];
      h += '<div class="carry-cell ' + (st && producer.carryOut > 0 ? st : '') + '" data-carry-from="' + (i + 1) + '">' + (producer && producer.carryOut > 0 ? producer.carryOut : '') + '</div>';
    }
    // digits row
    h += '<div class="rowlbl multlbl">× ' + sol.multiplier + '</div>';
    for (let i = 0; i < cols; i++) {
      let cls = 'dcell';
      if (i === 0) cls += ' pad' + (opts.showPad ? ' appear' : '');
      if (cur && cur.index === i) cls += ' cur';
      if (cur && !cur.front && !cur.last && cur.index + 1 === i && usesNeighbor(sol.multiplier)) cls += ' nb';
      if (cur && cur.front && i === 1 && sol.multiplier !== 9 && sol.multiplier !== 8) cls += ' nb';
      if (cur && cur.front && i === 1 && (sol.multiplier === 9 || sol.multiplier === 8)) cls += ' nb';
      const label = cur && cur.index === i ? (i === 0 ? 'front 0' : 'digit') : (cls.includes(' nb') ? (cur.front ? 'first digit' : 'neighbor') : '');
      const txt = i === 0 ? (opts.showPad ? '0' : '') : padded[i];
      h += '<div class="' + cls + '" data-col="' + i + '">' + txt + (label ? '<span class="lbl">' + label + '</span>' : '') + '</div>';
    }
    h += '<div class="divider"></div>';
    // answer row: columns 0..cols-1. Step at index i writes into column i, except the front step may write 2 digits into column 0 (shown together).
    h += '<div class="rowlbl"></div>';
    for (let i = 0; i < cols; i++) {
      const s = stepByIndex[i];
      const shown = opts.answerShown && opts.answerShown.has(i);
      let cls = 'acell';
      let txt = '';
      if (shown) {
        if (s.written === '') { cls += ' ghost-zero'; txt = ''; }
        else { cls += ' filled'; txt = s.written.length > 1 ? '<small class="two">' + s.written + '</small>' : s.written; }
      } else if (opts.activeStep && opts.activeStep.index === i) {
        cls += opts.wrong ? ' wrong' : ' active';
        txt = '?';
      }
      h += '<div class="' + cls + '" data-ans="' + i + '">' + txt + '</div>';
    }
    h += '</div>';
    return h;
  }
  function usesNeighbor() { return true; }

  function formulaHtml(s, opts) {
    opts = opts || {};
    let h = '<div class="formula">';
    s.parts.forEach((p, k) => {
      h += '<span class="tok ' + (p.op ? 'op' : '') + '" style="animation-delay:' + (k * 0.12) + 's">' + esc(p.t) + (p.l ? '<small>' + esc(p.l) + '</small>' : '<small>&nbsp;</small>') + '</span>';
    });
    if (s.carryIn > 0) {
      h += '<span class="tok op" style="animation-delay:' + (s.parts.length * 0.12) + 's">+<small>&nbsp;</small></span>';
      h += '<span class="tok carrytok" style="animation-delay:' + ((s.parts.length + 1) * 0.12) + 's">' + s.carryIn + '<small>carry</small></span>';
    }
    h += '<span class="tok op" style="animation-delay:' + ((s.parts.length + 2) * 0.12) + 's">=<small>&nbsp;</small></span>';
    h += '<span class="tok res" style="animation-delay:' + ((s.parts.length + 3) * 0.12) + 's">' + s.total + '<small>&nbsp;</small></span>';
    h += '</div>';
    return h;
  }

  function stepNote(sol, s) {
    const m = sol.multiplier;
    let where;
    if (s.front) where = 'Under the 0 in front';
    else if (s.last) where = 'Start with the last digit, ' + s.digit;
    else where = 'Under the digit ' + s.digit;
    let write;
    if (s.front) {
      write = s.written === '' ? 'The total is 0, so there is no extra digit to write.' : 'At the front we write the <span class="write">whole total: ' + s.written + '</span>.';
    } else if (s.total >= 10) {
      write = 'The total is ' + s.total + ': write <span class="write">' + s.written + '</span> and carry <span class="write">' + s.carryOut + '</span> to the next step on the left.';
    } else {
      write = 'Write <span class="write">' + s.written + '</span>. Nothing to carry.';
    }
    return '<b>' + where + '.</b> ' + write;
  }

  function stepHeading(sol, s, k, total) {
    return 'Step ' + (k + 1) + ' of ' + total;
  }

  /* intro phases for learn: 0 problem, 1 pad zero, 2 direction, 3... steps, end */
  /* ================================================================ */
  /* ROUTER */
  let cleanup = null;
  function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    document.getElementById('celebrate').innerHTML = '';
    const hash = location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (parts[0] === 'map') return renderMap();
    if (parts[0] === 'parents') return renderParents();
    if (parts[0] === 'level' && parts[1]) {
      const m = Number(parts[1]);
      const idx = levelIndex(m);
      if (idx < 0) return renderHome();
      if (!unlocked(idx)) { toast('Finish Practice on the level before to unlock this one!'); location.hash = '#/map'; return; }
      if (parts[2] === 'learn') return renderLearn(m);
      if (parts[2] === 'practice') return renderPractice(m);
      if (parts[2] === 'challenge') return renderChallenge(m);
      return renderLevel(m);
    }
    return renderHome();
  }
  window.addEventListener('hashchange', route);

  /* ================================================================ */
  function mascotSvg() {
    return '<svg class="mascot" viewBox="0 0 320 300" role="img" aria-label="A friendly calculator mascot juggling numbers">' +
      '<defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7A6BFF"/><stop offset="1" stop-color="#4335D6"/></linearGradient>' +
      '<linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9FFF9"/><stop offset="1" stop-color="#BFF3E8"/></linearGradient></defs>' +
      '<ellipse cx="160" cy="278" rx="92" ry="12" fill="#3F31C9" opacity=".14"/>' +
      '<g class="spark"><path d="M48 70 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6z" fill="#FFD23F"/></g>' +
      '<g class="spark" style="animation-delay:-1.2s"><path d="M276 120 l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5z" fill="#FF5C8A"/></g>' +
      '<rect x="70" y="40" width="180" height="230" rx="38" fill="url(#mg)"/>' +
      '<rect x="84" y="54" width="152" height="202" rx="28" fill="#fff" opacity=".08"/>' +
      '<rect x="92" y="62" width="136" height="62" rx="16" fill="url(#sg)"/>' +
      '<text x="212" y="108" text-anchor="end" font-family="Baloo 2, Nunito, sans-serif" font-weight="800" font-size="40" fill="#0B6E60">3872</text>' +
      '<g class="eye" style="transform-origin:124px 150px"><circle cx="124" cy="150" r="13" fill="#fff"/><circle cx="127" cy="152" r="6" fill="#1E1B4B"/></g>' +
      '<g class="eye" style="transform-origin:196px 150px"><circle cx="196" cy="150" r="13" fill="#fff"/><circle cx="199" cy="152" r="6" fill="#1E1B4B"/></g>' +
      '<path d="M140 172 q20 18 40 0" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<circle cx="108" cy="172" r="7" fill="#FF86A8" opacity=".8"/><circle cx="212" cy="172" r="7" fill="#FF86A8" opacity=".8"/>' +
      '<g font-family="Baloo 2, Nunito, sans-serif" font-weight="800" font-size="26" text-anchor="middle">' +
      '<rect x="98" y="192" width="36" height="28" rx="9" fill="#FFD23F"/><text x="116" y="214" fill="#4A3200">1</text>' +
      '<rect x="142" y="192" width="36" height="28" rx="9" fill="#FFD23F"/><text x="160" y="214" fill="#4A3200">1</text>' +
      '<rect x="186" y="192" width="36" height="28" rx="9" fill="#FF86A8"/><text x="204" y="214" fill="#fff">×</text>' +
      '<rect x="98" y="226" width="36" height="26" rx="9" fill="#3FE0C8"/><text x="116" y="247" fill="#04382F">7</text>' +
      '<rect x="142" y="226" width="36" height="26" rx="9" fill="#3FE0C8"/><text x="160" y="247" fill="#04382F">8</text>' +
      '<rect x="186" y="226" width="36" height="26" rx="9" fill="#fff"/><text x="204" y="247" fill="#4335D6">=</text>' +
      '</g>' +
      '<path d="M70 150 q-30 6 -34 34" stroke="#4335D6" stroke-width="12" fill="none" stroke-linecap="round"/>' +
      '<path d="M250 150 q34 -4 40 -40" stroke="#4335D6" stroke-width="12" fill="none" stroke-linecap="round"/>' +
      '<circle cx="292" cy="100" r="20" fill="#FF8A3D"/><text x="292" y="109" text-anchor="middle" font-family="Baloo 2, Nunito, sans-serif" font-weight="800" font-size="24" fill="#fff">5</text>' +
      '</svg>';
  }

  function renderHome() {
    const started = state.points > 0 || totalStars() > 0;
    let strip = '';
    LEVELS.forEach((l, i) => {
      strip += '<a class="chip-level" href="' + (unlocked(i) ? '#/level/' + l.m : '#/map') + '" style="background:linear-gradient(160deg,' + l.c2 + ',' + l.color + ')" aria-label="Level ' + (i + 1) + ': multiply by ' + l.m + '">' +
        '×' + l.m + '<small>' + (unlocked(i) ? '★'.repeat(stars(l.m)) || 'Level ' + (i + 1) : '🔒') + '</small></a>';
    });
    app.innerHTML = '<section class="screen">' +
      '<div class="hero"><div>' +
      '<span class="eyebrow">Mental math for ages 8–12</span>' +
      '<h1>Multiply like a<span class="hl">math magician</span></h1>' +
      '<p class="lead">Learn the Trachtenberg speed system: write a 0 in front, work from right to left, and find each answer digit with a simple rule. No long multiplication needed!</p>' +
      '<div class="hero-cta"><a class="btn btn-primary" href="#/map">' + (started ? 'Continue quest ▶' : 'Start the quest ▶') + '</a>' +
      '<a class="btn btn-ghost" href="#/parents">For parents</a></div>' +
      (started ? '<p class="lead" style="font-size:16px;margin-top:16px">⚡ ' + state.points + ' points · ★ ' + totalStars() + ' of 21 stars · 🔥 best streak ' + state.bestStreak + '</p>' : '') +
      '</div><div class="hero-art">' + mascotSvg() + '</div></div>' +
      '<h2 class="section-title">Your levels</h2><div class="levels-strip">' + strip + '</div>' +
      '<div class="features">' +
      '<div class="card feature"><div class="ico" style="background:#EEEBFF">👀</div><div><h3>1. Learn</h3><p>Watch each rule step by step in a slow, animated walkthrough.</p></div></div>' +
      '<div class="card feature"><div class="ico" style="background:#E3F9EF">✏️</div><div><h3>2. Practice</h3><p>Fill in the answer one digit at a time, right to left, with hints when you need them.</p></div></div>' +
      '<div class="card feature"><div class="ico" style="background:#FFF3C4">⏱️</div><div><h3>3. Challenge</h3><p>Race the clock for 60 seconds, build streaks and earn your third star.</p></div></div>' +
      '</div></section>';
  }

  function renderMap() {
    let nodes = '';
    let currentFound = false;
    LEVELS.forEach((l, i) => {
      const un = unlocked(i);
      const st = stars(l.m);
      const current = un && !currentFound && st < 3;
      if (current) currentFound = true;
      const side = i % 2 ? ' right' : '';
      const inner = un ? '×' + l.m : '<span class="lock-ico">🔒</span>';
      const info = '<div class="node-info"><h3>Level ' + (i + 1) + ': × ' + l.m + (l.adv ? '<span class="tag-adv">Advanced</span>' : '') + '</h3>' +
        '<p>' + esc(l.tag) + '</p>' + (un ? starsHtml(st) : '<span style="font-weight:800;color:#8C86BE;font-size:13px">Finish Practice on Level ' + i + ' to unlock</span>') + '</div>';
      nodes += '<a class="node' + side + (un ? '' : ' locked') + (current ? ' current' : '') + '" href="' + (un ? '#/level/' + l.m : '#/map') + '" ' + (un ? '' : 'aria-disabled="true" data-locked="1"') + '>' +
        '<div class="node-btn" style="background:linear-gradient(160deg,' + l.c2 + ',' + l.color + ')">' + inner + '</div>' + info + '</a>';
    });
    app.innerHTML = '<section class="screen"><div class="page-head"><div><a class="back" href="#/">‹ Home</a><h1>Level map</h1>' +
      '<p>Earn stars: ★ Learn · ★ Practice · ★ Challenge (5+ correct).</p></div><div class="pill">★ ' + totalStars() + ' / 21</div></div>' +
      '<div class="map" id="map">' + nodes + '</div></section>';
    app.querySelectorAll('[data-locked]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); toast('🔒 Finish Practice on the level before to unlock this one!'); }));
    drawMapPath();
  }
  function drawMapPath() {
    const map = document.getElementById('map');
    if (!map) return;
    const btns = [...map.querySelectorAll('.node-btn')];
    const mr = map.getBoundingClientRect();
    const pts = btns.map((b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2 - mr.left, r.top + r.height / 2 - mr.top]; });
    let d = '';
    pts.forEach((p, i) => {
      if (i === 0) { d += 'M' + p[0] + ' ' + p[1]; return; }
      const q = pts[i - 1];
      const my = (p[1] + q[1]) / 2;
      d += ' C' + q[0] + ' ' + my + ' ' + p[0] + ' ' + my + ' ' + p[0] + ' ' + p[1];
    });
    const old = map.querySelector('svg'); if (old) old.remove();
    map.insertAdjacentHTML('afterbegin', '<svg class="map-svg" aria-hidden="true"><path d="' + d + '" stroke="#D9D3FA" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="2 26"/></svg>');
  }
  window.addEventListener('resize', () => { if (document.getElementById('map')) drawMapPath(); });

  function renderLevel(m) {
    const l = levelByM(m);
    const idx = levelIndex(m);
    const p = L(m);
    const rule = T.RULES[m];
    app.innerHTML = '<section class="screen"><a class="back" href="#/map">‹ Level map</a>' +
      '<div class="card level-hero" style="background:linear-gradient(150deg,' + l.c2 + ',' + l.color + ')">' +
      '<div class="big-x">×' + m + '</div>' +
      '<div><span class="eyebrow" style="background:rgba(255,255,255,.25);color:#fff">Level ' + (idx + 1) + (l.adv ? ' · Advanced' : '') + '</span></div>' +
      '<h1>Multiply by ' + m + '</h1>' +
      '<div class="rule">' + esc(rule.rule) + '<br>' + esc(rule.front) + '</div>' +
      '<div>' + starsHtml(stars(m)) + '</div></div>' +
      '<div class="modes">' +
      '<a class="card mode" href="#/level/' + m + '/learn"><div class="m-ico" style="background:#EEEBFF">👀</div><div><h3>Learn</h3><p>Watch the rule on ' + l.ex + ' × ' + m + ', one step at a time.</p>' + (p.learn ? '<span class="done">★ Done</span>' : '') + '</div><span class="go">›</span></a>' +
      '<a class="card mode" href="#/level/' + m + '/practice"><div class="m-ico" style="background:#E3F9EF">✏️</div><div><h3>Practice</h3><p>' + PRACTICE_ROUNDS + ' problems. Fill each answer digit from the right, with hints.</p>' + (p.practice ? '<span class="done">★ Done · best ' + p.practiceBest + '/' + PRACTICE_ROUNDS + '</span>' : '') + '</div><span class="go">›</span></a>' +
      '<a class="card mode" href="#/level/' + m + '/challenge"><div class="m-ico" style="background:#FFF3C4">⏱️</div><div><h3>Challenge</h3><p>' + CHALLENGE_SECONDS + ' seconds. Get 5 or more right for a star.</p>' + (p.challengeBest ? '<span class="done">Best: ' + p.challengeBest + ' correct</span>' : '') + '</div><span class="go">›</span></a>' +
      '</div></section>';
  }

  /* ================================================================ */
  /* LEARN */
  function renderLearn(m) {
    const l = levelByM(m);
    const sol = T.solve(l.ex, m);
    const steps = sol.steps;
    const INTRO = 3; // problem, pad, direction
    const totalPhases = INTRO + steps.length + 1;
    let phase = 0;

    function draw() {
      const stepK = phase - INTRO;
      const inSteps = stepK >= 0 && stepK < steps.length;
      const finished = phase === totalPhases - 1;
      const shown = new Set();
      const carries = {};
      steps.forEach((s, k) => {
        if (finished || k < stepK) { shown.add(s.index); if (s.carryOut > 0) carries[s.index] = 'used'; }
        if (inSteps && k === stepK) { shown.add(s.index); if (s.carryOut > 0) carries[s.index] = 'show'; }
      });
      const cur = inSteps ? steps[stepK] : null;
      let explain = '';
      if (phase === 0) explain = '<div class="step-title"><span>Watch and learn</span></div><div class="formula"><span class="tok">' + l.ex + '</span><span class="tok op">×</span><span class="tok">' + m + '</span><span class="tok op">=</span><span class="tok res">?</span></div><p class="note">We will find the answer one digit at a time with the rule for ×' + m + ': <b>' + esc(T.RULES[m].rule) + '</b></p>';
      else if (phase === 1) explain = '<div class="step-title"><span>The padding zero</span></div><p class="note" style="font-size:18px">Write a <span class="write">0</span> in front of the number: <b>0' + l.ex + '</b>. This zero gets its own last step, and that is where the first digit of the answer comes from.</p>';
      else if (phase === 2) explain = '<div class="step-title"><span>Right to left</span></div><p class="note" style="font-size:18px">Start at the <b>last digit on the right</b> and move <b>left</b>, one digit per step. A digit\'s <b>neighbor</b> is the digit right next to it on the right. If a step makes 10 or more, write the last digit and <b>carry</b> the rest to the next step.</p>';
      else if (inSteps) explain = '<div class="step-title"><span>' + stepHeading(sol, cur, stepK, steps.length) + '</span><span>' + (cur.front ? 'Front zero' : cur.last ? 'Last digit' : 'Middle digit') + '</span></div>' + formulaHtml(cur) + '<p class="note">' + stepNote(sol, cur) + '</p>';
      else explain = '<div class="step-title"><span>Done!</span></div><div class="formula"><span class="tok">' + l.ex + '</span><span class="tok op">×</span><span class="tok">' + m + '</span><span class="tok op">=</span><span class="tok res">' + sol.answer + '</span></div><p class="note">Read the answer digits from left to right: <b>' + sol.answer.split('').join(' ') + '</b>. ' + esc(T.RULES[m].front) + ' Now try it yourself in Practice!</p>';

      let dots = '';
      for (let i = 0; i < totalPhases; i++) dots += '<i class="' + (i === phase ? 'on' : i < phase ? 'done' : '') + '"></i>';

      const last = phase === totalPhases - 1;
      app.innerHTML = '<section class="screen"><div class="progress-line"><a class="back" href="#/level/' + m + '">‹ Level ' + (levelIndex(m) + 1) + '</a><span>👀 Learn · × ' + m + '</span></div>' +
        '<div class="problem-title"><h2>' + l.ex + ' × ' + m + '</h2></div>' +
        '<div class="board-wrap">' + boardHtml(sol, { showPad: phase >= 1, step: cur, answerShown: shown, carries }) + '</div>' +
        (phase === 2 ? '<div class="dir"><span class="arrow">⟵</span> work this way: right to left</div>' : '<div class="dir" style="visibility:hidden">·</div>') +
        '<div class="card explain">' + explain + '</div>' +
        '<div class="dots">' + dots + '</div>' +
        '<div class="controls">' +
        '<button class="btn btn-ghost" id="prev"' + (phase === 0 ? ' disabled' : '') + '>‹ Back</button>' +
        (last ? '<a class="btn btn-teal" href="#/level/' + m + '/practice">Try Practice ▶</a><button class="btn btn-ghost" id="replay">↻ Replay</button>'
          : '<button class="btn btn-primary" id="next">Next ›</button>') +
        '</div></section>';

      const prev = document.getElementById('prev');
      prev.addEventListener('click', () => { if (phase > 0) { phase--; draw(); } });
      const next = document.getElementById('next');
      if (next) next.addEventListener('click', () => { phase++; if (phase === totalPhases - 1) finishLearn(); draw(); });
      const replay = document.getElementById('replay');
      if (replay) replay.addEventListener('click', () => { phase = 0; draw(); });
    }
    function finishLearn() {
      const p = L(m);
      if (!p.learn) { p.learn = true; state.points += 20; save(); celebrate(); toast('★ First star! +20 points'); }
    }
    draw();
    keyHandler((e) => {
      if (e.key === 'ArrowRight' && phase < totalPhases - 1) { phase++; if (phase === totalPhases - 1) finishLearn(); draw(); }
      if (e.key === 'ArrowLeft' && phase > 0) { phase--; draw(); }
    });
  }

  function keyHandler(fn) {
    document.addEventListener('keydown', fn);
    cleanup = () => document.removeEventListener('keydown', fn);
  }

  /* ================================================================ */
  /* PRACTICE */
  function renderPractice(m) {
    const level = levelByM(m);
    let round = 0, firstTry = 0, streak = 0, sessionPoints = 0;
    let sol, k, misses, hintLevel, prevNum = null, locked = false, buffer = '';
    const results = [];

    function newRound() {
      const n = randomNumber(level, prevNum);
      prevNum = n;
      sol = T.solve(n, m);
      k = 0; misses = 0; hintLevel = 0; locked = false; buffer = '';
      draw();
    }

    function draw(opts) {
      opts = opts || {};
      const steps = sol.steps;
      const s = steps[k];
      const shown = new Set();
      const carries = {};
      const roundDone = k >= steps.length;
      for (let j = 0; j < k; j++) {
        shown.add(steps[j].index);
        if (steps[j].carryOut > 0) carries[steps[j].index] = (!roundDone && j === k - 1) ? 'show' : 'used';
      }
      if (roundDone) steps.forEach((st) => shown.add(st.index));
      let fb = opts.feedback || defaultHintText(s, roundDone);
      app.innerHTML = '<section class="screen">' +
        '<div class="progress-line"><a class="back" href="#/level/' + m + '">‹ Level ' + (levelIndex(m) + 1) + '</a><span>✏️ Practice · × ' + m + '</span></div>' +
        '<div class="progress-line"><span>Problem ' + (round + 1) + ' of ' + PRACTICE_ROUNDS + '</span><span class="pill streak' + (streak >= 3 ? ' hot' : '') + '">🔥 ' + streak + '</span></div>' +
        '<div class="problem-title"><h2>' + sol.number + ' × ' + m + '</h2><div class="sub">' + (roundDone ? 'Solved!' : 'Step ' + (k + 1) + ' of ' + steps.length + ' · fill the answer from the right') + '</div></div>' +
        '<div class="board-wrap">' + boardHtml(sol, { showPad: true, steady: k > 0 || !!opts.wrong || !!opts.feedback, step: roundDone ? null : s, answerShown: shown, activeStep: roundDone ? null : s, wrong: opts.wrong, carries }) + '</div>' +
        '<div class="dir" style="visibility:hidden">·</div>' +
        '<div class="feedback ' + (opts.fbClass || '') + '" id="fb">' + fb + '</div>' +
        (roundDone ? '<div class="controls"><button class="btn btn-primary" id="cont">' + (round + 1 < PRACTICE_ROUNDS ? 'Next problem ›' : 'See results ›') + '</button></div>'
          : keypadHtml(true)) +
        '</section>';
      if (roundDone) {
        document.getElementById('cont').addEventListener('click', () => {
          round++;
          if (round < PRACTICE_ROUNDS) newRound(); else finish();
        });
      } else bindKeypad();
    }

    function defaultHintText(s, done) {
      if (done) return '🎉 ' + sol.number + ' × ' + m + ' = <b>' + sol.answer + '</b>';
      if (s.front) return 'Last step: work under the <b>0 in front</b>. ' + esc(T.RULES[m].front) + (s.carryIn ? ' Plus the carry of <b>' + s.carryIn + '</b>.' : '') + (s.written.length > 1 ? ' This step gives <b>two digits</b>: tap both digits in order (for example, 1 then 0 for 10).' : '');
      if (s.last) return 'Start with the <b>last digit</b> (' + s.digit + '). ' + esc(T.RULES[m].rule);
      return 'Now under the digit <b>' + s.digit + '</b>. Its neighbor is <b>' + s.neighbor + '</b>.' + (s.carryIn ? ' Don\'t forget the carry of <b>' + s.carryIn + '</b>.' : '');
    }

    function expected(s) { return s.front ? s.written : s.written; }

    function submit(val) {
      if (locked) return;
      const s = sol.steps[k];
      const exp = expected(s);
      if (exp === '') {
        // front step gives nothing; any digit is wrong except acknowledging with 0? We auto-skip these.
      }
      if (val === exp) {
        const gained = misses === 0 && hintLevel === 0 ? 10 : 4;
        sessionPoints += gained; state.points += gained;
        if (misses === 0) streak++; else streak = 0;
        state.bestStreak = Math.max(state.bestStreak, streak);
        save();
        k++;
        // auto-skip a front step that writes nothing
        let skippedFront = false;
        if (k < sol.steps.length && sol.steps[k].front && sol.steps[k].written === '') { k++; skippedFront = true; }
        misses = 0; hintLevel = 0;
        if (k >= sol.steps.length) {
          if (results[round] === undefined) { results[round] = true; firstTry++; }
          state.points += 15; sessionPoints += 15; save();
          draw({ fbClass: 'good', feedback: '🎉 Correct! ' + sol.number + ' × ' + m + ' = <b>' + sol.answer + '</b>' + (skippedFront ? ' (The 0 in front gave 0, so no extra digit.)' : '') + ' +15' });
        } else {
          const nextS = sol.steps[k];
          const twoNote = nextS && nextS.front && nextS.written.length > 1 ? '<br>Last step under the <b>0 in front</b>: tap both digits in order (for example, 1 then 0 for 10).' : '';
          draw({ fbClass: 'good', feedback: '✅ Yes! +' + gained + (streak >= 3 ? ' · 🔥 streak ' + streak : '') + twoNote });
        }
      } else {
        misses++;
        streak = 0;
        if (results[round] === undefined) results[round] = false;
        let msg;
        if (misses === 1) msg = '🙂 Not quite. Try again! Look at the highlighted digit' + (s.front ? ' in front' : '') + (s.neighbor !== undefined && !s.last && !s.front ? ' and its neighbor' : '') + '.';
        else { hintLevel = Math.max(hintLevel, 1); msg = '💡 Hint: ' + hintText(s, 1); }
        draw({ wrong: true, fbClass: misses === 1 ? 'bad' : 'hint', feedback: msg });
      }
    }

    function hintText(s, lvl) {
      const parts = s.parts.map((p) => p.t).join(' ');
      const carry = s.carryIn ? ' + ' + s.carryIn + ' (carry)' : '';
      if (lvl === 1) {
        let pre = '';
        if (s.front) pre = 'You are under the 0 in front. ';
        else if (s.last) pre = 'You are on the last digit, ' + s.digit + '. ';
        else pre = 'You are on the digit ' + s.digit + ', and its neighbor is ' + s.neighbor + '. ';
        let rule;
        if (s.front) rule = T.RULES[m].front;
        else if (s.last) rule = 'This is the last digit, so it has no neighbor. ' + T.RULES[m].rule;
        else rule = T.RULES[m].rule;
        return pre + rule + (s.carryIn && !s.front ? ' Then add the carry of ' + s.carryIn + '.' : (s.carryIn ? ' Then add the carry of ' + s.carryIn + '.' : ''));
      }
      if (lvl === 2) return 'Work it out: <b>' + esc(parts + carry) + '</b> = ?';
      const total = s.total;
      if (s.front) return '<b>' + esc(parts + carry) + ' = ' + total + '</b>. At the front, write the whole total' + (s.written.length > 1 ? ' (' + s.written.length + ' digits)' : '') + '.';
      return '<b>' + esc(parts + carry) + ' = ' + total + '</b>. ' + (total >= 10 ? 'Write ' + s.written + ' and carry ' + s.carryOut + '.' : 'Write ' + total + '.');
    }

    function hint() {
      const s = sol.steps[k];
      hintLevel = Math.min(3, hintLevel + 1);
      if (results[round] === undefined && hintLevel >= 1) results[round] = false;
      draw({ fbClass: 'hint', feedback: '💡 ' + hintText(s, hintLevel) + (hintLevel < 3 ? ' <br><small>Tap Hint again for more help.</small>' : '') });
    }

    function bindKeypad() {
      app.querySelectorAll('.key[data-d]').forEach((b) => b.addEventListener('click', () => press(b.dataset.d)));
      const hb = document.getElementById('hint'); if (hb) hb.addEventListener('click', hint);
      const eb = document.getElementById('erase'); if (eb) eb.addEventListener('click', () => { buffer = ''; updateActive(); });
    }
    function press(d) {
      const s = sol.steps[k];
      const need = (s.front ? s.written.length : 1);
      if (need > 1) {
        buffer += d;
        if (buffer.length < need) { updateActive(); return; }
        const v = buffer; buffer = '';
        submit(v);
      } else submit(d);
    }
    function updateActive() {
      const cell = app.querySelector('.acell.active, .acell.wrong');
      if (cell) cell.innerHTML = buffer ? '<small class="two">' + esc(buffer) + '·</small>' : '?';
    }

    function finish() {
      const p = L(m);
      const score = results.filter(Boolean).length;
      const wasDone = p.practice;
      p.practice = true;
      p.practiceBest = Math.max(p.practiceBest || 0, score);
      const bonus = score === PRACTICE_ROUNDS ? 50 : 20;
      state.points += bonus; sessionPoints += bonus;
      save();
      celebrate();
      const idx = levelIndex(m);
      const nextLevel = LEVELS[idx + 1];
      app.innerHTML = '<section class="screen"><div class="card result">' +
        '<div class="big-stars">' + starsHtml(stars(m)).replace('class="stars "', 'class="stars big"') + '</div>' +
        '<h2>' + (score === PRACTICE_ROUNDS ? 'Perfect practice!' : score >= 3 ? 'Great practice!' : 'Practice complete!') + '</h2>' +
        '<p>You solved <b>' + score + ' of ' + PRACTICE_ROUNDS + '</b> problems with no mistakes or hints.</p>' +
        '<div class="reward">⚡ +' + sessionPoints + ' points</div>' +
        (nextLevel && !wasDone ? '<p>🔓 Level ' + (idx + 2) + ' (× ' + nextLevel.m + ') is unlocked!</p>' : '') +
        '<div class="actions"><a class="btn btn-primary" href="#/level/' + m + '/challenge">⏱️ Try the Challenge</a>' +
        '<button class="btn btn-ghost" id="again">↻ Practice again</button>' +
        '<a class="btn btn-violet" href="#/map">Level map</a></div></div></section>';
      document.getElementById('again').addEventListener('click', () => { round = 0; firstTry = 0; sessionPoints = 0; results.length = 0; newRound(); });
    }

    newRound();
    keyHandler((e) => {
      if (/^[0-9]$/.test(e.key) && k < sol.steps.length) press(e.key);
      if (e.key === 'Backspace' && buffer) { buffer = ''; updateActive(); }
      if (e.key === 'Enter') { const c = document.getElementById('cont'); if (c) c.click(); }
      if (e.key.toLowerCase() === 'h' && k < sol.steps.length) hint();
    });
  }

  function keypadHtml(withHint) {
    let h = '<div class="keypad" role="group" aria-label="Number pad">';
    for (let d = 1; d <= 9; d++) h += '<button class="key" data-d="' + d + '">' + d + '</button>';
    h += '<button class="key hint span2" id="hint" aria-label="Hint">💡 Hint</button>';
    h += '<button class="key" data-d="0">0</button>';
    h += '</div>';
    return h;
  }

  /* ================================================================ */
  /* CHALLENGE */
  function renderChallenge(m) {
    const level = levelByM(m);
    app.innerHTML = '<section class="screen"><a class="back" href="#/level/' + m + '">‹ Level ' + (levelIndex(m) + 1) + '</a>' +
      '<div class="card result"><div style="font-size:64px">⏱️</div><h2>Challenge: × ' + m + '</h2>' +
      '<p>You have <b>' + CHALLENGE_SECONDS + ' seconds</b>. Type the whole answer, then tap ✓.</p>' +
      '<p>Get <b>5 or more</b> right to earn the third star. Streaks give bonus points!</p>' +
      '<p>Best so far: <b>' + L(m).challengeBest + '</b></p>' +
      '<div class="actions"><button class="btn btn-primary" id="start">Start! ▶</button></div></div></section>';
    document.getElementById('start').addEventListener('click', start);

    let timerId = null, timeLeft, correct, asked, streak, bestStreak, pts, sol, typed, prevNum = null, busy = false, over = false;

    function start() {
      timeLeft = CHALLENGE_SECONDS; correct = 0; asked = 0; streak = 0; bestStreak = 0; pts = 0; over = false;
      nextQ();
      timerId = setInterval(() => {
        timeLeft--;
        const bar = document.getElementById('tbar');
        if (bar) { bar.style.width = (timeLeft / CHALLENGE_SECONDS * 100) + '%'; bar.parentElement.classList.toggle('low', timeLeft <= 10); }
        const tl = document.getElementById('tleft'); if (tl) tl.textContent = timeLeft + 's';
        if (timeLeft <= 0) end();
      }, 1000);
    }

    function nextQ() {
      const n = randomNumber(level, prevNum); prevNum = n;
      sol = T.solve(n, m); typed = ''; busy = false;
      draw();
    }

    function draw(cls) {
      const maxLen = sol.answer.length + 1;
      let slots = '';
      const len = Math.max(typed.length, 1);
      for (let i = 0; i < len; i++) slots += '<div class="slot' + (i === typed.length - 1 || typed === '' ? ' cursor' : '') + '">' + (typed[i] || '') + '</div>';
      app.innerHTML = '<section class="screen">' +
        '<div class="progress-line"><a class="back" href="#/level/' + m + '" id="quit">‹ Quit</a><span>⏱️ Challenge · × ' + m + '</span></div>' +
        '<div class="progress-line"><span class="pill" id="tleft">' + timeLeft + 's</span><span class="pill">✅ ' + correct + '</span><span class="pill streak' + (streak >= 3 ? ' hot' : '') + '">🔥 ' + streak + '</span></div>' +
        '<div class="timer"><i id="tbar" style="width:' + (timeLeft / CHALLENGE_SECONDS * 100) + '%"></i></div>' +
        '<div class="challenge-q">' + sol.number + ' <span class="m">× ' + m + '</span></div>' +
        '<details class="rule-peek"><summary>Show the rule</summary><p>' + esc(T.RULES[m].rule) + ' ' + esc(T.RULES[m].front) + '</p></details>' +
        '<div class="answer-display ' + (cls || '') + '" id="ans" aria-live="polite">' + slots + '</div>' +
        '<div class="keypad" role="group" aria-label="Number pad">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => '<button class="key" data-d="' + d + '">' + d + '</button>').join('') +
        '<button class="key erase" id="erase" aria-label="Erase">Del</button><button class="key" data-d="0">0</button><button class="key hint" id="ok" aria-label="Check answer" style="background:#DFF8EC;color:#0C6B49;box-shadow:0 5px 0 #AEE6CC">✓ Check</button>' +
        '</div><div class="feedback" id="fb">Work right to left in your head, then type the answer from left to right.</div></section>';
      app.querySelectorAll('.key[data-d]').forEach((b) => b.addEventListener('click', () => typeDigit(b.dataset.d)));
      document.getElementById('erase').addEventListener('click', () => { if (!busy) { typed = typed.slice(0, -1); refreshSlots(); } });
      document.getElementById('ok').addEventListener('click', check);
      app.dataset.maxLen = maxLen;
    }
    function refreshSlots() {
      const box = document.getElementById('ans');
      let slots = '';
      const len = Math.max(typed.length, 1);
      for (let i = 0; i < len; i++) slots += '<div class="slot cursor">' + (typed[i] || '') + '</div>';
      box.innerHTML = slots;
    }
    function typeDigit(d) {
      if (busy || over) return;
      if (typed.length >= sol.answer.length + 1) return;
      if (typed === '0') typed = '';
      typed += d; refreshSlots();
    }
    function check() {
      if (busy || over || typed === '') return;
      busy = true; asked++;
      const box = document.getElementById('ans');
      const fb = document.getElementById('fb');
      if (typed === sol.answer) {
        correct++; streak++; bestStreak = Math.max(bestStreak, streak);
        const gain = 20 + (streak >= 3 ? 5 * Math.min(streak - 2, 4) : 0);
        pts += gain;
        box.classList.add('good');
        fb.className = 'feedback good'; fb.innerHTML = '✅ Correct! +' + gain + (streak >= 3 ? ' · 🔥 streak ' + streak : '');
        setTimeout(() => { if (!over) nextQ(); }, 750);
      } else {
        streak = 0;
        box.classList.add('bad');
        fb.className = 'feedback bad'; fb.innerHTML = '🙂 ' + sol.number + ' × ' + m + ' = <b>' + sol.answer + '</b>. Next one!';
        setTimeout(() => { if (!over) nextQ(); }, 1900);
      }
      const c = app.querySelector('.pill:nth-child(2)');
    }

    function end() {
      if (over) return;
      over = true; clearInterval(timerId); timerId = null;
      const p = L(m);
      const before = stars(m);
      p.challengeBest = Math.max(p.challengeBest, correct);
      pts += correct >= 5 ? 30 : 0;
      state.points += pts;
      state.bestStreak = Math.max(state.bestStreak, bestStreak);
      save();
      if (correct >= 5) celebrate();
      const gotStar = stars(m) > before;
      app.innerHTML = '<section class="screen"><div class="card result">' +
        '<div class="big-stars">' + starsHtml(stars(m)) + '</div>' +
        '<h2>' + (correct >= 10 ? 'Lightning fast!' : correct >= 5 ? 'Awesome challenge!' : 'Good effort!') + '</h2>' +
        '<p>You got <b>' + correct + '</b> of ' + asked + ' right · best streak 🔥 ' + bestStreak + '</p>' +
        '<div class="reward">⚡ +' + pts + ' points</div>' +
        (gotStar ? '<p>★ You earned a new star!</p>' : correct < 5 ? '<p>Get 5 or more right to earn the challenge star.</p>' : '') +
        '<p>Best: ' + p.challengeBest + ' correct</p>' +
        '<div class="actions"><button class="btn btn-primary" id="again">↻ Play again</button>' +
        '<a class="btn btn-ghost" href="#/level/' + m + '">Level ' + (levelIndex(m) + 1) + '</a>' +
        '<a class="btn btn-violet" href="#/map">Level map</a></div></div></section>';
      document.getElementById('again').addEventListener('click', start);
    }

    cleanup = () => { if (timerId) clearInterval(timerId); over = true; document.removeEventListener('keydown', onKey); };
    function onKey(e) {
      if (/^[0-9]$/.test(e.key)) typeDigit(e.key);
      if (e.key === 'Backspace') { if (!busy) { typed = typed.slice(0, -1); refreshSlots(); } }
      if (e.key === 'Enter') { if (document.getElementById('start')) start(); else check(); }
    }
    document.addEventListener('keydown', onKey);
  }

  /* ================================================================ */
  function renderParents() {
    let rows = '';
    LEVELS.forEach((l, i) => { rows += '<tr><td>× ' + l.m + '</td><td>' + esc(T.RULES[l.m].rule) + ' ' + esc(T.RULES[l.m].front) + '</td></tr>'; });
    app.innerHTML = '<section class="screen"><a class="back" href="#/">‹ Home</a><div class="card prose">' +
      '<h1>For parents</h1>' +
      '<p><b>Trachtenberg Math Quest</b> is a game for children about 8 to 12 that introduces the multiplication rules of the Trachtenberg speed system, a method of rapid mental calculation developed by the engineer Jakow Trachtenberg.</p>' +
      '<h2>How the method works</h2>' +
      '<p>Instead of memorizing long multiplication, the child writes the answer <b>one digit at a time</b> using a short rule for each multiplier. Every rule shares the same ideas:</p>' +
      '<ul><li><b>A zero in front.</b> Write a 0 before the number (352 becomes 0352). The zero gets its own final step, which gives the leftmost digit of the answer.</li>' +
      '<li><b>Right to left.</b> Start with the last digit and move left, writing one answer digit per step.</li>' +
      '<li><b>The neighbor.</b> A digit\'s neighbor is the digit directly to its right. The last digit has no neighbor.</li>' +
      '<li><b>Carries.</b> If a step gives 10 or more, write only the last digit and carry the rest to the next step, as in ordinary addition. At the 0 in front, write the whole total.</li>' +
      '<li><b>Half</b> always means half rounded down (half of 7 is 3). When a rule uses half the neighbor, it adds 5 if the digit being worked on is odd.</li></ul>' +
      '<h2>The rules in this game</h2><table class="rules-table">' + rows + '</table>' +
      '<p>Example for × 11 with 352: under the 2 → 2; under the 5 → 5 + 2 = 7; under the 3 → 3 + 5 = 8; under the 0 in front → 3. So 352 × 11 = 3872.</p>' +
      '<h2>How the game is organized</h2>' +
      '<p>There are seven levels in order: × 11, × 12, × 6, × 7, × 5, then × 9 and × 8 as advanced levels. Each level has a <b>Learn</b> walkthrough, a guided <b>Practice</b> where the child enters each answer digit from the right with step-by-step hints, and a 60-second <b>Challenge</b>. Each part earns one star. The next level unlocks when Practice on the current level is finished.</p>' +
      '<h2>Tips</h2><ul><li>Let your child watch the Learn walkthrough before practicing, and replay it freely.</li>' +
      '<li>Encourage saying each step out loud, for example “5 plus its neighbor 2 is 7”.</li>' +
      '<li>Hints are there to help. Using one simply means that problem won\'t count as solved without help.</li>' +
      '<li>Short, regular sessions work better than long ones.</li></ul>' +
      '<h2>Privacy</h2><p>No accounts, no ads and no data collection. Progress, points and stars are saved only in this browser on this device (localStorage). Clearing browser data, or the button below, resets progress.</p>' +
      '<p><button class="btn btn-ghost btn-sm" id="reset">Reset progress</button></p>' +
      '</div></section>';
    document.getElementById('reset').addEventListener('click', (e) => {
      if (e.target.dataset.confirm) { state = fresh(); save(); toast('Progress reset'); e.target.textContent = 'Reset progress'; delete e.target.dataset.confirm; }
      else { e.target.dataset.confirm = '1'; e.target.textContent = 'Tap again to confirm reset'; }
    });
  }

  updateStats();
  route();
})();

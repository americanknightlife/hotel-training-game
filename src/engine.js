/* =========================================================
   General Manager — Hotel Training Game
   Engine: state, saves, screens, scene types, glossary
   ========================================================= */
(function () {
  'use strict';

  var SAVE_KEY = 'hotelTrainingGame.v1';

  var GLOSSARY = JSON.parse(document.getElementById('glossary-data').textContent);
  var CHAPTERS = JSON.parse(document.getElementById('chapter-data').textContent);
  var BRAND = JSON.parse(document.getElementById('brand-data').textContent);

  /* ---------- Career ladder ---------- */
  var RANKS = [
    'Porter / Houseman',
    'Laundry Attendant',
    'Housekeeper',
    'Maintenance Technician',
    'Front Desk Agent',
    'Front Office & Sales',
    'Supervisor',
    'Assistant Manager',
    'Property Manager'
  ];
  var XP_STEP = 500; // XP needed per rank band (display only)

  /* ---------- State ---------- */
  var state = load() || freshState();

  function freshState() {
    return {
      xp: 0,
      guest: 70,
      team: 70,
      budget: 70,
      done: [],          // completed chapter ids
      cur: null,         // { ch: chapterId, i: sceneIndex }
      plays: 0,
      name: ''           // learner name, printed on certificates
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (typeof s.xp !== 'number' || !Array.isArray(s.done)) return null;
      if (typeof s.name !== 'string') s.name = ''; // saves from before names
      return s;
    } catch (e) { return null; }
  }

  function learnerName() {
    return (state.name || '').trim();
  }

  // Input row shared by both certificates: typing updates state + the
  // printed line live, without re-rendering (keeps focus in the field).
  function certNameRow() {
    return '<div class="cert-name-row">' +
      '<label for="certName">Name on certificate</label>' +
      '<input type="text" id="certName" maxlength="60" ' +
      'placeholder="Learner name (leave blank to print \u201cthe holder\u201d)" ' +
      'value="' + esc(learnerName()) + '">' +
      '</div>';
  }

  function bindCertName() {
    var input = document.getElementById('certName');
    if (!input) return;
    input.addEventListener('input', function () {
      state.name = input.value;
      save();
      var line = document.getElementById('certNameText');
      if (line) line.textContent = learnerName() || 'the holder';
    });
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* ---------- Helpers ---------- */
  var screen = document.getElementById('screen');

  function clamp(n) { return Math.max(0, Math.min(100, Math.round(n))); }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // [[term]] -> tappable glossary button
  function rich(s) {
    return esc(s).replace(/\[\[([^\]]+)\]\]/g, function (_, t) {
      var key = t.toLowerCase().trim();
      var known = Object.prototype.hasOwnProperty.call(GLOSSARY, key) ? key : findKey(t);
      return '<button class="term" data-term="' + esc(known || key) + '">' + t + '</button>';
    });
  }

  function findKey(t) {
    var low = t.toLowerCase();
    for (var k in GLOSSARY) {
      if (k === low || k.indexOf(low) === 0 || low.indexOf(k) === 0) return k;
    }
    return null;
  }

  // richHTML: authors may use <b>, <i>, <br> in their own content JSON;
  // still converts [[term]] into tappable glossary buttons.
  function richH(s) {
    return String(s).replace(/\[\[([^\]]+)\]\]/g, function (_, t) {
      var key = t.toLowerCase().trim();
      var known = Object.prototype.hasOwnProperty.call(GLOSSARY, key) ? key : findKey(t);
      return '<button class="term" data-term="' + esc(known || key) + '">' + t + '</button>';
    });
  }

  function chapterIndex(id) {
    for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].id === id) return i;
    return -1;
  }

  function unlockedCount() {
    // chapters unlock sequentially
    return Math.min(CHAPTERS.length, state.done.length + 1);
  }

  function rankTitle() {
    var completed = state.done.length;
    if (completed >= CHAPTERS.length && CHAPTERS.length >= RANKS.length) return RANKS[RANKS.length - 1];
    return RANKS[Math.min(completed, RANKS.length - 1)] || RANKS[0];
  }

  /* ---------- HUD ---------- */
  function renderHud() {
    document.getElementById('valGuest').textContent = state.guest;
    document.getElementById('valTeam').textContent = state.team;
    document.getElementById('valBudget').textContent = state.budget;
    document.getElementById('barGuest').style.width = state.guest + '%';
    document.getElementById('barTeam').style.width = state.team + '%';
    document.getElementById('barBudget').style.width = state.budget + '%';
    document.getElementById('rankChip').textContent = rankTitle();

    var band = Math.floor(state.xp / XP_STEP);
    var inBand = state.xp % XP_STEP;
    document.getElementById('xpLabel').textContent = state.xp + ' XP';
    document.getElementById('xpNext').textContent = inBand + ' / ' + XP_STEP + ' to next band';
    document.getElementById('barXp').style.width = (inBand / XP_STEP) * 100 + '%';
    void band;
  }

  /* ---------- Effects ---------- */
  var pendingDeltas = [];

  function applyEffects(fx) {
    if (!fx) return;
    var d = { guest: 0, team: 0, budget: 0, xp: 0 };
    if (fx.guest) { state.guest = clamp(state.guest + fx.guest); d.guest = fx.guest; }
    if (fx.team) { state.team = clamp(state.team + fx.team); d.team = fx.team; }
    if (fx.budget) { state.budget = clamp(state.budget + fx.budget); d.budget = fx.budget; }
    if (fx.xp) { state.xp = Math.max(0, state.xp + fx.xp); d.xp = fx.xp; }
    if (d.guest || d.team || d.budget || d.xp) pendingDeltas.push(d);
    save();
    renderHud();
  }

  function deltaChips() {
    if (!pendingDeltas.length) return '';
    var out = '';
    var labels = { guest: 'Guest', team: 'Team', budget: 'Budget', xp: 'XP' };
    pendingDeltas.forEach(function (d) {
      Object.keys(labels).forEach(function (k) {
        if (!d[k]) return;
        var v = d[k];
        out += '<span class="delta ' + (v > 0 ? 'up' : 'down') + '">' +
          labels[k] + ' ' + (v > 0 ? '+' : '') + v + '</span>';
      });
    });
    pendingDeltas = [];
    return '<div class="deltas">' + out + '</div>';
  }

  /* ---------- Coaching: a meter at zero ---------- */
  function coachingCheck() {
    if (state.guest > 0 && state.team > 0 && state.budget > 0) return false;
    var culprit = state.guest <= 0 ? 'guest satisfaction' : state.team <= 0 ? 'team morale' : 'the budget';
    state.guest = Math.max(state.guest, 35);
    state.team = Math.max(state.team, 35);
    state.budget = Math.max(state.budget, 35);
    state.xp = Math.max(0, state.xp - 100);
    save(); renderHud();
    screen.innerHTML =
      '<div class="card">' +
      '<div class="eyebrow">Coaching Intervention</div>' +
      '<h2>Slow down — your ' + culprit + ' has hit zero</h2>' +
      '<p>In a real hotel, one number at zero means a guest complaint, a staff resignation, or a call from ownership. ' +
      'The General Manager\'s job is to keep <b>all three</b> in play at once: happy guests, a team that wants to work with you, and a property that makes money.</p>' +
      '<p class="muted">You\'ve been reset to 35 on all three meters and lost 100 XP. Your department trainer walks you through it tomorrow — for now, take the lesson.</p>' +
      '<div class="btn-stack"><button class="btn brass" id="cOk">Understood — continue</button></div>' +
      '</div>';
    document.getElementById('cOk').onclick = function () {
      state.cur = null; save(); renderHome();
    };
    return true;
  }

  function completedWinChapter() {
    for (var i = CHAPTERS.length - 1; i >= 0; i--) {
      if (CHAPTERS[i].win && state.done.indexOf(CHAPTERS[i].id) !== -1) return CHAPTERS[i];
    }
    return null;
  }

  /* ---------- Home screen ---------- */
  function renderHome() {
    if (coachingCheck()) return;
    renderHud();

    var hasSave = !!state.cur;
    var html = '';

    if (hasSave) {
      var ci = chapterIndex(state.cur.ch);
      var ch = CHAPTERS[ci];
      html += '<div class="banner">' +
        '<b>Progress saved.</b> You were in <b>' + esc(ch.title) + '</b>.' +
        '<button class="btn" id="resumeBtn">Resume ' + esc(ch.title) + '</button>' +
        '</div>';
    }

    var winCh = completedWinChapter();
    if (winCh) {
      html += '<div class="card">' +
        '<div class="eyebrow">Career Complete</div>' +
        '<h2>' + esc(RANKS[RANKS.length - 1]) + '</h2>' +
        '<p>' + richH(winCh.win) + '</p>' +
        '<div class="btn-stack"><button class="btn brass" id="certBtn">View your certificate</button></div>' +
        '</div>';
    }

    html += '<div class="card">' +
      '<div class="eyebrow">Welcome to the team</div>' +
      '<h2>' + esc(BRAND.brandName || 'Your Hotel') + '</h2>' +
      '<p>You start at the bottom — every great hotel manager did. Work every department, learn how the building really runs, then take the desk, the numbers, and finally the whole property.</p>' +
      '<p class="muted">Keep all three meters healthy: <b>Guest</b>, <b>Team</b>, and <b>Budget</b>. You cannot win by sacrificing one for the others.</p>' +
      '</div>';

    html += '<div class="card"><div class="eyebrow">Career Path</div><h2>Chapters</h2><div style="margin-top:12px">';

    CHAPTERS.forEach(function (c, i) {
      var done = state.done.indexOf(c.id) !== -1;
      var locked = i >= unlockedCount() && !done;
      var cls = done ? 'done' : locked ? 'locked' : '';
      var stateLbl = done ? 'Complete' : locked ? 'Locked' : (i === state.done.length ? 'Start' : 'Open');
      html += '<button class="chapter ' + cls + '" data-ch="' + esc(c.id) + '" ' + (locked ? 'disabled' : '') + '>' +
        '<span class="num">' + (done ? '✓' : locked ? '🔒' : (i + 1)) + '</span>' +
        '<span class="t"><b>' + esc(c.title) + '</b><span>' + esc(c.department || '') + '</span></span>' +
        '<span class="state">' + stateLbl + '</span>' +
        '</button>';
    });

    html += '</div></div>';
    html += '<div class="footer-note">Tap any dotted term in the game for a definition. ' +
      '<button id="resetBtn">Reset all progress</button><br>' +
      '<button id="exportBtn">Copy progress code</button> · ' +
      '<button id="importBtn">Load progress code</button></div>';

    screen.innerHTML = html;

    var rb = document.getElementById('resumeBtn');
    if (rb) rb.onclick = function () { startScene(state.cur.ch, state.cur.i); };

    var cb = document.getElementById('certBtn');
    if (cb) cb.onclick = renderCertificate;

    Array.prototype.forEach.call(screen.querySelectorAll('.chapter'), function (b) {
      if (b.disabled) return;
      b.onclick = function () { startScene(b.getAttribute('data-ch'), 0); };
    });

    document.getElementById('resetBtn').onclick = function () {
      if (confirm('Erase all progress and start over as a new porter?')) {
        var keepName = state.name; // identity isn't progress
        state = freshState();
        state.name = keepName;
        save(); renderHome();
      }
    };

    // Progress code: backup/restore across devices or browsers where
    // file:// storage is blocked (some mobile browsers, private mode).
    document.getElementById('exportBtn').onclick = function () {
      var code = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
      var ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code);
          ok = true;
        }
      } catch (e) {}
      if (ok) alert('Progress code copied to your clipboard:\n\n' + code);
      else prompt('Copy this progress code and keep it somewhere safe:', code);
    };
    document.getElementById('importBtn').onclick = function () {
      var code = prompt('Paste your progress code:');
      if (!code) return;
      try {
        var s = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
        if (typeof s.xp !== 'number' || !Array.isArray(s.done)) throw new Error('bad shape');
        state = s; save(); renderHome();
      } catch (e) {
        alert('That code doesn\'t look right. Codes are long strings of letters and numbers.');
      }
    };
  }

  /* ---------- Scene flow ---------- */
  function currentChapter() { return CHAPTERS[chapterIndex(state.cur.ch)]; }

  function startScene(chId, i) {
    var idx = chapterIndex(chId);
    if (idx === -1) { renderHome(); return; }
    state.cur = { ch: chId, i: i };
    save();
    renderScene();
  }

  function goTo(i) {
    var ch = currentChapter();
    if (i >= ch.scenes.length) { completeChapter(ch); return; }
    state.cur.i = i;
    save();
    renderScene();
  }

  function completeChapter(ch) {
    if (state.done.indexOf(ch.id) === -1) {
      state.done.push(ch.id);
      applyEffects({ xp: 200 });
    }
    state.cur = null;
    save();
    renderHome();
    var card = screen.querySelector('.card');
    if (card) {
      var note = document.createElement('div');
      note.className = 'feedback good';
      note.innerHTML = '<b>Chapter complete: ' + esc(ch.title) + '</b><br>' +
        (ch.completion || 'Your trainer signs off your competency record.') + deltaChips();
      card.parentNode.insertBefore(note, card);
    }
  }

  var timerHandle = null;
  function clearTimer() { if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }

  function renderScene() {
    clearTimer();
    renderHud();
    var ch = currentChapter();
    var i = state.cur.i;
    var s = ch.scenes[i];
    state.cur = { ch: ch.id, i: i };
    save();

    if (!s) { completeChapter(ch); return; }
    if (s.type === 'end') return renderEnd(ch, s, i);

    var body =
      '<div class="card">' +
      '<div class="scene-head">' +
        '<div class="eyebrow">' + esc(s.eyebrow || ch.title) + '</div>' +
        '<div class="prog">Scene ' + (i + 1) + ' / ' + ch.scenes.length + '</div>' +
      '</div>' +
      (s.title ? '<h2>' + esc(s.title) + '</h2>' : '') +
      '<div id="sceneBody"></div>' +
      '</div>';

    screen.innerHTML = body;
    var host = document.getElementById('sceneBody');

    if (s.type === 'narrative' || s.type === 'quiz' || s.type === 'pms') renderText(host, s, i);
    else if (s.type === 'timer') renderTimer(host, s, i);
    else if (s.type === 'checklist' || s.type === 'folio') renderChecklist(host, s, i);
    else if (s.type === 'target') renderTarget(host, s, i);
    else renderText(host, s, i); // fallback

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ----- fake PMS screen mock ----- */
  function screenBlock(sc) {
    if (!sc) return '';
    var html = '<div class="pms' + (sc.theme === 'light' ? ' light' : '') + '">';
    html += '<div class="pms-bar"><span class="pms-dot"></span><b>' + esc(sc.app || 'HorizonPMS') + '</b>' +
      '<span class="pms-crumb">' + esc(sc.crumb || '') + '</span></div>';
    if (sc.tabs && sc.tabs.length) {
      html += '<div class="pms-tabs">';
      sc.tabs.forEach(function (t) {
        html += '<span class="' + (t === sc.active ? 'on' : '') + '">' + esc(t) + '</span>';
      });
      html += '</div>';
    }
    html += '<div class="pms-body">';
    if (sc.fields && sc.fields.length) {
      html += '<div class="pms-fields">';
      sc.fields.forEach(function (f) {
        html += '<div class="pf"><b>' + esc(f.l) + '</b><span>' + esc(f.v) + '</span></div>';
      });
      html += '</div>';
    }
    if (sc.table && sc.table.rows && sc.table.rows.length) {
      html += '<div class="pms-tablewrap"><table class="pms-table"><tr>';
      (sc.table.cols || []).forEach(function (c) { html += '<th>' + esc(c) + '</th>'; });
      html += '</tr>';
      sc.table.rows.forEach(function (r) {
        html += '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
      });
      html += '</table></div>';
    }
    if (sc.note) html += '<div class="pms-note">' + richH(sc.note) + '</div>';
    html += '</div></div>';
    return html;
  }

  function textBlock(s) {
    var out = screenBlock(s.screen);
    if (s.prompt) out += '<p>' + richH(s.prompt) + '</p>';
    (s.text || []).forEach(function (p) { out += '<p>' + richH(p) + '</p>'; });
    return out;
  }

  function feedbackBlock(fxHtml) {
    return '<div id="fbSlot"></div>' + deltaChips();
  }

  function showFeedback(host, tone, html, effects, nextLabel, nextFn) {
    applyEffects(effects);
    var slot = host.querySelector('#fbSlot') || host;
    slot.innerHTML = '<div class="feedback ' + (tone || '') + '">' + html + deltaChips() + '</div>' +
      '<div class="btn-stack"><button class="btn brass" id="nextBtn">' + (nextLabel || 'Continue') + '</button></div>';
    slot.querySelector('#nextBtn').onclick = nextFn;
    // disable choices
    Array.prototype.forEach.call(host.querySelectorAll('.choice, .check-item'), function (b) { b.disabled = true; });
    slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ----- narrative: prompt + choices ----- */
  function renderText(host, s, i) {
    if (s.options && !s.choices) {
      var hasAnswer = typeof s.answer === 'number';
      s = Object.assign({}, s, {
        choices: s.options.map(function (o, oi) {
          var right = hasAnswer ? oi === s.answer : o.correct === true;
          return {
            label: o.label,
            k: o.k,
            correct: right,
            tone: hasAnswer ? (right ? 'good' : 'bad') : (o.tone || ''),
            feedback: hasAnswer
              ? (s.explain || (right ? 'Correct.' : 'Not quite — review the standard.'))
              : (o.feedback || 'Handled.'),
            effects: hasAnswer
              ? (right ? s.effects : (s.wrongEffects || { xp: 5 }))
              : (o.effects || {})
          };
        })
      });
    }
    var html = textBlock(s);
    html += feedbackBlock();
    if (s.choices && s.choices.length) {
      html += '<div class="btn-stack" style="gap:10px">';
      s.choices.forEach(function (c, ci) {
        html += '<button class="choice" data-ci="' + ci + '">' +
          (c.k ? '<span class="k">' + esc(c.k) + '</span>' : '') + rich(c.label) + '</button>';
      });
      html += '</div>';
    } else {
      html += '<div class="btn-stack"><button class="btn brass" id="nextBtn">' + (s.nextLabel || 'Continue') + '</button></div>';
    }
    host.innerHTML = html;

    if (s.choices && s.choices.length) {
      Array.prototype.forEach.call(host.querySelectorAll('.choice'), function (b) {
        b.onclick = function () {
          var c = s.choices[+b.getAttribute('data-ci')];
          var tone = c.tone || '';
          if (c.correct === true) b.classList.add('correct');
          if (c.correct === false) b.classList.add('wrong');
          showFeedback(host, tone, richH(c.feedback || 'Your trainer notes your decision.'), c.effects,
            'Continue', function () {
              goTo(typeof c.next === 'number' ? c.next : i + 1);
            });
        };
      });
    } else {
      host.querySelector('#nextBtn').onclick = function () {
        if (s.effects) applyEffects(s.effects);
        goTo(i + 1);
      };
    }
  }

  /* ----- quiz ----- */
  // quizzes use narrative rendering with c.correct true/false
  // (kept as its own type for content clarity)

  /* ----- timer ----- */
  function renderTimer(host, s, i) {
    var total = s.seconds || 30;
    var left = total;
    var answered = false;

    var html = '<div class="timer-wrap" id="tw">' +
      '<div class="tl"><span>' + (s.timerLabel || 'Time pressure') + '</span><span id="tSec">' + left + 's</span></div>' +
      '<div class="bar"><i id="tBar"></i></div></div>';
    html += textBlock(s);
    html += feedbackBlock();
    html += '<div class="btn-stack" style="gap:10px">';
    (s.options || []).forEach(function (o, oi) {
      html += '<button class="choice" data-oi="' + oi + '">' +
        (o.k ? '<span class="k">' + esc(o.k) + '</span>' : '') + rich(o.label) + '</button>';
    });
    html += '</div>';
    host.innerHTML = html;

    var bar = host.querySelector('#tBar');
    var sec = host.querySelector('#tSec');
    var wrap = host.querySelector('#tw');

    function paint() {
      var pct = (left / total) * 100;
      bar.style.width = pct + '%';
      sec.textContent = left + 's';
      wrap.classList.toggle('hurry', pct <= 50 && pct > 25);
      wrap.classList.toggle('urgent', pct <= 25);
    }
    paint();

    function finish(fn) {
      if (answered) return;
      answered = true;
      clearTimer();
      fn();
    }

    Array.prototype.forEach.call(host.querySelectorAll('.choice'), function (b) {
      b.onclick = function () {
        var o = s.options[+b.getAttribute('data-oi')];
        finish(function () {
          if (o.correct === true) b.classList.add('correct');
          if (o.correct === false) b.classList.add('wrong');
          showFeedback(host, o.tone || '', richH(o.feedback || 'Handled.'), o.effects,
            'Continue', function () { goTo(i + 1); });
        });
      };
    });

    timerHandle = setInterval(function () {
      left--;
      if (left <= 0) {
        left = 0; paint();
        finish(function () {
          var t = s.timeout || {};
          showFeedback(host, 'bad',
            '<b>Too late.</b> ' + richH(t.feedback || 'The moment passed — in a hotel, delays become guest complaints.'), t.effects,
            'Learn from it', function () { goTo(i + 1); });
        });
        return;
      }
      paint();
    }, 1000);
  }

  /* ----- checklist / folio ----- */
  function renderChecklist(host, s, i) {
    var picked = {};
    var selOrder = [];
    var items = (s.items || []).map(function (it) {
      return typeof it === 'string' ? { label: it } : it;
    });
    var hasAmounts = items.some(function (it) { return typeof it.amount === 'number'; });
    var ordered = !!s.ordered;

    var html = textBlock(s);
    html += '<div class="checklist">';
    items.forEach(function (it, ii) {
      html += '<button class="check-item" data-ii="' + ii + '">' +
        '<span class="box">✓</span><span class="ci-label">' + rich(it.label) + '</span>' +
        (typeof it.amount === 'number'
          ? '<span class="ci-amt">' + (it.amount === 0 ? 'comp' : (it.amount < 0 ? '−$' : '$') + Math.abs(it.amount).toFixed(2)) + '</span>'
          : '') +
        '</button>';
    });
    html += '</div>';
    if (hasAmounts) {
      html += '<div class="folio-total" id="folioTotal"><span>' + (s.totalLabel || 'Folio balance') + '</span><b>$0.00</b></div>';
    }
    if (ordered) {
      html += '<p class="muted" style="margin-top:10px">Steps must be entered in the correct sequence.</p>';
    }
    html += feedbackBlock();
    html += '<div class="btn-stack"><button class="btn" id="submitChk" disabled>' + (s.submitLabel || 'Submit checklist') + '</button></div>';
    host.innerHTML = html;

    var submit = host.querySelector('#submitChk');
    var totalEl = host.querySelector('#folioTotal');

    function refreshTotal() {
      if (!hasAmounts || !totalEl) return;
      var sum = 0;
      Object.keys(picked).forEach(function (k) { if (picked[k]) sum += items[+k].amount || 0; });
      totalEl.querySelector('b').textContent = '$' + sum.toFixed(2);
      totalEl.classList.toggle('posted', sum !== 0);
    }

    Array.prototype.forEach.call(host.querySelectorAll('.check-item'), function (b) {
      b.onclick = function () {
        var ii = +b.getAttribute('data-ii');
        picked[ii] = !picked[ii];
        if (picked[ii]) selOrder.push(ii);
        else selOrder = selOrder.filter(function (x) { return x !== ii; });
        b.classList.toggle('on', !!picked[ii]);
        refreshTotal();
        submit.disabled = selOrder.length === 0;
      };
    });

    submit.onclick = function () {
      var required = s.required || [];
      var chosenSet = Object.keys(picked).filter(function (k) { return picked[k]; }).map(Number);
      var missed = required.filter(function (r) { return chosenSet.indexOf(r) === -1; });
      var extra = chosenSet.filter(function (c) { return required.indexOf(c) === -1; });
      var orderOk = !ordered || selOrder.join(',') === required.join(',');
      var pass = missed.length === 0 && extra.length === 0 && orderOk;

      Array.prototype.forEach.call(host.querySelectorAll('.check-item'), function (b, bi) {
        b.disabled = true;
        if (required.indexOf(bi) !== -1 && !picked[bi]) b.style.borderColor = 'var(--bad)';
        if (picked[bi] && required.indexOf(bi) === -1) b.style.borderColor = 'var(--warn)';
      });
      submit.disabled = true;

      var msg = pass
        ? richH(s.passFeedback || '<b>Perfect round.</b> Nothing missed.')
        : richH(s.failFeedback || '<b>Not quite.</b>');
      if (!pass) {
        var detail = [];
        if (missed.length) detail.push('Missed: ' + missed.map(function (m) { return items[m].label; }).join('; '));
        if (extra.length) detail.push('Should not have been included: ' + extra.map(function (m) { return items[m].label; }).join('; '));
        if (ordered && !orderOk && !missed.length && !extra.length) detail.push('The steps are right but the sequence is wrong.');
        if (detail.length) msg += '<br><span class="muted">' + esc(detail.join(' · ')) + '</span>';
      }

      showFeedback(host, pass ? 'good' : 'bad', msg,
        pass ? s.passEffects : s.failEffects,
        'Continue', function () { goTo(i + 1); });
    };
  }

  /* ----- target: dynamic verdict against the three meters ----- */
  function renderTarget(host, s, i) {
    var labels = { guest: 'Guest', team: 'Team', budget: 'Budget' };
    var checks = (s.checks || []).map(function (c) {
      var value = state[c.meter] || 0;
      return { label: c.label || labels[c.meter] || c.meter, value: value, min: c.min, pass: value >= c.min };
    });
    var pass = checks.length > 0 && checks.every(function (c) { return c.pass; });

    var html = textBlock(s);
    html += '<div class="target-grid">';
    checks.forEach(function (c) {
      html += '<div class="target-item ' + (c.pass ? 'ok' : 'no') + '">' +
        '<b>' + (c.pass ? '✓' : '✗') + '</b>' +
        '<span>' + esc(c.label) + '<br><small>' + c.value + ' / needs ' + c.min + '</small></span></div>';
    });
    html += '</div>';
    html += '<div id="fbSlot"></div>' + deltaChips();
    html += '<div class="btn-stack"><button class="btn brass" id="nextBtn">' + (s.cta || 'See the verdict') + '</button></div>';
    host.innerHTML = html;

    var revealed = false;
    host.querySelector('#nextBtn').onclick = function () {
      if (revealed) { goTo(i + 1); return; }
      revealed = true;
      this.style.display = 'none'; // showFeedback injects its own Continue
      var msg = pass
        ? richH(s.passText || '<b>Target met.</b> All three numbers held.')
        : richH(s.failText || '<b>Target missed.</b> One of the numbers slipped — study what happened.');
      showFeedback(host, pass ? 'good' : 'bad', msg,
        pass ? s.passEffects : s.failEffects,
        'Continue', function () { goTo(i + 1); });
    };
  }

  /* ----- end / chapter summary ----- */
  function renderEnd(ch, s, i) {
    var html = '<div class="card">' +
      '<div class="eyebrow">' + esc(ch.title) + ' — Debrief</div>' +
      '<h2>' + esc(s.title || 'Shift complete') + '</h2>' +
      (s.text || []).map(function (p) { return '<p>' + richH(p) + '</p>'; }).join('') +
      '<div class="summary-grid">' +
        '<div class="s"><b>Guest</b><span>' + state.guest + '</span></div>' +
        '<div class="s"><b>Team</b><span>' + state.team + '</span></div>' +
        '<div class="s"><b>Budget</b><span>' + state.budget + '</span></div>' +
        '<div class="s"><b>Total XP</b><span>' + state.xp + '</span></div>' +
      '</div>' +
      '<div class="btn-stack">' +
        '<button class="btn brass" id="finishCh">' + (s.cta || 'Complete chapter') + '</button>' +
        (ch.cert ? '<button class="btn secondary" id="viewCert">View certificate</button>' : '') +
      '</div>' +
      '</div>';
    screen.innerHTML = html;
    document.getElementById('finishCh').onclick = function () { completeChapter(ch); };
    var vc = document.getElementById('viewCert');
    if (vc) vc.onclick = function () { renderChapterCert(ch); };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Per-chapter certificate ---------- */
  function renderChapterCert(ch) {
    var c = ch.cert || {};
    var date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    var skills = (c.skills || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    screen.innerHTML =
      '<div class="card cert" id="certCard">' +
      '<div class="eyebrow">Certificate of Completion</div>' +
      '<h2>' + esc(BRAND.brandName || 'Hotel Training') + '</h2>' +
      certNameRow() +
      '<p class="cert-lede">This certifies that <b id="certNameText">' + esc(learnerName() || 'the holder') + '</b> has completed the practical training and assessment in</p>' +
      '<p class="cert-competency">' + esc(c.competency || ch.title) + '</p>' +
      '<ul class="cert-skills">' + skills + '</ul>' +
      '<p class="cert-statement">' + esc(c.statement || 'Completed all practical scenarios to standard.') + '</p>' +
      '<div class="summary-grid">' +
        '<div class="s"><b>Guest</b><span>' + state.guest + '</span></div>' +
        '<div class="s"><b>Team</b><span>' + state.team + '</span></div>' +
        '<div class="s"><b>Budget</b><span>' + state.budget + '</span></div>' +
        '<div class="s"><b>Rank</b><span style="font-size:14px">' + esc(rankTitle()) + '</span></div>' +
      '</div>' +
      '<p class="muted">Issued ' + esc(date) + ' · ' + state.xp + ' XP</p>' +
      '<div class="btn-stack">' +
        '<button class="btn brass" id="printCert">Print / Save as PDF</button>' +
        '<button class="btn secondary" id="backDebrief">Back to debrief</button>' +
      '</div>' +
      '</div>';
    document.getElementById('printCert').onclick = function () { window.print(); };
    document.getElementById('backDebrief').onclick = function () { renderScene(); };
    bindCertName();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Certificate ---------- */
  function renderCertificate() {
    var date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    screen.innerHTML =
      '<div class="card cert" id="certCard">' +
      '<div class="eyebrow">Certificate of Completion</div>' +
      '<h2 style="font-size:24px">' + esc(BRAND.brandName || 'Hotel Management') + '</h2>' +
      certNameRow() +
      '<p style="font-size:15px;margin-top:14px">This certifies that <b id="certNameText">' + esc(learnerName() || 'the holder') + '</b> has completed every department —</p>' +
      '<p style="font-size:16px"><b>Porter · Laundry · Housekeeping · Maintenance · Front Desk · Sales &amp; P&amp;L · Supervision</b></p>' +
      '<p style="font-size:15px">— and demonstrated the standards required of</p>' +
      '<p style="font-size:22px;font-weight:800;color:var(--navy);margin:10px 0">Professional Property Manager</p>' +
      '<p class="muted">Issued ' + esc(date) + ' · Final score ' + state.xp + ' XP</p>' +
      '<div class="summary-grid">' +
        '<div class="s"><b>Guest</b><span>' + state.guest + '</span></div>' +
        '<div class="s"><b>Team</b><span>' + state.team + '</span></div>' +
        '<div class="s"><b>Budget</b><span>' + state.budget + '</span></div>' +
        '<div class="s"><b>Chapters</b><span>' + state.done.length + '/' + CHAPTERS.length + '</span></div>' +
      '</div>' +
      '<div class="btn-stack">' +
        '<button class="btn brass" id="printCert">Print / Save as PDF</button>' +
        '<button class="btn secondary" id="backHome">Back to career path</button>' +
      '</div>' +
      '</div>';
    document.getElementById('printCert').onclick = function () { window.print(); };
    document.getElementById('backHome').onclick = renderHome;
    bindCertName();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Glossary modal ---------- */
  var modal = document.getElementById('glossModal');
  var listEl = document.getElementById('glossList');
  var searchEl = document.getElementById('glossSearch');

  function renderGloss(filter) {
    var q = (filter || '').toLowerCase().trim();
    var keys = Object.keys(GLOSSARY).sort();
    var out = '';
    var n = 0;
    keys.forEach(function (k) {
      if (q && k.indexOf(q) === -1 && GLOSSARY[k].toLowerCase().indexOf(q) === -1) return;
      n++;
      out += '<div class="g"><b>' + esc(k) + '</b><span>' + rich(GLOSSARY[k]) + '</span></div>';
    });
    listEl.innerHTML = out || '<div class="gloss-empty">No term matches — try another word.</div>';
    void n;
  }

  document.getElementById('glossFab').onclick = function () {
    renderGloss('');
    searchEl.value = '';
    modal.classList.add('open');
    searchEl.focus();
  };
  document.getElementById('glossClose').onclick = function () { modal.classList.remove('open'); };
  modal.onclick = function (e) { if (e.target === modal) modal.classList.remove('open'); };
  searchEl.oninput = function () { renderGloss(searchEl.value); };

  // inline term taps (delegated)
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('term')) {
      var key = t.getAttribute('data-term');
      renderGloss('');
      searchEl.value = '';
      modal.classList.add('open');
      var target = listEl.querySelector('.g b');
      // highlight matching entry by scrolling
      Array.prototype.forEach.call(listEl.querySelectorAll('.g'), function (g) {
        var b = g.querySelector('b');
        if (b && b.textContent === key) {
          g.style.background = '#fdf3d3';
          g.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
      void target;
    }
  });

  /* ---------- Boot ---------- */
  renderHud();
  if (state.cur) {
    var ci = chapterIndex(state.cur.ch);
    if (ci === -1 || ci >= unlockedCount()) { state.cur = null; save(); renderHome(); }
    else renderScene();
  } else {
    renderHome();
  }
})();

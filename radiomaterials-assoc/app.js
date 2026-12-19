/* ============================================================================
   РАДИОМАТЕРИАЛЫ ЧЕРЕЗ АССОЦИАЦИИ — ИНТЕРАКТИВНЫЙ ДВИЖОК
   ============================================================================ */

const STORAGE_KEY = 'rm_assoc_state_v1';

let state = {
  theme: 'light',
  learned: [],
  flippedCount: 0,
  drillsDone: 0,
  bestQuiz: null
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...state, ...JSON.parse(raw) };
  } catch (e) {}
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  updateStats();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
  const btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = state.theme === 'dark' ? '☀️ Светлая' : '🌙 Тёмная';
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  saveState();
}

function resetProgress() {
  if (!confirm('Сбросить прогресс изучения (отметки «Выучил», флеш-карты и рекорды)?')) return;
  state.learned = [];
  state.flippedCount = 0;
  state.drillsDone = 0;
  state.bestQuiz = null;
  saveState();
  renderRooms();
  render108List();
  renderFlipCard();
}

/* ==================== NAVIGATION ==================== */
function switchSection(secId) {
  document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
  const target = document.getElementById('sec-' + secId);
  if (target) target.classList.add('active');
  document.querySelectorAll('#mainNav .nav-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.sec === secId);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchCardsTab(sub) {
  ['flip', 'quiz', 'all108'].forEach((id) => {
    const el = document.getElementById('cards-' + id);
    if (el) el.style.display = id === sub ? 'block' : 'none';
  });
  document.querySelectorAll('#cardsSubTabs .pill').forEach((p) => {
    p.classList.toggle('active', p.dataset.sub === sub);
  });
  if (sub === 'flip') renderFlipCard();
  if (sub === 'all108') render108List();
}

function openRoomFlashcards(topic) {
  switchSection('cards');
  switchCardsTab('flip');
  const sel = document.getElementById('flipTopicSelect');
  if (sel) {
    sel.value = String(topic);
    resetFlipDeck();
  }
}

/* ==================== STATS & MEMORY PALACE ==================== */
function updateStats() {
  const learnedCount = state.learned.length;
  const pct = Math.round((learnedCount / EXAM_108.length) * 100);
  const elLearned = document.getElementById('statLearned');
  const elBar = document.getElementById('barLearned');
  const elBest = document.getElementById('statQuizBest');
  const elFlip = document.getElementById('statFlipped');
  const elDrills = document.getElementById('statDrills');
  if (elLearned) elLearned.textContent = `${learnedCount} / ${EXAM_108.length}`;
  if (elBar) elBar.style.width = `${pct}%`;
  if (elBest) elBest.textContent = state.bestQuiz !== null ? `${state.bestQuiz}%` : '—';
  if (elFlip) elFlip.textContent = String(state.flippedCount);
  if (elDrills) elDrills.textContent = String(state.drillsDone);
  renderRooms();
}

function renderRooms() {
  const grid = document.getElementById('roomsGrid');
  if (!grid) return;
  const learnedSet = new Set(state.learned);
  grid.innerHTML = MEMORY_ROOMS.map((room) => {
    const qs = EXAM_108.filter((q) => q.t === room.topic);
    const done = qs.filter((q) => learnedSet.has(q.n)).length;
    const pct = Math.round((done / qs.length) * 100);
    return `
      <div class="card card-interactive room-card" style="--room-color:${room.color}" onclick="openRoomFlashcards(${room.topic})">
        <div class="room-head">
          <div class="room-emoji">${room.icon}</div>
          <div>
            <div class="room-title">${escapeHtml(room.name)}</div>
            <div class="room-range">${escapeHtml(room.range)}</div>
          </div>
        </div>
        <p class="muted-sm">${escapeHtml(room.metaphor)}</p>
        <div class="room-meta">
          <span>Закреплено: ${done} / ${qs.length}</span>
          <span>${pct}%</span>
        </div>
        <div class="progress-track" style="margin-top:6px;">
          <div class="progress-fill" style="width:${pct}%; background:${room.color}"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderGotchasAssoc() {
  const box = document.getElementById('gotchasAssocList');
  if (!box) return;
  box.innerHTML = GOTCHAS.map((g, idx) => {
    const a = GOTCHA_ASSOC[idx] || { icon: '💡', hook: g.q, assoc: g.a };
    return `
      <div class="gotcha-item">
        <div class="gotcha-top"><span>${a.icon}</span><span>${escapeHtml(a.hook)}</span></div>
        <div class="gotcha-q">Вопрос: ${escapeHtml(g.q.replaceAll('\\sqrt', '√').replaceAll('\\frac', ''))}</div>
        <div class="gotcha-a">${escapeHtml(a.assoc)}</div>
      </div>
    `;
  }).join('');
}

/* ==================== 1. RESISTOR MNEMONIC LAB & STORIES ==================== */
let bandCount = 4;
let selectedBands = ['yellow', 'violet', 'red', 'gold', 'brown', 'brown']; // 4,7 кОм ±5%
let colorDrillTarget = null;

function formatOhms(val) {
  if (val >= 1e9) return `${Number((val / 1e9).toFixed(3))} ГОм`;
  if (val >= 1e6) return `${Number((val / 1e6).toFixed(3))} МОм`;
  if (val >= 1e3) return `${Number((val / 1e3).toFixed(3))} кОм`;
  return `${Number(val.toFixed(3))} Ом`;
}

function setBandCount(n) {
  bandCount = n;
  [4, 5, 6].forEach((k) => {
    const btn = document.getElementById('btnBand' + k);
    if (btn) btn.className = k === n ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  });
  if (n === 4) selectedBands = ['yellow', 'violet', 'red', 'gold', 'brown', 'brown'];
  if (n === 5) selectedBands = ['brown', 'black', 'black', 'red', 'brown', 'brown'];
  if (n === 6) selectedBands = ['red', 'violet', 'black', 'orange', 'brown', 'red'];
  renderResistorLab();
}

function getBandMeta(id) {
  return COLOR_BANDS.find((c) => c.id === id) || COLOR_BANDS[0];
}

function renderResistorSvg(bandIds) {
  const positions = bandIds.length === 4 ? [82, 114, 146, 206]
    : bandIds.length === 5 ? [74, 102, 130, 158, 210]
    : [70, 96, 122, 148, 192, 220];

  const stripes = bandIds.map((id, i) => {
    const c = getBandMeta(id);
    const w = i === bandIds.length - 1 && bandIds.length <= 5 ? 14 : 11;
    return `<rect x="${positions[i]}" y="22" width="${w}" height="56" rx="2" fill="${c.hex}" stroke="rgba(0,0,0,0.22)" stroke-width="1"/>`;
  }).join('');

  return `
    <svg viewBox="0 0 300 100" width="280" height="94" aria-label="Резистор с цветовой маркировкой">
      <line x1="8" y1="50" x2="54" y2="50" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
      <line x1="246" y1="50" x2="292" y2="50" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
      <rect x="52" y="20" width="196" height="60" rx="18" fill="#e9d5b5" stroke="#b08d57" stroke-width="2.5"/>
      ${stripes}
    </svg>
  `;
}

function renderResistorLab() {
  const active = selectedBands.slice(0, bandCount);
  const svgWrap = document.getElementById('resistorSvgWrap');
  if (svgWrap) svgWrap.innerHTML = renderResistorSvg(active);

  const digitBands = bandCount === 4 ? [0, 1] : [0, 1, 2];
  const multIdx = bandCount === 4 ? 2 : 3;
  const tolIdx = bandCount === 4 ? 3 : 4;
  const tcrIdx = bandCount === 6 ? 5 : -1;

  const digitsStr = digitBands.map((i) => getBandMeta(active[i]).digit).join('');
  const multBand = getBandMeta(active[multIdx]);
  const tolBand = getBandMeta(active[tolIdx]);
  const tcrBand = tcrIdx >= 0 ? getBandMeta(active[tcrIdx]) : null;
  const ohms = Number(digitsStr) * multBand.mult;

  const valEl = document.getElementById('resistorValue');
  const expEl = document.getElementById('resistorExplain');
  if (valEl) {
    valEl.textContent = `${formatOhms(ohms)} ${tolBand.tol || ''}${tcrBand && tcrBand.tcr ? ` (${tcrBand.tcr} ppm/°C)` : ''}`;
  }
  if (expEl) {
    expEl.textContent = `Цифры «${digitsStr}» × ${multBand.multLbl.replace('×', '')} = ${formatOhms(ohms)}. Допуск: ${tolBand.name.toLowerCase()} (${tolBand.tol}).`;
  }

  const roles = bandCount === 4
    ? [
        { label: '1-я цифра', type: 'digit1' },
        { label: '2-я цифра', type: 'digit' },
        { label: 'Множитель', type: 'mult' },
        { label: 'Допуск (справа)', type: 'tol' }
      ]
    : bandCount === 5
    ? [
        { label: '1-я цифра', type: 'digit1' },
        { label: '2-я цифра', type: 'digit' },
        { label: '3-я цифра', type: 'digit' },
        { label: 'Множитель', type: 'mult' },
        { label: 'Допуск', type: 'tol' }
      ]
    : [
        { label: '1-я цифра', type: 'digit1' },
        { label: '2-я цифра', type: 'digit' },
        { label: '3-я цифра', type: 'digit' },
        { label: 'Множитель', type: 'mult' },
        { label: 'Допуск', type: 'tol' },
        { label: 'ТКС (ppm/°C)', type: 'tcr' }
      ];

  const selBox = document.getElementById('bandSelectors');
  if (selBox) {
    selBox.innerHTML = roles.map((role, idx) => {
      const options = COLOR_BANDS.filter((c) => {
        if (role.type === 'digit1') return c.digit !== null && c.digit > 0;
        if (role.type === 'digit') return c.digit !== null;
        if (role.type === 'mult') return c.mult !== null;
        if (role.type === 'tol') return c.tol !== null;
        if (role.type === 'tcr') return c.tcr !== null;
        return true;
      });
      const current = active[idx];
      const mn = COLOR_MNEMONICS[current];
      return `
        <div class="band-col">
          <label>${role.label}</label>
          <select class="select-input" onchange="onBandChange(${idx}, this.value)">
            ${options.map((c) => `<option value="${c.id}" ${c.id === current ? 'selected' : ''}>${c.name}${role.type.startsWith('digit') ? ` (${c.digit})` : role.type === 'mult' ? ` (${c.multLbl})` : role.type === 'tol' ? ` (${c.tol})` : ` (${c.tcr} ppm)`}</option>`).join('')}
          </select>
          <div class="band-mnemo"><strong>${mn.icon} ${mn.phrase}</strong><br><span style="color:var(--text-muted)">${mn.tip}</span></div>
        </div>
      `;
    }).join('');
  }
}

function onBandChange(idx, colorId) {
  selectedBands[idx] = colorId;
  renderResistorLab();
}

function startColorDrill() {
  const d1Pool = COLOR_BANDS.filter((c) => c.digit >= 1 && c.digit <= 9);
  const d2Pool = COLOR_BANDS.filter((c) => c.digit !== null);
  const mPool = COLOR_BANDS.filter((c) => ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'gold'].includes(c.id));
  const tPool = COLOR_BANDS.filter((c) => ['brown', 'red', 'gold', 'silver'].includes(c.id));

  const b1 = d1Pool[Math.floor(Math.random() * d1Pool.length)];
  const b2 = d2Pool[Math.floor(Math.random() * d2Pool.length)];
  const b3 = mPool[Math.floor(Math.random() * mPool.length)];
  const b4 = tPool[Math.floor(Math.random() * tPool.length)];

  const exactOhms = (b1.digit * 10 + b2.digit) * b3.mult;
  const correctLabel = `${formatOhms(exactOhms)} ${b4.tol}`;

  const wrongs = new Set([correctLabel]);
  while (wrongs.size < 4) {
    const f1 = d1Pool[Math.floor(Math.random() * d1Pool.length)];
    const f2 = d2Pool[Math.floor(Math.random() * d2Pool.length)];
    const f3 = mPool[Math.floor(Math.random() * mPool.length)];
    const f4 = tPool[Math.floor(Math.random() * tPool.length)];
    wrongs.add(`${formatOhms((f1.digit * 10 + f2.digit) * f3.mult)} ${f4.tol}`);
  }
  const opts = Array.from(wrongs).sort(() => Math.random() - 0.5);
  colorDrillTarget = { bands: [b1, b2, b3, b4], correctLabel, opts };

  const box = document.getElementById('colorDrillBox');
  box.style.display = 'block';
  box.innerHTML = `
    <div class="card-head-row" style="margin-bottom:8px;">
      <strong>🎲 Угадай номинал по полосам!</strong>
      <div class="btn-row">
        <button class="btn btn-sm btn-warn" onclick="showColorDrillHint()">💡 Подсказка-образы</button>
        <button class="btn btn-sm" onclick="document.getElementById('colorDrillBox').style.display='none'">Закрыть</button>
      </div>
    </div>
    <div style="display:flex; justify-content:center; margin:8px 0;">${renderResistorSvg([b1.id, b2.id, b3.id, b4.id])}</div>
    <div style="text-align:center; font-size:13px; color:var(--text-muted); margin-bottom:8px;">
      Полосы: <strong>${b1.name}</strong> — <strong>${b2.name}</strong> — <strong>${b3.name}</strong> — <strong>${b4.name}</strong>
    </div>
    <div id="colorDrillHint"></div>
    <div class="quiz-options">
      ${opts.map((o, i) => `<button class="quiz-opt" onclick="answerColorDrill(${i}, this)">${escapeHtml(o)}</button>`).join('')}
    </div>
    <div id="colorDrillResult"></div>
  `;
}

function showColorDrillHint() {
  if (!colorDrillTarget) return;
  const h = document.getElementById('colorDrillHint');
  const items = colorDrillTarget.bands.map((b, i) => {
    const m = COLOR_MNEMONICS[b.id];
    const role = ['1-я цифра', '2-я цифра', 'Множитель', 'Допуск'][i];
    return `<div><strong>${role} (${b.name}):</strong> ${m.icon} ${m.phrase}</div>`;
  }).join('');
  h.innerHTML = `<div class="hint-box">${items}</div>`;
}

function answerColorDrill(idx, btn) {
  if (!colorDrillTarget) return;
  const chosen = colorDrillTarget.opts[idx];
  const isOk = chosen === colorDrillTarget.correctLabel;
  document.querySelectorAll('#colorDrillBox .quiz-opt').forEach((b, i) => {
    b.disabled = true;
    if (colorDrillTarget.opts[i] === colorDrillTarget.correctLabel) b.classList.add('correct');
    else if (i === idx && !isOk) b.classList.add('wrong');
  });
  if (isOk) {
    state.drillsDone += 1;
    saveState();
  }
  const [b1, b2, b3, b4] = colorDrillTarget.bands;
  document.getElementById('colorDrillResult').innerHTML = `
    <div class="feedback-box ${isOk ? 'feedback-ok' : 'feedback-bad'}">
      <strong>${isOk ? '✅ Точно в цель!' : '❌ Почти!'}</strong>
      Ответ: <strong>${escapeHtml(colorDrillTarget.correctLabel)}</strong>
      (${b1.digit}${b2.digit} × ${b3.multLbl.replace('×', '')}, ${b4.tol}).
      <div style="margin-top:8px;"><button class="btn btn-primary btn-sm" onclick="startColorDrill()">Ещё резистор →</button></div>
    </div>
  `;
}

function renderColorCheatAndStories() {
  const cheat = document.getElementById('colorCheatGrid');
  if (cheat) {
    cheat.innerHTML = COLOR_BANDS.map((c) => {
      const m = COLOR_MNEMONICS[c.id];
      return `
        <div class="color-chip">
          <div class="color-dot" style="background:${c.hex}; color:${c.text};">${c.digit !== null ? c.digit : m.icon}</div>
          <div>
            <strong>${c.name}</strong> — ${escapeHtml(m.phrase)}
          </div>
        </div>
      `;
    }).join('');
  }
  const stories = document.getElementById('markingStoriesGrid');
  if (stories) {
    stories.innerHTML = MARKING_STORIES.map((s) => `
      <div class="card">
        <span class="badge badge-purple">${escapeHtml(s.badge)}</span>
        <h3 style="margin:8px 0 6px;">${s.icon} ${escapeHtml(s.title)}</h3>
        <p style="font-size:14px;">${s.story}</p>
        <div class="hook-pill">📌 Якорь: ${escapeHtml(s.hook)}</div>
      </div>
    `).join('');
  }
}

/* ==================== 2. GOST GALLERY & DRILL ==================== */
let currentGostDrill = null;

function renderGostGallery(cat = 'all') {
  const grid = document.getElementById('gostGallery');
  if (!grid) return;
  const list = cat === 'all' ? GOST_SYMBOLS : GOST_SYMBOLS.filter((s) => s.cat === cat);
  grid.innerHTML = list.map((s) => {
    const m = GOST_MNEMONICS[s.id] || { icon: '📐', look: s.title, hook: s.desc };
    return `
      <div class="card">
        <div class="gost-svg-box">${s.svg}</div>
        <span class="badge badge-blue">${escapeHtml(s.std)}</span>
        <h3 style="font-size:15px; margin:6px 0 4px;">${escapeHtml(s.title)}</h3>
        <div class="gost-look">${m.icon} Похоже на: ${escapeHtml(m.look)}</div>
        <div class="hook-pill">💡 ${escapeHtml(m.hook)}</div>
      </div>
    `;
  }).join('');
}

function filterGost(cat, btn) {
  document.querySelectorAll('#gostFilterPills .pill').forEach((p) => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderGostGallery(cat);
}

function nextGostDrill() {
  const item = GOST_SYMBOLS[Math.floor(Math.random() * GOST_SYMBOLS.length)];
  const pool = GOST_SYMBOLS.filter((s) => s.id !== item.id).sort(() => Math.random() - 0.5).slice(0, 3);
  const opts = [item, ...pool].sort(() => Math.random() - 0.5);
  currentGostDrill = { item, opts };

  const box = document.getElementById('gostDrillBox');
  box.innerHTML = `
    <div style="display:flex; flex-direction:column; align-items:center; gap:10px;">
      <div class="gost-svg-box" style="width:100%; max-width:300px; padding:16px;">${item.svg}</div>
      <button class="btn btn-sm btn-warn" onclick="showGostDrillHint()">💡 Подсказка-образ</button>
    </div>
    <div id="gostDrillHint"></div>
    <div class="quiz-options">
      ${opts.map((o, i) => `<button class="quiz-opt" onclick="answerGostDrill(${i})">${escapeHtml(o.title)}</button>`).join('')}
    </div>
    <div id="gostDrillResult"></div>
  `;
}

function showGostDrillHint() {
  if (!currentGostDrill) return;
  const m = GOST_MNEMONICS[currentGostDrill.item.id];
  document.getElementById('gostDrillHint').innerHTML = `
    <div class="hint-box">${m.icon} <strong>Образ:</strong> ${escapeHtml(m.look)} — ${escapeHtml(m.hook)}</div>
  `;
}

function answerGostDrill(idx) {
  if (!currentGostDrill) return;
  const chosen = currentGostDrill.opts[idx];
  const isOk = chosen.id === currentGostDrill.item.id;
  document.querySelectorAll('#gostDrillBox .quiz-opt').forEach((b, i) => {
    b.disabled = true;
    if (currentGostDrill.opts[i].id === currentGostDrill.item.id) b.classList.add('correct');
    else if (i === idx && !isOk) b.classList.add('wrong');
  });
  if (isOk) {
    state.drillsDone += 1;
    saveState();
  }
  const m = GOST_MNEMONICS[currentGostDrill.item.id];
  document.getElementById('gostDrillResult').innerHTML = `
    <div class="feedback-box ${isOk ? 'feedback-ok' : 'feedback-bad'}">
      <strong>${isOk ? '✅ Верно!' : '❌ Нет, это: ' + escapeHtml(currentGostDrill.item.title)}</strong><br>
      ${m.icon} <strong>Запоминалка:</strong> ${escapeHtml(m.look)} — ${escapeHtml(m.hook)}
    </div>
  `;
}

/* ==================== 3. PRINCIPLES ("КИНО В ГОЛОВЕ") ==================== */
function renderPrinciples(topic = 'all') {
  const grid = document.getElementById('principlesGrid');
  if (!grid) return;
  const list = topic === 'all' ? PRINCIPLE_MNEMONICS : PRINCIPLE_MNEMONICS.filter((p) => p.topic === Number(topic));
  grid.innerHTML = list.map((p) => `
    <div class="card">
      <span class="badge badge-green">Тема ${p.topic}</span>
      <h3 style="margin:8px 0 4px;">${p.icon} ${escapeHtml(p.title)}</h3>
      <div class="scene-analogy">🎬 ${p.analogy}</div>
      <ul class="scene-list">
        ${p.mapping.map((m) => `<li>${m}</li>`).join('')}
      </ul>
      <div class="hook-pill">📌 Запомнить: ${escapeHtml(p.hook)}</div>
    </div>
  `).join('');
}

function filterPrinciples(topic, btn) {
  document.querySelectorAll('#principleFilterPills .pill').forEach((p) => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderPrinciples(topic);
}

/* ==================== 4. MATERIAL DUELS ==================== */
function renderDuels(cat = 'all') {
  const grid = document.getElementById('duelsGrid');
  if (!grid) return;
  const list = cat === 'all' ? MATERIAL_DUELS : MATERIAL_DUELS.filter((d) => d.cat === cat);
  grid.innerHTML = list.map((d) => `
    <div class="card">
      <div class="card-head-row" style="margin-bottom:6px;">
        <h3>${d.icon} ${escapeHtml(d.vs)}</h3>
        <span class="badge badge-warn">🥊 ${escapeHtml(d.metaphor)}</span>
      </div>
      <div class="duel-cols">
        <div class="duel-side">
          <h4>${escapeHtml(d.left.name)}</h4>
          <p>${d.left.traits}</p>
        </div>
        <div class="duel-side">
          <h4>${escapeHtml(d.right.name)}</h4>
          <p>${d.right.traits}</p>
        </div>
      </div>
      <div class="hook-pill">⚡ Крючок для зачёта: ${escapeHtml(d.hook)}</div>
    </div>
  `).join('');
}

function filterDuels(cat, btn) {
  document.querySelectorAll('#duelFilterPills .pill').forEach((p) => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderDuels(cat);
}

/* ==================== 5. QUANTITIES & UNIT DRILL ==================== */
let currentUnitDrill = null;

function renderQuantities(topic = 'all') {
  const grid = document.getElementById('quantitiesGrid');
  if (!grid) return;
  const list = topic === 'all' ? QUANTITIES : QUANTITIES.filter((q) => q.topic === topic);
  grid.innerHTML = list.map((q) => {
    const hook = QUANTITY_MNEMONICS[q.sym] || q.meaning;
    return `
      <div class="card">
        <div class="card-head-row" style="margin-bottom:6px;">
          <span class="qty-sym">${escapeHtml(q.sym)}</span>
          <span class="badge badge-pink">${escapeHtml(q.topic)}</span>
        </div>
        <h3 style="font-size:15px; margin-bottom:4px;">${escapeHtml(q.name)}</h3>
        <div class="qty-unit">Размерность: ${escapeHtml(q.unit)}</div>
        <div class="hook-pill">🧠 ${escapeHtml(hook)}</div>
      </div>
    `;
  }).join('');
}

function filterQuantities(topic, btn) {
  document.querySelectorAll('#qtyFilterPills .pill').forEach((p) => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderQuantities(topic);
}

function nextUnitDrill() {
  const item = QUANTITIES[Math.floor(Math.random() * QUANTITIES.length)];
  const uniqueUnits = Array.from(new Set(QUANTITIES.map((q) => q.unit).filter((u) => u !== item.unit)))
    .sort(() => Math.random() - 0.5).slice(0, 3);
  const opts = [item.unit, ...uniqueUnits].sort(() => Math.random() - 0.5);
  currentUnitDrill = { item, opts };

  const box = document.getElementById('unitDrillBox');
  box.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <span class="qty-sym">${escapeHtml(item.sym)}</span>
        <strong style="margin-left:8px; font-size:16px;">${escapeHtml(item.name)}</strong>
      </div>
      <button class="btn btn-sm btn-warn" onclick="showUnitDrillHint()">💡 Подсказка-образ</button>
    </div>
    <div id="unitDrillHint"></div>
    <div class="quiz-options">
      ${opts.map((u, i) => `<button class="quiz-opt" onclick="answerUnitDrill(${i})">${escapeHtml(u)}</button>`).join('')}
    </div>
    <div id="unitDrillResult"></div>
  `;
}

function showUnitDrillHint() {
  if (!currentUnitDrill) return;
  const raw = QUANTITY_MNEMONICS[currentUnitDrill.item.sym] || currentUnitDrill.item.meaning;
  const masked = raw.split('→')[0];
  document.getElementById('unitDrillHint').innerHTML = `
    <div class="hint-box">💡 <strong>Подсказка:</strong> ${escapeHtml(masked)}</div>
  `;
}

function answerUnitDrill(idx) {
  if (!currentUnitDrill) return;
  const chosen = currentUnitDrill.opts[idx];
  const isOk = chosen === currentUnitDrill.item.unit;
  document.querySelectorAll('#unitDrillBox .quiz-opt').forEach((b, i) => {
    b.disabled = true;
    if (currentUnitDrill.opts[i] === currentUnitDrill.item.unit) b.classList.add('correct');
    else if (i === idx && !isOk) b.classList.add('wrong');
  });
  if (isOk) {
    state.drillsDone += 1;
    saveState();
  }
  const hook = QUANTITY_MNEMONICS[currentUnitDrill.item.sym] || currentUnitDrill.item.meaning;
  document.getElementById('unitDrillResult').innerHTML = `
    <div class="feedback-box ${isOk ? 'feedback-ok' : 'feedback-bad'}">
      <strong>${isOk ? '✅ Правильно!' : '❌ Правильная размерность: ' + escapeHtml(currentUnitDrill.item.unit)}</strong><br>
      🧠 ${escapeHtml(hook)}
    </div>
  `;
}

/* ==================== 6A. 3D FLIP FLASHCARDS (ALL 108) ==================== */
let flipDeck = [];
let flipIdx = 0;
let isFlipped = false;
let flipHintShown = false;

function buildFlipDeck() {
  const mode = document.getElementById('flipTopicSelect')?.value || 'all';
  const learnedSet = new Set(state.learned);
  if (mode === 'all') flipDeck = [...EXAM_108];
  else if (mode === 'unlearned') flipDeck = EXAM_108.filter((q) => !learnedSet.has(q.n));
  else flipDeck = EXAM_108.filter((q) => q.t === Number(mode));
}

function resetFlipDeck() {
  buildFlipDeck();
  flipIdx = 0;
  isFlipped = false;
  flipHintShown = false;
  renderFlipCard();
}

function shuffleFlipDeck() {
  if (!flipDeck.length) buildFlipDeck();
  flipDeck.sort(() => Math.random() - 0.5);
  flipIdx = 0;
  isFlipped = false;
  flipHintShown = false;
  renderFlipCard();
}

function toggleFlipCard() {
  isFlipped = !isFlipped;
  if (isFlipped) {
    state.flippedCount += 1;
    saveState();
  }
  const card = document.getElementById('activeFlipCard');
  if (card) card.classList.toggle('flipped', isFlipped);
}

function showFlipHint(ev) {
  ev.stopPropagation();
  flipHintShown = true;
  renderFlipCard();
}

function stepFlip(delta) {
  if (!flipDeck.length) return;
  flipIdx = (flipIdx + delta + flipDeck.length) % flipDeck.length;
  isFlipped = false;
  flipHintShown = false;
  renderFlipCard();
}

function markCardLearned(n, learned, advance = true) {
  const set = new Set(state.learned);
  if (learned) set.add(n);
  else set.delete(n);
  state.learned = Array.from(set).sort((a, b) => a - b);
  saveState();
  if (advance) stepFlip(1);
  else renderFlipCard();
}

function renderFlipCard() {
  const stage = document.getElementById('flipStage');
  const counter = document.getElementById('flipCounter');
  if (!stage) return;

  if (!flipDeck.length) {
    counter.textContent = '0 карточек';
    stage.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>🎉 В этой подборке все вопросы уже выучены!</h3><p class="muted-sm">Выбери другую комнату или «Все 108 вопросов» для повторения.</p></div>`;
    return;
  }

  if (flipIdx >= flipDeck.length) flipIdx = 0;
  const item = flipDeck[flipIdx];
  const assoc = EXAM_108_ASSOC[item.n] || { icon: '💡', title: 'Образ', assoc: item.a, hook: '' };
  const isLearned = state.learned.includes(item.n);

  counter.textContent = `Карточка ${flipIdx + 1} из ${flipDeck.length} (Билет №${item.n})`;

  stage.innerHTML = `
    <div class="flip-wrap">
      <div class="flip-scene" onclick="toggleFlipCard()">
        <div class="flip-card${isFlipped ? ' flipped' : ''}" id="activeFlipCard">
          <div class="flip-face front">
            <div class="flip-q-num">
              <span class="badge badge-purple">Билет №${item.n} · Тема ${item.t}</span>
              <span class="badge ${isLearned ? 'badge-green' : 'badge-warn'}">${isLearned ? '✅ Выучено' : '⏳ В процессе'}</span>
            </div>
            <div class="flip-question">${escapeHtml(item.q)}</div>
            <div>
              ${flipHintShown
                ? `<div class="flip-hint-preview">${assoc.icon} Намёк-образ: ${escapeHtml(assoc.title)}</div>`
                : `<div style="text-align:center; margin-bottom:10px;"><button class="btn btn-sm btn-warn" onclick="showFlipHint(event)">💡 Подсказать образ (не переворачивая)</button></div>`
              }
              <div class="flip-footer-tip">Нажми на карточку (или Пробел), чтобы перевернуть 🔄</div>
            </div>
          </div>
          <div class="flip-face back">
            <div>
              <div class="flip-q-num">
                <span class="badge badge-purple">Билет №${item.n} · Ассоциация</span>
                <span class="badge badge-green">Нажми, чтобы вернуть</span>
              </div>
              <div class="flip-back-title">${assoc.icon} ${escapeHtml(assoc.title)}</div>
              <div class="flip-back-assoc">${escapeHtml(assoc.assoc)}</div>
              <div class="hook-pill">📌 Крючок: ${escapeHtml(assoc.hook)}</div>
              <div class="flip-official">
                <strong>📘 Точный ответ для преподавателя:</strong><br>${escapeHtml(item.a)}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="flip-controls">
        <button class="btn" onclick="stepFlip(-1)">← Назад</button>
        <div class="btn-row">
          <button class="btn btn-warn" onclick="markCardLearned(${item.n}, false, true)">🔁 Повторить позже</button>
          <button class="btn btn-success" onclick="markCardLearned(${item.n}, true, true)">✅ Запомнил! →</button>
        </div>
        <button class="btn" onclick="stepFlip(1)">Вперёд →</button>
      </div>
    </div>
  `;
}

/* ==================== 6B. ASSOCIATION QUIZ ==================== */
let quizItems = [];
let quizIdx = 0;
let quizScore = 0;

function startAssocQuiz() {
  const mode = document.getElementById('quizCatSelect')?.value || 'all';
  let pool = [];
  if (mode === 'all') pool = [...ASSOC_QUIZ].sort(() => Math.random() - 0.5).slice(0, 15);
  else if (mode === 'all42') pool = [...ASSOC_QUIZ].sort(() => Math.random() - 0.5);
  else pool = ASSOC_QUIZ.filter((q) => q.cat === mode).sort(() => Math.random() - 0.5);

  quizItems = pool;
  quizIdx = 0;
  quizScore = 0;
  renderQuizQuestion();
}

function renderQuizQuestion() {
  const area = document.getElementById('quizArea');
  if (!area) return;

  if (quizIdx >= quizItems.length) {
    const pct = Math.round((quizScore / quizItems.length) * 100);
    if (state.bestQuiz === null || pct > state.bestQuiz) {
      state.bestQuiz = pct;
      saveState();
    }
    area.innerHTML = `
      <div style="text-align:center; padding:24px 10px;">
        <div style="font-size:44px; margin-bottom:8px;">${pct >= 80 ? '🏆' : pct >= 60 ? '💪' : '🧠'}</div>
        <h2>Результат: ${quizScore} из ${quizItems.length} (${pct}%)</h2>
        <p class="muted-sm" style="margin-bottom:16px;">${pct >= 80 ? 'Отлично! Ассоциации сработали — на зачёте будешь отвечать на автомате!' : 'Хороший старт! Пройди ещё раз или закрепи слабые места через 3D флеш-карты.'}</p>
        <button class="btn btn-primary" onclick="startAssocQuiz()">🔁 Пройти заново</button>
      </div>
    `;
    return;
  }

  const q = quizItems[quizIdx];
  const pct = Math.round((quizIdx / quizItems.length) * 100);
  area.innerHTML = `
    <div style="display:flex; justify-content:space-between; font-size:13px; color:var(--text-muted); margin-bottom:6px;">
      <span>Вопрос ${quizIdx + 1} из ${quizItems.length}</span>
      <span>Верно: ${quizScore}</span>
    </div>
    <div class="progress-track" style="margin-bottom:14px;"><div class="progress-fill" style="width:${pct}%"></div></div>
    <h3 style="font-size:17px; line-height:1.4;">${escapeHtml(q.q)}</h3>
    <div class="quiz-options">
      ${q.opts.map((opt, i) => `<button class="quiz-opt" onclick="answerAssocQuiz(${i})">${escapeHtml(opt)}</button>`).join('')}
    </div>
    <div id="quizFeedback"></div>
  `;
}

function answerAssocQuiz(idx) {
  const q = quizItems[quizIdx];
  const isOk = idx === q.ans;
  if (isOk) quizScore += 1;
  document.querySelectorAll('#quizArea .quiz-opt').forEach((b, i) => {
    b.disabled = true;
    if (i === q.ans) b.classList.add('correct');
    else if (i === idx && !isOk) b.classList.add('wrong');
  });
  document.getElementById('quizFeedback').innerHTML = `
    <div class="feedback-box ${isOk ? 'feedback-ok' : 'feedback-bad'}">
      <strong>${isOk ? '✅ Верно!' : '❌ Не совсем!'}</strong> ${escapeHtml(q.exp)}
      <div style="margin-top:10px;">
        <button class="btn btn-primary btn-sm" onclick="quizIdx++; renderQuizQuestion();">${quizIdx + 1 < quizItems.length ? 'Следующий вопрос →' : 'Показать результат 🏆'}</button>
      </div>
    </div>
  `;
}

/* ==================== 6C. ALL 108 LIST ==================== */
let current108Filter = 'all';

function filter108(mode, btn) {
  current108Filter = mode;
  document.querySelectorAll('#q108TopicPills .pill').forEach((p) => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  render108List();
}

function toggleLearned108(n) {
  const set = new Set(state.learned);
  if (set.has(n)) set.delete(n);
  else set.add(n);
  state.learned = Array.from(set).sort((a, b) => a - b);
  saveState();
  render108List();
}

function toggleOfficial108(n) {
  const el = document.getElementById('off108-' + n);
  if (el) el.classList.toggle('open');
}

function render108List() {
  const container = document.getElementById('q108Container');
  if (!container) return;
  const query = (document.getElementById('q108Search')?.value || '').trim().toLowerCase();
  const learnedSet = new Set(state.learned);

  const list = EXAM_108.filter((q) => {
    if (current108Filter === 'unlearned' && learnedSet.has(q.n)) return false;
    if (current108Filter !== 'all' && current108Filter !== 'unlearned' && q.t !== Number(current108Filter)) return false;
    if (query) {
      const a = EXAM_108_ASSOC[q.n] || { title: '', assoc: '', hook: '' };
      const hay = `${q.n} ${q.q} ${q.a} ${a.title} ${a.assoc} ${a.hook}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (!list.length) {
    container.innerHTML = `<div class="card" style="text-align:center;">Ничего не найдено по фильтру.</div>`;
    return;
  }

  container.innerHTML = list.map((q) => {
    const a = EXAM_108_ASSOC[q.n] || { icon: '💡', title: 'Образ', assoc: q.a, hook: '' };
    const isLearned = learnedSet.has(q.n);
    return `
      <div class="q108-card${isLearned ? ' learned' : ''}" id="qcard-${q.n}">
        <div class="q108-top">
          <div>
            <span class="q108-num">№${q.n}</span>
            <span class="q108-q">${escapeHtml(q.q)}</span>
          </div>
          <div class="btn-row" style="flex-shrink:0;">
            <button class="btn btn-sm" onclick="toggleOfficial108(${q.n})">📘 Эталон</button>
            <button class="btn btn-sm ${isLearned ? 'btn-success' : ''}" onclick="toggleLearned108(${q.n})">${isLearned ? '✅ Выучил' : 'Отметить'}</button>
          </div>
        </div>
        <div class="q108-img">${a.icon} ${escapeHtml(a.title)}</div>
        <div class="q108-assoc">${escapeHtml(a.assoc)}</div>
        <div class="hook-pill">📌 ${escapeHtml(a.hook)}</div>
        <div class="q108-official" id="off108-${q.n}">
          <strong>Точный экзаменационный ответ:</strong><br>${escapeHtml(q.a)}
        </div>
      </div>
    `;
  }).join('');
}

/* ==================== GLOBAL SEARCH ==================== */
function initSearch() {
  const input = document.getElementById('globalSearch');
  const box = document.getElementById('searchResults');
  if (!input || !box) return;

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) {
      box.classList.remove('open');
      return;
    }
    const hits = [];

    EXAM_108.forEach((item) => {
      const a = EXAM_108_ASSOC[item.n] || { icon: '💡', title: '', assoc: '', hook: '' };
      if (`${item.n} ${item.q} ${a.title} ${a.assoc} ${a.hook} ${item.a}`.toLowerCase().includes(q)) {
        hits.push({
          cat: `Билет №${item.n} (Т${item.t})`,
          title: `${a.icon} ${a.title} — ${item.q}`,
          snippet: a.hook,
          action: () => {
            switchSection('cards');
            switchCardsTab('all108');
            current108Filter = 'all';
            document.getElementById('q108Search').value = String(item.n);
            render108List();
          }
        });
      }
    });

    PRINCIPLE_MNEMONICS.forEach((p) => {
      if (`${p.title} ${p.analogy} ${p.hook}`.toLowerCase().includes(q)) {
        hits.push({
          cat: 'Кино в голове',
          title: `${p.icon} ${p.title}`,
          snippet: p.hook,
          action: () => { switchSection('principles'); renderPrinciples('all'); }
        });
      }
    });

    MATERIAL_DUELS.forEach((d) => {
      if (`${d.vs} ${d.metaphor} ${d.left.traits} ${d.right.traits} ${d.hook}`.toLowerCase().includes(q)) {
        hits.push({
          cat: 'Дуэль материалов',
          title: `${d.icon} ${d.vs} (${d.metaphor})`,
          snippet: d.hook,
          action: () => { switchSection('materials'); renderDuels('all'); }
        });
      }
    });

    const top = hits.slice(0, 12);
    if (!top.length) {
      box.innerHTML = `<div class="search-item"><div class="search-item-title">Ничего не найдено</div></div>`;
    } else {
      box.innerHTML = top.map((h, i) => `
        <div class="search-item" data-hit="${i}">
          <div class="search-item-cat">${escapeHtml(h.cat)}</div>
          <div class="search-item-title">${escapeHtml(h.title)}</div>
          <div class="search-item-snippet">${escapeHtml(h.snippet)}</div>
        </div>
      `).join('');
      box.querySelectorAll('.search-item').forEach((el, i) => {
        el.addEventListener('click', () => {
          top[i].action();
          box.classList.remove('open');
          input.value = '';
        });
      });
    }
    box.classList.add('open');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) box.classList.remove('open');
  });
}

/* ==================== KEYBOARD SHORTCUTS FOR FLASHCARDS ==================== */
document.addEventListener('keydown', (e) => {
  const secCards = document.getElementById('sec-cards');
  const flipTab = document.getElementById('cards-flip');
  if (!secCards?.classList.contains('active') || flipTab?.style.display === 'none') return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); toggleFlipCard(); }
  if (e.code === 'ArrowRight') stepFlip(1);
  if (e.code === 'ArrowLeft') stepFlip(-1);
});

/* ==================== BOOT ==================== */
function boot() {
  loadState();
  applyTheme();
  updateStats();
  renderGotchasAssoc();
  renderResistorLab();
  renderColorCheatAndStories();
  renderGostGallery('all');
  nextGostDrill();
  renderPrinciples('all');
  renderDuels('all');
  renderQuantities('all');
  nextUnitDrill();
  resetFlipDeck();
  startAssocQuiz();
  render108List();
  initSearch();
}

boot();

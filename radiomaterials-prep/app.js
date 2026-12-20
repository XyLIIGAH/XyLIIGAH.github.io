/* ============================================================================
   ИНТЕРАКТИВНАЯ ЛОГИКА ПЛАТФОРМЫ «РАДИОМАТЕРИАЛЫ — ЗАЧЁТ 100%»
   ============================================================================ */

const STORAGE_KEY = 'radiomaterials_prep_v1';
let state = {
  learned: {},       // { 1: true, ... }
  bestMcq: null,     // "18/20 (90%)"
  freeDone: 0,
  drillsSolved: 0,
  theme: 'light'
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = Object.assign(state, JSON.parse(raw));
  } catch (e) {}
  if (state.theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  updateDashboardStats();
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  updateDashboardStats();
}

function resetProgress() {
  if (!confirm('Сбросить всю статистику (отметки выученных вопросов и рекорды тестов)?')) return;
  state = { learned: {}, bestMcq: null, freeDone: 0, drillsSolved: 0, theme: state.theme };
  saveState();
  render108List();
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  if (state.theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  saveState();
}

function updateDashboardStats() {
  const count = Object.values(state.learned).filter(Boolean).length;
  const elL = document.getElementById('statLearned');
  if (elL) elL.textContent = `${count} / ${EXAM_108.length}`;
  const bar = document.getElementById('barLearned');
  if (bar) bar.style.width = Math.round((count / EXAM_108.length) * 100) + '%';
  const elM = document.getElementById('statMcqScore');
  if (elM) elM.textContent = state.bestMcq || '—';
  const elF = document.getElementById('statFreeDone');
  if (elF) elF.textContent = state.freeDone;
  const elD = document.getElementById('statDrills');
  if (elD) elD.textContent = state.drillsSolved;
  if (typeof updateLeaderboardSelf === 'function') updateLeaderboardSelf();
}

/* ---------- NAVIGATION ---------- */
function switchSection(secId) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('sec-' + secId);
  if (target) target.classList.add('active');
  document.querySelectorAll('#mainNav .nav-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.sec === secId);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchSubTab(group, tabId, btn) {
  document.querySelectorAll(`#sec-${group} .subtab`).forEach(el => el.style.display = 'none');
  const t = document.getElementById(`${group}-${tabId}`);
  if (t) t.style.display = 'block';
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
}

function switchExamTab(tabId) {
  ['mcq', 'free', 'all108'].forEach(id => {
    document.getElementById('exam-' + id).style.display = (id === tabId) ? 'block' : 'none';
    document.getElementById('examTab-' + id).classList.toggle('active', id === tabId);
  });
}

/* ---------- GLOBAL SEARCH ---------- */
function initGlobalSearch() {
  const inp = document.getElementById('globalSearch');
  const box = document.getElementById('searchResults');

  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    if (q.length < 2) { box.classList.remove('open'); box.innerHTML = ''; return; }
    const hits = [];

    EXAM_108.forEach(item => {
      if ((item.q + ' ' + item.a).toLowerCase().includes(q)) {
        hits.push({
          cat: `Вопрос №${item.n} (Т${item.t})`,
          title: item.q,
          snippet: item.a.slice(0, 110) + '…',
          go: () => {
            switchSection('exam');
            switchExamTab('all108');
            document.getElementById('q108Search').value = item.q.slice(0, 22);
            filter108('all');
            render108List(item.n);
          }
        });
      }
    });

    QUANTITIES.forEach(item => {
      if ((item.sym + ' ' + item.name + ' ' + item.unit + ' ' + item.meaning).toLowerCase().includes(q)) {
        hits.push({
          cat: 'Величина / размерность',
          title: `${item.sym} — ${item.name} [${item.unit}]`,
          snippet: item.formula + ' · ' + item.meaning.slice(0, 80),
          go: () => { switchSection('quantities'); }
        });
      }
    });

    MATERIALS.forEach(item => {
      if ((item.name + ' ' + item.params + ' ' + item.uses).toLowerCase().includes(q)) {
        hits.push({
          cat: 'Материал / компонент',
          title: item.name,
          snippet: item.params,
          go: () => { switchSection('materials'); filterMaterials(item.cat); }
        });
      }
    });

    GOST_SYMBOLS.forEach(item => {
      if ((item.title + ' ' + item.code + ' ' + item.desc).toLowerCase().includes(q)) {
        hits.push({
          cat: 'ГОСТ УГО',
          title: item.title,
          snippet: item.desc,
          go: () => { switchSection('gost'); }
        });
      }
    });

    if (!hits.length) {
      box.innerHTML = `<div class="search-item"><div class="search-item-title">Ничего не найдено по «${escapeHtml(inp.value)}»</div></div>`;
    } else {
      box.innerHTML = hits.slice(0, 12).map((h, i) => `
        <div class="search-item" data-idx="${i}">
          <div class="search-item-cat">${h.cat}</div>
          <div class="search-item-title">${formatMath(escapeHtml(h.title))}</div>
          <div class="search-item-snippet">${formatMath(escapeHtml(h.snippet))}</div>
        </div>
      `).join('');
      box.querySelectorAll('.search-item').forEach((el, idx) => {
        el.onclick = () => { hits[idx].go(); box.classList.remove('open'); };
      });
    }
    box.classList.add('open');
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) box.classList.remove('open');
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* ============================================================================
   МАТЕМАТИЧЕСКОЕ ФОРМАТИРОВАНИЕ: СТРОГО ВЕРТИКАЛЬНЫЕ ДРОБИ, КОРНИ, ИНДЕКСЫ
   ============================================================================ */
function extractBraced(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) return { content: str.slice(startIdx + 1, i), end: i + 1 };
    }
  }
  return null;
}

function parseMathCommands(str) {
  let out = '';
  let i = 0;
  while (i < str.length) {
    if (str.startsWith('\\frac{', i)) {
      const num = extractBraced(str, i + 5);
      if (num && str[num.end] === '{') {
        const den = extractBraced(str, num.end);
        if (den) {
          out += `<span class="frac"><span class="frac-num">${parseMathCommands(num.content)}</span><span class="frac-den">${parseMathCommands(den.content)}</span></span>`;
          i = den.end;
          continue;
        }
      }
    }
    if (str.startsWith('\\sqrt{', i)) {
      const body = extractBraced(str, i + 5);
      if (body) {
        out += `<span class="sqrt"><span class="sqrt-rad">√</span><span class="sqrt-body">${parseMathCommands(body.content)}</span></span>`;
        i = body.end;
        continue;
      }
    }
    if (str.startsWith('\\left(', i)) { out += '('; i += 6; continue; }
    if (str.startsWith('\\right)', i)) { out += ')'; i += 7; continue; }
    out += str[i];
    i++;
  }
  return out;
}

function autoConvertInlineFractions(s) {
  // Ordered from most complex to simplest; strictly targets math expressions, not units or word pairs
  const rules = [
    // Square roots with fractions or products inside
    [/√\(\s*([^()\n]+?)\s*\/\s*\(([^()\n]+?)\)\s*\)/g, '\\sqrt{\\frac{$1}{$2}}'],
    [/√\(\s*([^()\n]+?)\s*\/\s*([A-Za-zА-Яа-яЁёα-ωΑ-Ω0-9_·]+)\s*\)/g, '\\sqrt{\\frac{$1}{$2}}'],
    [/√\(([^()\n]+?)\)/g, '\\sqrt{$1}'],
    [/1\s*\/\s*√f\b/g, '\\frac{1}{\\sqrt{f}}'],
    [/1\s*\/\s*\(2π√\(([^)]+)\)\)/g, '\\frac{1}{2π\\sqrt{$1}}'],
    [/1\s*\/\s*\(2π\\sqrt\{([^}]+)\}\)/g, '\\frac{1}{2π\\sqrt{$1}}'],
    [/√\[([^\]]+)\]/g, '\\sqrt{$1}'],
    // Compound parenthesized numerator / denominator
    [/\(\s*m_вл\s*[−-]\s*m_сух\s*\)\s*\/\s*m_сух/g, '\\frac{m_вл − m_сух}{m_сух}'],
    [/\(\s*R_действ\s*[−-]\s*R_ном\s*\)\s*\/\s*R_ном/g, '\\frac{R_действ − R_ном}{R_ном}'],
    [/R₁\s*·?\s*R₂\s*\/\s*\(\s*R₁\s*\+\s*R₂\s*\)/g, '\\frac{R₁·R₂}{R₁ + R₂}'],
    [/k₂\s*·?\s*B²_max\s*·?\s*f²\s*·?\s*V\s*\/\s*ρ/g, 'k₂·\\frac{B_max²·f²·V}{ρ}'],
    [/1000\s*ч\s*\/\s*\(\s*N\s*·\s*λ_доля\s*\)/g, '\\frac{1000 ч}{N · λ_доля}'],
    [/1000\s*\/\s*0,2/g, '\\frac{1000}{0,2}'],
    [/1,63\s*\/\s*3,5/g, '\\frac{1,63}{3,5}'],
    [/μ\s*\/\s*\(\s*1\s*\+\s*μ\s*·\s*l_з\s*\/\s*l_м\s*\)/g, '\\frac{μ}{1 + μ·\\frac{l_з}{l_м}}'],
    [/γ\s*\/\s*\(\s*ωε₀ε\s*\)/g, '\\frac{γ}{ωε₀ε}'],
    [/F_Л\.max\s*\/\s*\(\s*q\s*·\s*v\s*\)/g, '\\frac{F_Л.max}{q·v}'],
    [/B_max\s*\/\s*\(\s*μ₀\s*·?\s*H_max\s*\)/g, '\\frac{B_max}{μ₀·H_max}'],
    [/B\s*\/\s*\(\s*μ₀\s*·?\s*H\s*\)/g, '\\frac{B}{μ₀·H}'],
    [/f_p\s*\/\s*\(\s*2[–…]3\s*\)/g, '\\frac{f_p}{2…3}'],
    [/\(\s*1\s*\/\s*([RСCμρl]|μ₀|ε_эфф)\s*\)\s*·\s*\(\s*([^()\/]+?)\s*\/\s*([^()\/]+?)\s*\)/g, '\\frac{1}{$1}·\\frac{$2}{$3}'],
    [/\(\s*1\s*\/\s*μ₀\s*\)\s*·\s*dB\s*\/\s*dH/g, '\\frac{1}{μ₀}·\\frac{dB}{dH}'],
    [/\(\s*1\s*\/\s*μ₀\s*\)\s*·\s*tg/g, '\\frac{1}{μ₀}·tg'],
    [/\(\s*dT\s*\/\s*dt\s*\)/g, '\\frac{dT}{dt}'],
    [/\(\s*dT\s*\/\s*dx\s*\)/g, '\\frac{dT}{dx}'],
    [/\(\s*l\s*\/\s*b\s*\)/g, '\\frac{l}{b}'],
    [/\(\s*B\s*·\s*H\s*\)\s*\/\s*2/g, '\\frac{B·H}{2}'],
    // Clean known 2-token math ratios (never touch units like кВ/мм, А/м, В/м, Ом/□)
    [/\bR·S\s*\/\s*l\b/g, '\\frac{R·S}{l}'],
    [/\bε₀εS\s*\/\s*d\b/g, '\\frac{ε₀εS}{d}'],
    [/\bf²\s*\/\s*ρ\b/g, '\\frac{f²}{ρ}'],
    [/\b1\s*\/\s*(γ|ρ|Q|τ|R₁|R₂|C₁|C₂|R|C)\b/g, '\\frac{1}{$1}'],
    [/\b(ΔR)\s*\/\s*(ΔT)\b/g, '\\frac{$1}{$2}'],
    [/\b(ΔC)\s*\/\s*(ΔT|C)\b/g, '\\frac{$1}{$2}'],
    [/\b(Δρ)\s*\/\s*(ΔT)\b/g, '\\frac{$1}{$2}'],
    [/\b(Δl)\s*\/\s*(ΔT)\b/g, '\\frac{$1}{$2}'],
    [/\b(dT)\s*\/\s*(dt|dx)\b/g, '\\frac{$1}{$2}'],
    [/\b(dP_s)\s*\/\s*(dT)\b/g, '\\frac{$1}{$2}'],
    [/\b(dB)\s*\/\s*(dH)\b/g, '\\frac{$1}{$2}'],
    [/\b(dμ)\s*\/\s*(dT)\b/g, '\\frac{$1}{$2}'],
    [/\b(ρ)\s*\/\s*(δ)\b/g, '\\frac{ρ}{δ}'],
    [/\b(U_пр)\s*\/\s*(h|U_р)\b/g, '\\frac{$1}{$2}'],
    [/\b(U)\s*\/\s*(d|I_ут)\b/g, '\\frac{$1}{$2}'],
    [/\b(Q)\s*\/\s*(S)\b/g, '\\frac{Q}{S}'],
    [/\b(q)\s*\/\s*(U)\b/g, '\\frac{q}{U}'],
    [/\b(F)\s*\/\s*(q)\b/g, '\\frac{F}{q}'],
    [/\b(C)\s*\/\s*(C₀|2)\b/g, '\\frac{C}{$2}'],
    [/\b(ε_a)\s*\/\s*(ε₀)\b/g, '\\frac{ε_a}{ε₀}'],
    [/\b(J_пр)\s*\/\s*(J_см)\b/g, '\\frac{J_пр}{J_см}'],
    [/\b(P_акт)\s*\/\s*(P_реакт)\b/g, '\\frac{P_акт}{P_реакт}'],
    [/\b(J_отр|J)\s*\/\s*(J₀)\b/g, '\\frac{$1}{J₀}'],
    [/\b(M)\s*\/\s*(H)\b/g, '\\frac{M}{H}'],
    [/\b(B)\s*\/\s*(μ₀)\b/g, '\\frac{B}{μ₀}'],
    [/μ″\s*\/\s*μ′/g, '\\frac{μ″}{μ′}'],
    [/\b(R)\s*\/\s*(R_п)\b/g, '\\frac{R}{R_п}'],
    [/\b(α)\s*\/\s*(α_п)\b/g, '\\frac{α}{α_п}'],
    [/\b(l_з)\s*\/\s*(l_м)\b/g, '\\frac{l_з}{l_м}'],
    [/m_Al\s*\/\s*m_Cu/g, '\\frac{m_Al}{m_Cu}']
  ];
  for (const [re, rep] of rules) s = s.replace(re, rep);
  return s;
}

function formatTextSegment(seg) {
  // 1) Normalize B²_max -> B_max² before subscripting
  let s = seg.replace(/([A-Za-zА-Яа-яЁёα-ωΑ-Ω])²_([A-Za-zА-Яа-яЁё0-9]+)/g, '$1_$2²');
  // 2) Superscripts with ^(...) or ^digits (avoid touching anything inside tags)
  s = s.replace(/([A-Za-zА-Яа-яЁё0-9)])\^\(([^)]+)\)/g, '$1<sup>$2</sup>');
  s = s.replace(/([A-Za-zА-Яа-яЁё0-9)])\^([−\-+]?[0-9]+)/g, '$1<sup>$2</sup>');
  // 3) Subscripts: letter/Greek + _ + subscript token (supports dots like U_пр.тепл, F_Л.max)
  s = s.replace(/([A-Za-zА-Яа-яЁёα-ωΑ-Ω])_([A-Za-zА-Яа-яЁё0-9]+(?:\.[A-Za-zА-Яа-яЁё0-9]+)?)/g, '$1<sub>$2</sub>');
  return s;
}

function formatMath(input) {
  if (input == null) return '';
  let str = String(input);
  // Protect existing HTML tags while converting math commands & sub/sup
  const tags = [];
  str = str.replace(/<[^>]+>/g, m => {
    const id = `\uE000${tags.length}\uE001`;
    tags.push(m);
    return id;
  });
  str = autoConvertInlineFractions(str);
  str = parseMathCommands(str);
  // Apply sub/sup only outside generated HTML tags
  str = str.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, text) => tag ? tag : formatTextSegment(text));
  // Restore original HTML tags
  str = str.replace(/\uE000(\d+)\uE001/g, (_, idx) => tags[Number(idx)]);
  return str;
}

function renderFormulaGroup(formulaStr) {
  const parts = String(formulaStr).split('|').map(p => p.trim()).filter(Boolean);
  return `<div class="formula-group">${parts.map(p => {
    // Optional leading label like "Влажность: ..." or "Пьезо: ..."
    const m = p.match(/^([А-ЯЁA-Z][А-ЯЁа-яёA-Za-z0-9\s.\-()]{1,28}):\s+(.+)$/);
    if (m) {
      return `<div class="formula-box"><span class="f-label">${formatMath(m[1])}:</span><span>${formatMath(m[2])}</span></div>`;
    }
    return `<div class="formula-box"><span>${formatMath(p)}</span></div>`;
  }).join('')}</div>`;
}

function renderFormulaCell(formulaStr) {
  const parts = String(formulaStr).split('|').map(p => p.trim()).filter(Boolean);
  return `<div class="formula-cell">${parts.map(p => formatMath(p)).join('<span class="f-sep">·</span>')}</div>`;
}

/* ---------- DASHBOARD GOTCHAS ---------- */
function renderGotchas() {
  const el = document.getElementById('gotchasList');
  el.innerHTML = GOTCHAS.map((g, i) => `
    <div class="gotcha-card">
      <div class="gotcha-q">${i + 1}. ${formatMath(g.q)}</div>
      <div class="gotcha-a">${formatMath(g.a)}</div>
    </div>
  `).join('');
}

/* ============================================================================
   1. MARKING: RESISTOR COLOR LAB & UNIVERSAL DECODERS
   ============================================================================ */
let bandCount = 4;
let selectedBands = ['brown', 'black', 'orange', 'gold']; // default 10k ±5%
let colorDrillActive = false;
let colorDrillAnswer = null;

function formatOhms(val) {
  if (val >= 1e9) return +(val / 1e9).toPrecision(4) + ' ГОм';
  if (val >= 1e6) return +(val / 1e6).toPrecision(4) + ' МОм';
  if (val >= 1e3) return +(val / 1e3).toPrecision(4) + ' кОм';
  if (val >= 1)   return +(val).toPrecision(4) + ' Ом';
  return +(val).toFixed(3).replace(/\.?0+$/, '') + ' Ом';
}

function formatFaradsFromPf(pf) {
  if (pf >= 1e6) return `${+(pf / 1e6).toPrecision(4)} мкФ (${pf.toLocaleString('ru-RU')} пФ)`;
  if (pf >= 1e3) return `${+(pf / 1e3).toPrecision(4)} нФ (${+(pf / 1e6).toPrecision(4)} мкФ / ${pf} пФ)`;
  return `${+pf.toPrecision(4)} пФ`;
}

function getBandObj(id) {
  return COLOR_BANDS.find(c => c.id === id) || COLOR_BANDS[0];
}

function setBandCount(n) {
  bandCount = n;
  colorDrillActive = false;
  document.getElementById('colorDrillPanel').style.display = 'none';
  document.getElementById('resistorCalcOutput').style.display = 'block';
  document.getElementById('bandControls').style.display = 'grid';
  [3,4,5,6].forEach(k => {
    const b = document.getElementById('btnBand' + k);
    b.classList.toggle('btn-primary', k === n);
  });
  if (n === 3) selectedBands = ['orange', 'orange', 'orange'];
  if (n === 4) selectedBands = ['brown', 'black', 'orange', 'gold'];
  if (n === 5) selectedBands = ['yellow', 'violet', 'black', 'orange', 'brown'];
  if (n === 6) selectedBands = ['red', 'red', 'black', 'brown', 'violet', 'blue'];
  renderResistorLab();
}

function calcResistorFromBands(bands, count) {
  const objs = bands.map(getBandObj);
  let digits = 0, mult = 1, tol = '±20%', tcr = null;
  let explainParts = [];
  if (count === 3 || count === 4) {
    digits = objs[0].digit * 10 + objs[1].digit;
    mult = objs[2].mult;
    explainParts.push(`${objs[0].name} (${objs[0].digit}) · ${objs[1].name} (${objs[1].digit}) × ${objs[2].name} (${objs[2].multLbl})`);
    if (count === 4) {
      tol = objs[3].tol || '±20%';
      explainParts.push(`Допуск: ${objs[3].name} (${tol})`);
    } else {
      explainParts.push('Нет 4-й полосы → ±20%');
    }
  } else {
    digits = objs[0].digit * 100 + objs[1].digit * 10 + objs[2].digit;
    mult = objs[3].mult;
    tol = objs[4].tol || '±1%';
    explainParts.push(`${objs[0].name}(${objs[0].digit})·${objs[1].name}(${objs[1].digit})·${objs[2].name}(${objs[2].digit}) × ${objs[3].name}(${objs[3].multLbl})`);
    explainParts.push(`Допуск: ${objs[4].name} (${tol})`);
    if (count === 6 && objs[5].tcr) {
      tcr = objs[5].tcr;
      explainParts.push(`ТКС: ${objs[5].name} (${tcr} ppm/°C)`);
    }
  }
  const ohms = digits * mult;
  const label = formatOhms(ohms) + ' ' + tol + (tcr ? `, ${tcr} ppm/°C` : '');
  return { ohms, tol, tcr, label, explain: explainParts.join(' | ') };
}

function renderResistorSvg(bands, count) {
  const bodyColor = count >= 5 ? '#7dd3fc' : '#e7cba0';
  const bodyStroke = count >= 5 ? '#0284c7' : '#b48a54';
  const positions = {
    3: [135, 175, 215],
    4: [135, 172, 209, 280],
    5: [128, 160, 192, 224, 286],
    6: [124, 154, 184, 214, 266, 302]
  }[count];

  const rects = bands.map((id, i) => {
    const c = getBandObj(id);
    const x = positions[i];
    const w = (i === count - 1 && count >= 4) ? 18 : 15;
    return `<rect x="${x}" y="22" width="${w}" height="66" rx="2" fill="${c.hex}" stroke="rgba(0,0,0,0.35)" stroke-width="1"/>`;
  }).join('');

  return `<svg viewBox="0 0 440 110" width="100%" height="110">
    <line x1="12" y1="55" x2="96" y2="55" stroke="#94a3b8" stroke-width="8" stroke-linecap="round"/>
    <line x1="344" y1="55" x2="428" y2="55" stroke="#94a3b8" stroke-width="8" stroke-linecap="round"/>
    <path d="M 96 26 Q 96 14 114 16 L 140 22 L 300 22 L 326 16 Q 344 14 344 26 L 344 84 Q 344 96 326 94 L 300 88 L 140 88 L 114 94 Q 96 96 96 84 Z"
      fill="${bodyColor}" stroke="${bodyStroke}" stroke-width="2.5"/>
    ${rects}
    <text x="128" y="106" font-size="11" fill="var(--text-muted)" font-weight="700">← 1-я полоса ближе к торцу</text>
  </svg>`;
}

function renderResistorLab() {
  document.getElementById('resistorSvgWrap').innerHTML = renderResistorSvg(selectedBands, bandCount);
  const res = calcResistorFromBands(selectedBands, bandCount);
  document.getElementById('resReadout').textContent = res.label;
  document.getElementById('resExplain').textContent = res.explain;

  // Controls
  const schemas = {
    3: [
      { title: '1-я цифра', type: 'd1' },
      { title: '2-я цифра', type: 'd' },
      { title: 'Множитель', type: 'm' }
    ],
    4: [
      { title: '1-я цифра', type: 'd1' },
      { title: '2-я цифра', type: 'd' },
      { title: 'Множитель', type: 'm' },
      { title: 'Допуск', type: 'tol' }
    ],
    5: [
      { title: '1-я цифра', type: 'd1' },
      { title: '2-я цифра', type: 'd' },
      { title: '3-я цифра', type: 'd' },
      { title: 'Множитель', type: 'm' },
      { title: 'Допуск', type: 'tol' }
    ],
    6: [
      { title: '1-я цифра', type: 'd1' },
      { title: '2-я цифра', type: 'd' },
      { title: '3-я цифра', type: 'd' },
      { title: 'Множитель', type: 'm' },
      { title: 'Допуск', type: 'tol' },
      { title: 'ТКС (ppm/°C)', type: 'tcr' }
    ]
  }[bandCount];

  const ctrl = document.getElementById('bandControls');
  ctrl.innerHTML = schemas.map((col, idx) => {
    const allowed = COLOR_BANDS.filter(c => {
      if (col.type === 'd1') return c.digit !== null && c.digit > 0;
      if (col.type === 'd') return c.digit !== null;
      if (col.type === 'm') return c.mult !== null;
      if (col.type === 'tol') return c.tol !== null;
      if (col.type === 'tcr') return c.tcr !== null;
      return false;
    });
    const btns = allowed.map(c => {
      let extra = '';
      if (col.type === 'd1' || col.type === 'd') extra = ` (${c.digit})`;
      if (col.type === 'm') extra = ` (${c.multLbl})`;
      if (col.type === 'tol') extra = ` (${c.tol})`;
      if (col.type === 'tcr') extra = ` (${c.tcr})`;
      const sel = selectedBands[idx] === c.id ? 'selected' : '';
      return `<button class="swatch-btn ${sel}" onclick="pickBand(${idx}, '${c.id}')">
        <span class="swatch-dot" style="background:${c.hex}"></span>${c.name}${extra}
      </button>`;
    }).join('');
    return `<div class="band-col"><div class="band-col-title">${col.title}</div><div class="swatch-grid">${btns}</div></div>`;
  }).join('');
}

function pickBand(idx, colorId) {
  selectedBands[idx] = colorId;
  renderResistorLab();
}

function startColorDrill() {
  colorDrillActive = true;
  document.getElementById('resistorCalcOutput').style.display = 'none';
  document.getElementById('bandControls').style.display = 'none';
  document.getElementById('colorDrillPanel').style.display = 'block';
  document.getElementById('colorDrillFeedback').innerHTML = '';

  const e12Pairs = [[1,0],[1,2],[1,5],[1,8],[2,2],[2,7],[3,3],[3,9],[4,7],[5,6],[6,8],[7,5],[8,2]];
  const pair = e12Pairs[Math.floor(Math.random() * e12Pairs.length)];
  const mults = ['black','brown','red','orange','yellow','green','gold'];
  const tols = ['gold','silver','brown','red'];
  const d1 = COLOR_BANDS.find(c => c.digit === pair[0]).id;
  const d2 = COLOR_BANDS.find(c => c.digit === pair[1]).id;
  const m = mults[Math.floor(Math.random() * mults.length)];
  const t = tols[Math.floor(Math.random() * tols.length)];

  bandCount = 4;
  selectedBands = [d1, d2, m, t];
  document.getElementById('resistorSvgWrap').innerHTML = renderResistorSvg(selectedBands, 4);
  const correct = calcResistorFromBands(selectedBands, 4);
  colorDrillAnswer = correct;

  const opts = new Set([correct.label]);
  while (opts.size < 4) {
    const fakeM = mults[Math.floor(Math.random() * mults.length)];
    const fakeT = tols[Math.floor(Math.random() * tols.length)];
    const fakeP = e12Pairs[Math.floor(Math.random() * e12Pairs.length)];
    const fBands = [
      COLOR_BANDS.find(c => c.digit === fakeP[0]).id,
      COLOR_BANDS.find(c => c.digit === fakeP[1]).id,
      fakeM, fakeT
    ];
    opts.add(calcResistorFromBands(fBands, 4).label);
  }
  const arr = Array.from(opts).sort(() => Math.random() - 0.5);
  document.getElementById('colorDrillOptions').innerHTML = arr.map(opt => `
    <button class="quiz-option" style="margin:0; justify-content:center;" onclick="checkColorDrill(this, '${escapeHtml(opt)}')">${opt}</button>
  `).join('');
}

function checkColorDrill(btn, picked) {
  const btns = document.querySelectorAll('#colorDrillOptions button');
  btns.forEach(b => b.disabled = true);
  if (picked === colorDrillAnswer.label) {
    btn.classList.add('correct');
    document.getElementById('colorDrillFeedback').innerHTML = `<span style="color:var(--accent)">✅ Верно! ${colorDrillAnswer.explain}</span>`;
    state.drillsSolved++; saveState();
  } else {
    btn.classList.add('wrong');
    btns.forEach(b => { if (b.textContent === colorDrillAnswer.label) b.classList.add('correct'); });
    document.getElementById('colorDrillFeedback').innerHTML = `<span style="color:var(--danger)">❌ Неверно. Правильно: ${colorDrillAnswer.label}</span><br><small>${colorDrillAnswer.explain}</small>`;
  }
}

function stopColorDrill() {
  setBandCount(4);
}

/* ---------- UNIVERSAL CODE DECODERS ---------- */
function setResEx(v) { document.getElementById('resCodeInput').value = v; decodeResistorInput(); }
function setCapEx(v) { document.getElementById('capCodeInput').value = v; decodeCapacitorInput(); }

function decodeResistorInput() {
  const raw = document.getElementById('resCodeInput').value.trim().toUpperCase().replace(/\s+/g, '');
  const out = document.getElementById('resDecodeOut');
  if (!raw) { out.innerHTML = '<span style="color:var(--text-muted)">Введи код выше или нажми на любой пример.</span>'; return; }

  // 1. Domestic designations (Р1-26, С2-33Н, ТР-7, ТРП-..., МЛТ, ПЭВ, БЛП, ТВО, СП3-37, НР1)
  if (/^(Р1|Р2|РП1|РП2|ТР|ТРП|С1|С2|С3|С4|С5|СП|СТ|МЛТ|ПЭВ|БЛП|ТВО|НР)/.test(raw)) {
    let html = `<strong>Отечественное условное обозначение: <code>${raw}</code></strong><br>`;
    if (raw.startsWith('Р1-')) html += '• <b>Р</b> — постоянный резистор (новая система ГОСТ)<br>• <b>1</b> — непроволочный<br>• <b>' + raw.slice(3) + '</b> — порядковый номер разработки';
    else if (raw.startsWith('Р2-')) html += '• <b>Р</b> — постоянный резистор (ГОСТ)<br>• <b>2</b> — проволочный или металлофольговый<br>• <b>' + raw.slice(3) + '</b> — номер разработки';
    else if (raw.startsWith('РП')) html += '• <b>РП</b> — переменный резистор (ГОСТ)';
    else if (raw.startsWith('ТРП')) html += '• <b>ТРП</b> — терморезистор с ПОЛОЖИТЕЛЬНЫМ ТКС (позистор), разработка №' + raw.replace(/^ТРП-?/, '');
    else if (raw.startsWith('ТР')) html += '• <b>ТР</b> — терморезистор с ОТРИЦАТЕЛЬНЫМ ТКС (термистор), разработка №' + raw.replace(/^ТР-?/, '');
    else if (raw.startsWith('С1-')) html += '• <b>С</b> — постоянный (старая система)<br>• <b>1</b> — углеродистый / бороуглеродистый<br>• №' + raw.slice(3);
    else if (raw.startsWith('С2-')) html += '• <b>С</b> — постоянный (старая система)<br>• <b>2</b> — металлоплёночный / металлоокисный (С2-33Н — аналог МЛТ)<br>• №' + raw.slice(3);
    else if (raw.startsWith('С3-') || raw.startsWith('С4-')) html += '• <b>С3/С4</b> — композиционный плёночный (3) или объёмный (4)';
    else if (raw.startsWith('С5-')) html += '• <b>С5</b> — проволочный постоянный (на базе С5-35В делают безиндукционные с бифилярной намоткой)';
    else if (raw.startsWith('СП')) html += '• <b>СП</b> — переменный/подстроечный резистор (СП3-37 — подстроечный керметный многооборотный; СП5 — проволочный)';
    else if (raw.startsWith('МЛТ')) html += '• <b>МЛТ</b> — Металлоплёночный Лакированный Теплостойкий (постоянный, самый популярный советский)';
    else if (raw.startsWith('ПЭВ')) html += '• <b>ПЭВ</b> — Проволочный Эмалированный Влагостойкий (мощный 3–160 Вт)';
    else if (raw.startsWith('БЛП')) html += '• <b>БЛП</b> — Бороуглеродистый Лакированный Прецизионный (малые шумы ≤ 0,5 мкВ/В)';
    else if (raw.startsWith('ТВО')) html += '• <b>ТВО</b> — Теплостойкий Влагостойкий Объёмный (композиционный)';
    else if (raw.startsWith('НР')) html += '• <b>НР</b> — Набор резисторов (резисторная сборка/матрица)';
    out.innerHTML = html; return;
  }

  // 2. EIA-96: 2 digits + letter at end (e.g., 01C, 18B, 52D)
  const mEia = raw.match(/^(\d{2})([ZYRXSABHCDEF])$/);
  if (mEia) {
    const idx = parseInt(mEia[1], 10);
    if (idx >= 1 && idx <= 96) {
      const base = EIA96_VALUES[idx - 1];
      const mult = EIA96_MULTS[mEia[2]];
      const val = base * mult;
      out.innerHTML = `<span class="badge badge-purple">SMD EIA-96 (±1%, обычно 0603)</span><div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatOhms(val)} ±1%</div>
        Разбор: буква <b>${mEia[2]}</b> в конце ⇒ система EIA-96.<br>Индекс <b>${mEia[1]}</b> → значение <b>${base}</b> по таблице E96; множитель <b>${mEia[2]}</b> = ×${mult}.<br>Итог: ${base} × ${mult} = <b>${formatOhms(val)}</b>.`;
      return;
    }
  }

  // 3. SMD pure 3 or 4 digits (472, 1002, 000)
  if (/^\d{3,4}$/.test(raw)) {
    if (/^0+$/.test(raw)) {
      out.innerHTML = `<span class="badge badge-blue">SMD перемычка</span><div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">0 Ом (перемычка)</div>`;
      return;
    }
    const is4 = raw.length === 4;
    const sig = parseInt(raw.slice(0, is4 ? 3 : 2), 10);
    const exp = parseInt(raw.slice(-1), 10);
    const val = sig * Math.pow(10, exp);
    out.innerHTML = `<span class="badge badge-blue">SMD ${is4 ? '4 цифры (±1%, ряд Е96)' : '3 цифры (±5%, ряд Е24)'}</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatOhms(val)} ${is4 ? '±1%' : '±5%'}</div>
      Разбор: значащие цифры <b>${sig}</b> × 10<sup>${exp}</sup> (${exp} нулей) = <b>${formatOhms(val)}</b>.`;
    return;
  }

  // 4. Letter-digit with optional tolerance (E47, 4R7, 0R10, 2K7, 1M5И, К33И, 4Е7F)
  const norm = raw.replace(/Е/g, 'E').replace(/К/g, 'K').replace(/М/g, 'M').replace(/Г/g, 'G').replace(/Т/g, 'T');
  const mLD = norm.match(/^(\d*)([ERKMGTR])(\d*)([А-ЯA-Z]?)$/);
  if (mLD && (mLD[1] || mLD[3])) {
    const multMap = { E: 1, R: 1, K: 1e3, M: 1e6, G: 1e9, T: 1e12 };
    const unitNames = { E: 'Ом', R: 'Ом', K: 'кОм', M: 'МОм', G: 'ГОм', T: 'ТОм' };
    const numStr = (mLD[1] || '0') + '.' + (mLD[3] || '0');
    const val = parseFloat(numStr) * multMap[mLD[2]];
    const tolChar = raw.slice(-1);
    const tolText = (mLD[4] && TOLERANCE_MAP[tolChar]) ? TOLERANCE_MAP[tolChar] : (mLD[4] ? `код «${tolChar}»` : 'не указан');
    out.innerHTML = `<span class="badge badge-green">Буквенно-цифровая маркировка</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatOhms(val)} ${mLD[4] ? tolText : ''}</div>
      Разбор: буква <b>${mLD[2]}</b> стоит на месте запятой и задаёт <b>${unitNames[mLD[2]]}</b> → ${parseFloat(numStr)} ${unitNames[mLD[2]]} = <b>${formatOhms(val)}</b>.${mLD[4] ? `<br>Буква допуска <b>${tolChar}</b> → <b>${tolText}</b>.` : ''}`;
    return;
  }

  out.innerHTML = `<span style="color:var(--warn)">Не распознан формат «${escapeHtml(raw)}». Попробуй примеры: <code>472</code>, <code>1002</code>, <code>4R7</code>, <code>01C</code>, <code>1М5И</code>, <code>К33И</code>, <code>Р1-26</code>.</span>`;
}

function decodeCapacitorInput() {
  const rawOrig = document.getElementById('capCodeInput').value.trim().toUpperCase();
  const raw = rawOrig.replace(/\s+/g, '');
  const out = document.getElementById('capDecodeOut');
  if (!raw) { out.innerHTML = '<span style="color:var(--text-muted)">Введи код выше или нажми на любой пример.</span>'; return; }

  // 1. Domestic K-series (К73-17, К15У-1, К50-16, К53-4, КТ4-25, КП2)
  const mDomVar = raw.match(/^(КТ|КП)(\d)(?:-(\S+))?/);
  if (mDomVar) {
    const kind = mDomVar[1] === 'КТ' ? 'Подстроечный конденсатор' : 'Конденсатор переменной ёмкости (КПЕ)';
    const dMap = { '1':'вакуумный', '2':'воздушный', '3':'с газообразным диэлектриком', '4':'с твёрдым диэлектриком (керамика и др.)' };
    out.innerHTML = `<span class="badge badge-purple">Отечественный переменный/подстроечный</span>
      <div style="font-size:18px; font-weight:800; color:var(--primary); margin:6px 0;">${rawOrig}</div>
      • <b>${mDomVar[1]}</b> — ${kind}<br>• <b>${mDomVar[2]}</b> — ${dMap[mDomVar[2]] || 'диэлектрик'}<br>${mDomVar[3] ? `• <b>${mDomVar[3]}</b> — номер разработки` : ''}`;
    return;
  }

  const mDomFix = raw.match(/^К(\d{2})([ПЧИУ]?)(?:-(\S+))?/);
  if (mDomFix && CAP_DOMESTIC_MAP[mDomFix[1]]) {
    const purp = { 'П':'постоянного и переменного тока', 'Ч':'переменного тока', 'И':'импульсных режимов', 'У':'универсального применения', '':'(буква назначения опущена)' };
    out.innerHTML = `<span class="badge badge-purple">Отечественный постоянный конденсатор</span>
      <div style="font-size:18px; font-weight:800; color:var(--primary); margin:6px 0;">${rawOrig}</div>
      • <b>К</b> — постоянный конденсатор<br>• <b>${mDomFix[1]}</b> — ${CAP_DOMESTIC_MAP[mDomFix[1]]}<br>• Назначение: ${purp[mDomFix[2]]}<br>${mDomFix[3] ? `• <b>${mDomFix[3]}</b> — порядковый номер разработки` : ''}`;
    return;
  }

  // 2. EIA 2-char voltage + 3-digit cap (e.g. "2E 105K")
  const mEiaV = rawOrig.match(/^([0123][A-Z])\s+(\d{3})([A-Z]?)$/);
  if (mEiaV && CAP_VOLT_2CHAR[mEiaV[1]]) {
    const pf = parseInt(mEiaV[2].slice(0,2), 10) * Math.pow(10, parseInt(mEiaV[2][2], 10));
    const tol = mEiaV[3] ? (TOLERANCE_MAP[mEiaV[3]] || mEiaV[3]) : 'не указан';
    out.innerHTML = `<span class="badge badge-blue">2-значный код напряжения EIA + 3-цифровой номинал</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatFaradsFromPf(pf)} · ${tol} · ${CAP_VOLT_2CHAR[mEiaV[1]]}</div>
      Разбор: <b>${mEiaV[1]}</b> = <b>${CAP_VOLT_2CHAR[mEiaV[1]]}</b>; <b>${mEiaV[2]}</b> = ${mEiaV[2].slice(0,2)}×10<sup>${mEiaV[2][2]}</sup> пФ; допуск <b>${mEiaV[3]||'—'}</b> = ${tol}.`;
    return;
  }

  // 3. SMD Tantalum: Letter + 3 digits (e.g. A475)
  const mTan1 = raw.match(/^([GJACDEV])(\d{3})$/);
  if (mTan1) {
    const v = CAP_SMD_TANTAL_V[mTan1[1]];
    const pf = parseInt(mTan1[2].slice(0,2), 10) * Math.pow(10, parseInt(mTan1[2][2], 10));
    out.innerHTML = `<span class="badge badge-warn">SMD танталовый конденсатор (полоса = «+»)</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatFaradsFromPf(pf)} × ${v} В</div>
      Разбор: буква напряжения <b>${mTan1[1]}</b> = <b>${v} В</b>; <b>${mTan1[2]}</b> = ${mTan1[2].slice(0,2)}×10<sup>${mTan1[2][2]}</sup> пФ = ${+(pf/1e6).toPrecision(4)} мкФ.`;
    return;
  }

  // 4. SMD Tantalum compact: 2 letters + digit (CN5, DJ6, AA7)
  const mTan2 = raw.match(/^([GJACDEV])([AEJNSW])([567])$/);
  if (mTan2) {
    const v = CAP_SMD_TANTAL_V[mTan2[1]];
    const mant = CAP_SMD_TANTAL_C[mTan2[2]];
    const exp = parseInt(mTan2[3], 10);
    const pf = mant * Math.pow(10, exp);
    out.innerHTML = `<span class="badge badge-warn">SMD электролитический / танталовый (компактный код)</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatFaradsFromPf(pf)} × ${v} В</div>
      Разбор: 1-я буква <b>${mTan2[1]}</b> = <b>${v} В</b>; 2-я буква <b>${mTan2[2]}</b> = мантисса <b>${mant} пФ</b>; цифра <b>${exp}</b> = ×10<sup>${exp}</sup>.<br>Итог: ${mant} × 10<sup>${exp}</sup> пФ = <b>${+(pf/1e6).toPrecision(4)} мкФ</b>.`;
    return;
  }

  // 5. Standard 3-digit cap + optional tolerance (104K, 473J, 479, 222K)
  const m3 = raw.match(/^(\d{2})(\d)([A-ZА-Я]?)$/);
  if (m3) {
    const sig = parseInt(m3[1], 10);
    const multDig = parseInt(m3[2], 10);
    const mult = multDig === 9 ? 0.1 : (multDig === 8 ? 0.01 : Math.pow(10, multDig));
    const pf = sig * mult;
    const tol = m3[3] ? (TOLERANCE_MAP[m3[3]] || `код «${m3[3]}»`) : '';
    out.innerHTML = `<span class="badge badge-blue">Цифровая кодовая маркировка (в пФ)</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatFaradsFromPf(pf)} ${tol}</div>
      Разбор: <b>${sig}</b> × ${multDig === 9 ? '0,1 (цифра 9 = ×10⁻¹!)' : '10<sup>'+multDig+'</sup>'} пФ.${m3[3] ? `<br>Допуск <b>${m3[3]}</b> → <b>${tol}</b>.` : ''}`;
    return;
  }

  // 6. Letter-digit cap (П47, 5П1, 2Н7, 220nJ, М15, 1u2)
  const mLD = raw.match(/^(\d*)([ПPНNМMΜU])(\d*)([A-ZА-Я]?)$/);
  if (mLD && (mLD[1] || mLD[3])) {
    const ch = mLD[2];
    const multPf = (ch==='П'||ch==='P') ? 1 : ((ch==='Н'||ch==='N') ? 1e3 : 1e6);
    const uName = multPf === 1 ? 'пФ' : (multPf === 1e3 ? 'нФ' : 'мкФ');
    const num = parseFloat((mLD[1] || '0') + '.' + (mLD[3] || '0'));
    const pf = num * multPf;
    const tol = mLD[4] ? (TOLERANCE_MAP[mLD[4]] || mLD[4]) : '';
    out.innerHTML = `<span class="badge badge-green">Буквенно-цифровая маркировка конденсатора</span>
      <div style="font-size:20px; font-weight:800; color:var(--primary); margin:6px 0;">${formatFaradsFromPf(pf)} ${tol}</div>
      Разбор: буква <b>${ch}</b> = запятая и единица <b>${uName}</b> → ${num} ${uName}.${mLD[4] ? ` Допуск <b>${mLD[4]}</b> = ${tol}.` : ''}`;
    return;
  }

  out.innerHTML = `<span style="color:var(--warn)">Не распознан формат «${escapeHtml(rawOrig)}». Попробуй примеры: <code>104K</code>, <code>479</code>, <code>2Н7</code>, <code>2E 105K</code>, <code>A475</code>, <code>DJ6</code>, <code>К73-17</code>.</span>`;
}

/* ---------- MARKING BLITZ DRILL ---------- */
const CODE_DRILLS = [
  { q: 'Резистор SMD: <code>472</code>', opts: ['472 Ом ±5%','4,7 кОм ±5%','47 кОм ±5%','470 Ом ±5%'], ans: 1, exp: '47 × 10² = 4700 Ом = 4,7 кОм (3-значный код соответствует допуску ±5%).' },
  { q: 'Резистор SMD: <code>1002</code>', opts: ['1 кОм ±1%','10 кОм ±1%','100 кОм ±1%','1 кОм ±5%'], ans: 1, exp: '4 цифры (±1%): 100 × 10² = 10 000 Ом = 10 кОм.' },
  { q: 'Резистор SMD EIA-96: <code>01C</code>', opts: ['100 Ом ±1%','1 кОм ±1%','10 кОм ±1%','100 кОм ±1%'], ans: 2, exp: 'Индекс 01 → 100; буква C → ×100 ⇒ 10 000 Ом = 10 кОм.' },
  { q: 'Резистор SMD EIA-96: <code>18B</code>', opts: ['1,5 кОм ±1%','180 Ом ±1%','150 Ом ±1%','18 кОм ±1%'], ans: 0, exp: 'Индекс 18 → 150; буква B → ×10 ⇒ 1500 Ом = 1,5 кОм.' },
  { q: 'Резистор буквенный: <code>К33И</code>', opts: ['33 кОм ±5%','330 Ом ±5%','3,3 кОм ±10%','0,33 Ом ±5%'], ans: 1, exp: 'К33 = 0,33 кОм = 330 Ом; И = ±5%.' },
  { q: 'Резистор буквенный: <code>Е47М</code>', opts: ['47 Ом ±20%','0,47 Ом ±20%','4,7 Ом ±10%','470 Ом ±5%'], ans: 1, exp: 'Е47 = 0,47 Ом; М = ±20%.' },
  { q: 'Конденсатор: <code>104K</code>', opts: ['104 пФ ±10%','10 нФ ±10%','100 нФ ±10%','1 мкФ ±10%'], ans: 2, exp: '10 × 10⁴ пФ = 100 000 пФ = 100 нФ = 0,1 мкФ; K = ±10%.' },
  { q: 'Конденсатор: <code>473J</code>', opts: ['47 нФ ±5%','4,7 нФ ±5%','470 пФ ±10%','0,47 мкФ ±5%'], ans: 0, exp: '47 × 10³ пФ = 47 000 пФ = 47 нФ; J = ±5%.' },
  { q: 'Конденсатор: <code>479</code>', opts: ['47 пФ','4,7 пФ','470 пФ','47 мкФ'], ans: 1, exp: 'Цифра 9 в конце = множитель ×0,1 ⇒ 47 × 0,1 = 4,7 пФ!' },
  { q: 'Конденсатор: <code>2E 105K</code>', opts: ['250 В, 1 мкФ ±10%','200 В, 0,1 мкФ ±10%','50 В, 1 мкФ ±5%','100 В, 10 мкФ ±10%'], ans: 0, exp: '2E = 250 В; 105 = 10·10⁵ пФ = 1 мкФ; K = ±10%.' },
  { q: 'SMD танталовый конденсатор: <code>DJ6</code>', opts: ['20 В, 2,2 мкФ','16 В, 3,3 мкФ','10 В, 10 мкФ','25 В, 6,8 мкФ'], ans: 0, exp: 'D = 20 В; J = 2,2 пФ; 6 = ×10⁶ ⇒ 2,2 мкФ × 20 В.' },
  { q: 'Конденсатор отечественный: <code>К73-17</code>', opts: ['Керамический','Электролитический алюминиевый','Лавсановый металлоплёночный','Полипропиленовый фольговый'], ans: 2, exp: 'К73 — полиэтилентерефталатные (лавсановые) с металлизированными обкладками.' },
  { q: 'Феррит: <code>600НН</code>', opts: ['μ_н ≈ 600, НЧ, никель-цинковый','μ_н ≈ 600, НЧ, марганец-цинковый','μ_н ≈ 600, ВЧ, никель-цинковый','μ_н ≈ 600, ВЧ, марганец-цинковый'], ans: 0, exp: '600 — μ_н; первая Н — низкочастотный; вторая Н — никель-цинковый.' },
  { q: 'Кабель: <code>РК 75-9-42</code>', opts: ['75 Ом, Ø изоляции 9 мм, повышенная теплостойкость, №2','75 Ом, Ø изоляции 9 мм, обычная теплостойкость, №2','75 Ом, Ø изоляции 9 мм, средняя теплостойкость, №4','50 Ом, Ø изоляции 9 мм, повышенная теплостойкость, №2'], ans: 0, exp: '75 Ом — волновое сопротивление; 9 мм — диаметр изоляции; 4 — повышенная теплостойкость (полувоздушный фторопласт −60…+200 °C); 2 — номер разработки.' }
];
let currentCodeDrill = null;

function shuffleQuestionOptions(item) {
  const indices = item.opts.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return {
    ...item,
    opts: indices.map(i => item.opts[i]),
    ans: indices.indexOf(item.ans)
  };
}

function nextCodeDrill() {
  const raw = CODE_DRILLS[Math.floor(Math.random() * CODE_DRILLS.length)];
  currentCodeDrill = shuffleQuestionOptions(raw);
  const d = currentCodeDrill;
  const area = document.getElementById('codeDrillArea');
  area.innerHTML = `
    <div style="font-size:17px; font-weight:700; margin-bottom:10px;">Расшифруй: ${d.q}</div>
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;" id="cdOpts">
      ${d.opts.map((o, i) => `<button class="quiz-option" style="margin:0;" onclick="answerCodeDrill(${i}, this)">${formatMath(o)}</button>`).join('')}
    </div>
    <div id="cdExp" style="margin-top:10px; font-size:13.5px;"></div>
  `;
}

function answerCodeDrill(idx, btn) {
  const d = currentCodeDrill;
  const btns = document.querySelectorAll('#cdOpts button');
  btns.forEach(b => b.disabled = true);
  if (idx === d.ans) {
    btn.classList.add('correct');
    document.getElementById('cdExp').innerHTML = `<span style="color:var(--accent); font-weight:700;">✅ Верно!</span> ${formatMath(d.exp)}`;
    state.drillsSolved++; saveState();
  } else {
    btn.classList.add('wrong');
    btns[d.ans].classList.add('correct');
    document.getElementById('cdExp').innerHTML = `<span style="color:var(--danger); font-weight:700;">❌ Ошибка.</span> ${formatMath(d.exp)}`;
  }
}

/* ---------- RENDER MARKING REFERENCE TABLES ---------- */
function renderMarkingTables() {
  // 1C: Resistors Tables
  document.getElementById('resTablesContainer').innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h2>Таблица цветовой маркировки резисторов (ГОСТ IEC 60062)</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Цвет</th><th>Цифра</th><th>Множитель</th><th>Допуск</th><th>ТКС (ppm/°C)</th></tr></thead>
          <tbody>
            ${COLOR_BANDS.map(c => `<tr>
              <td><span class="color-pill"><span class="swatch-dot" style="background:${c.hex}"></span>${c.name}</span></td>
              <td><b>${c.digit !== null ? c.digit : '—'}</b></td>
              <td>${c.multLbl}</td>
              <td>${c.tol || '—'}</td>
              <td>${c.tcr || '—'}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      <div style="display:flex; flex-direction:column; gap:16px;">
        <div class="card">
          <h2>Буквенные коды допусков (Резисторы и Конденсаторы)</h2>
          <div class="table-wrap"><table>
            <thead><tr><th>Допуск</th><th>Рус.</th><th>Лат.</th><th>Допуск</th><th>Рус.</th><th>Лат.</th></tr></thead>
            <tbody>
              <tr><td>±0,1%</td><td><b>Ж</b></td><td><b>B</b></td><td>±5%</td><td><b>И</b></td><td><b>J</b></td></tr>
              <tr><td>±0,25%</td><td><b>У</b></td><td><b>C</b></td><td>±10%</td><td><b>С</b></td><td><b>K</b></td></tr>
              <tr><td>±0,5%</td><td><b>Д</b></td><td><b>D</b></td><td>±20%</td><td><b>В</b></td><td><b>M</b></td></tr>
              <tr><td>±1%</td><td><b>Р</b></td><td><b>F</b></td><td>±30%</td><td><b>Ф</b></td><td><b>N</b></td></tr>
              <tr><td>±2%</td><td><b>Л</b></td><td><b>G</b></td><td colspan="3">Несимм.: Q (−10/+30), T (−10/+50), S (−20/+50), Z (−30/+80)</td></tr>
            </tbody>
          </table></div>
        </div>

        <div class="card">
          <h2>Ряды номиналов Е6 – Е192 и допуски</h2>
          <div class="table-wrap"><table>
            <thead><tr><th>Ряд</th><th>Допуск</th><th>Значения в декаде</th></tr></thead>
            <tbody>
              <tr><td><b>Е6</b></td><td>±20%</td><td>1,0 · 1,5 · 2,2 · 3,3 · 4,7 · 6,8</td></tr>
              <tr><td><b>Е12</b></td><td>±10%</td><td>1,0 · 1,2 · 1,5 · 1,8 · 2,2 · 2,7 · 3,3 · 3,9 · 4,7 · 5,6 · 6,8 · 8,2</td></tr>
              <tr><td><b>Е24</b></td><td>±5%</td><td>1,0 · 1,1 · 1,2 · 1,3 · 1,5 · 1,6 · 1,8 · 2,0 · 2,2 · 2,4 · 2,7 · 3,0 · 3,3 · 3,6 · 3,9 · 4,3 · 4,7 · 5,1 · 5,6 · 6,2 · 6,8 · 7,5 · 8,2 · 9,1</td></tr>
              <tr><td><b>Е48 / Е96 / Е192</b></td><td>±2% / ±1% / ≤±0,5%</td><td>48 / 96 / 192 значения в декаде (точные и прецизионные)</td></tr>
            </tbody>
          </table></div>
        </div>

        <div class="card">
          <h2>Типоразмеры SMD-резисторов и мощность (70 °C)</h2>
          <div class="table-wrap"><table>
            <thead><tr><th>EIA (дюйм)</th><th>Метрич.</th><th>L × W, мм</th><th>Мощность</th></tr></thead>
            <tbody>
              <tr><td><b>0201</b></td><td>0603</td><td>0,6 × 0,3</td><td>0,05 Вт</td></tr>
              <tr><td><b>0402</b></td><td>1005</td><td>1,0 × 0,5</td><td>0,063 Вт (без марк.)</td></tr>
              <tr><td><b>0603</b></td><td>1608</td><td>1,6 × 0,8</td><td>0,1 Вт (EIA-96)</td></tr>
              <tr><td><b>0805</b></td><td>2012</td><td>2,0 × 1,25</td><td>0,125 Вт</td></tr>
              <tr><td><b>1206</b></td><td>3216</td><td>3,2 × 1,6</td><td>0,25 Вт</td></tr>
              <tr><td><b>1210</b></td><td>3225</td><td>3,2 × 2,5</td><td>0,5 Вт</td></tr>
              <tr><td><b>2512</b></td><td>6432</td><td>6,4 × 3,2</td><td>1–2 Вт</td></tr>
            </tbody>
          </table></div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px;">
      <h2>Код EIA-96 (прецизионные SMD ±1%): 2 цифры (индекс) + буква (множитель)</h2>
      <p style="font-size:13px; color:var(--text-muted); margin-bottom:8px;">Множители: <code>Z=0,001</code> · <code>Y/R=0,01</code> · <code>X/S=0,1</code> · <code>A=1</code> · <code>B/H=10</code> · <code>C=100</code> · <code>D=10³</code> · <code>E=10⁴</code> · <code>F=10⁵</code></p>
      <div class="table-wrap"><table>
        <thead><tr><th>Индексы</th><th>Значения ряда E96</th></tr></thead>
        <tbody>
          ${[0,12,24,36,48,60,72,84].map(start => `<tr>
            <td><b>${String(start+1).padStart(2,'0')}–${String(start+12).padStart(2,'0')}</b></td>
            <td class="mono">${EIA96_VALUES.slice(start, start+12).join('  ')}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>
  `;

  // 1D: Capacitor Tables
  document.getElementById('capTablesContainer').innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h2>Отечественные серии постоянных конденсаторов (К10 – К78)</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Серия</th><th>Вид диэлектрика и конструкция</th></tr></thead>
          <tbody>
            ${Object.entries(CAP_DOMESTIC_MAP).map(([k, v]) => `<tr><td><b>К${k}</b></td><td>${formatMath(v)}</td></tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      <div style="display:flex; flex-direction:column; gap:16px;">
        <div class="card">
          <h2>ТКЕ нормируемый (керамические и стеклянные, ×10⁻⁶ / °C)</h2>
          <div class="table-wrap"><table>
            <thead><tr><th>Группа</th><th>ТКЕ (ppm/°C)</th><th>Код</th><th>Группа</th><th>ТКЕ (ppm/°C)</th><th>Код</th></tr></thead>
            <tbody>
              <tr><td>П100</td><td>+100</td><td><b>A</b></td><td>М220</td><td>−220</td><td><b>R</b></td></tr>
              <tr><td>П60</td><td>+60</td><td><b>G</b></td><td>М330</td><td>−330</td><td><b>S</b></td></tr>
              <tr><td>П33</td><td>+33</td><td><b>N</b></td><td>М470</td><td>−470</td><td><b>T</b></td></tr>
              <tr><td><b>МП0</b></td><td><b>0</b></td><td><b>C</b></td><td>М750</td><td>−750</td><td><b>U</b></td></tr>
              <tr><td>М33</td><td>−33</td><td><b>H</b></td><td>М1500</td><td>−1500</td><td><b>V</b></td></tr>
              <tr><td>М47</td><td>−47</td><td><b>M</b></td><td>М2200</td><td>−2200</td><td><b>K</b></td></tr>
              <tr><td>М75</td><td>−75</td><td><b>L</b></td><td>М3300</td><td>−3300</td><td><b>Y</b></td></tr>
              <tr><td>М150</td><td>−150</td><td><b>P</b></td><td colspan="3">Примеры: L = −75 ppm/°C, V = −1500 ppm/°C</td></tr>
            </tbody>
          </table></div>
        </div>

        <div class="card">
          <h2>Ненормируемый ТКЕ: отечественные (Н10–Н90) и зарубежные</h2>
          <div class="table-wrap"><table>
            <thead><tr><th>Группа (РФ)</th><th>ΔC/C (−60…+80°C)</th><th>Код</th><th>Зарубежный класс</th></tr></thead>
            <tbody>
              <tr><td>Н10</td><td>±10%</td><td><b>B</b></td><td><b>NP0 (C0G)</b> — прецизионный (~0 ppm/°C, дорогой)</td></tr>
              <tr><td>Н20</td><td>±20%</td><td><b>Z</b></td><td><b>X7R</b> — стабильный (−55…+125 °C, ±15%)</td></tr>
              <tr><td>Н30</td><td>±30%</td><td><b>D</b></td><td><b>Z5U / Y5V</b> — высокая ε, цепи общего применения</td></tr>
              <tr><td>Н50</td><td>±50%</td><td><b>X</b></td><td>Пример: <code>103M 1KV Z5U</code> = 10 нФ ±20% 1 кВ</td></tr>
              <tr><td>Н70 / Н90</td><td>±70% / ±90%</td><td><b>E / F</b></td><td>Пример: <code>KX7R 105K 100V</code> = 1 мкФ ±10% 100 В</td></tr>
            </tbody>
          </table></div>
        </div>

        <div class="card">
          <h2>Коды рабочего напряжения конденсаторов</h2>
          <p style="font-size:13px; margin-bottom:6px;"><b>Двухзначная система EIA:</b> <code>0G</code>=4В · <code>0J</code>=6,3В · <code>1A</code>=10В · <code>1C</code>=16В · <code>1E</code>=25В · <code>1V</code>=35В · <code>1H</code>=50В · <code>2A</code>=100В · <code>2D</code>=200В · <code>2E</code>=250В · <code>2G</code>=400В · <code>2J</code>=630В.</p>
          <p style="font-size:13px; margin-bottom:6px;"><b>Однобуквенная (керамика/плёнка):</b> <code>B</code>=6,3В · <code>D</code>=10В · <code>E</code>=16В · <code>G</code>=25В · <code>J</code>=50В · <code>K</code>=63В · <code>N</code>=100В · <code>Q</code>=160В · <code>Z</code>=200В · <code>W</code>=250В · <code>Y</code>=400В · <code>V</code>=500В.</p>
          <p style="font-size:13px;"><b>SMD тантал (полоса = «+»):</b> U: <code>G</code>=4В, <code>J</code>=6,3В, <code>A</code>=10В, <code>C</code>=16В, <code>D</code>=20В, <code>E</code>=25В, <code>V</code>=35В. Мантисса (2-я буква): <code>A</code>=1,0; <code>E</code>=1,5; <code>J</code>=2,2; <code>N</code>=3,3; <code>S</code>=4,7; <code>W</code>=6,8 пФ; цифра = 10⁵ / 10⁶ / 10⁷.</p>
        </div>

        <div class="card">
          <h2>Цветовая маркировка конденсаторов (кратко)</h2>
          <ul style="font-size:13px; padding-left:18px;">
            <li><b>Цифры 0–9</b> совпадают с резисторами (чёрн.=0 … бел.=9), но базовые единицы — <b>пФ</b>!</li>
            <li><b>Плёночные (5 полос сверху вниз):</b> 1, 2 — цифры; 3 — множитель; 4 — допуск (белый = ±10%, чёрный = ±20%); 5 — напряжение (<b>красный = 250 В</b>, <b>жёлтый = 400 В</b>).</li>
            <li><b>Танталовые каплевидные (в мкФ!):</b> 1, 2 полосы — цифры; точка — множитель (чёрн. ×1, коричн. ×10, красн. ×100, сер. ×0,01, бел. ×0,1); цвет корпуса — U (жёлт. 6,3В, чёрн. 10В, зел. 16В, гол. 20В, сер. 25В, роз. 35В).</li>
          </ul>
        </div>
      </div>
    </div>
  `;

  // 1E: Other Radio Materials Marking
  document.getElementById('otherMarkingContainer').innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h2>🧲 Маркировка магнитных материалов и магнитопроводов</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Объект</th><th>Пример</th><th>Расшифровка</th></tr></thead>
          <tbody>
            <tr><td><b>Ферриты</b></td><td><code>2000НМ</code>, <code>600НН</code>, <code>30ВН</code></td><td>Число = μ<sub>н</sub>; 1-я буква: <b>Н</b> (НЧ) / <b>В</b> (ВЧ); 2-я: <b>М</b> (Mn–Zn) / <b>Н</b> (Ni–Zn).</td></tr>
            <tr><td><b>Пермаллои</b></td><td><code>79НМ</code>, <code>50НП</code></td><td>Число = % никеля; <b>Н</b>=Ni, <b>М</b>=Mo, <b>Х</b>=Cr, <b>С</b>=Si, <b>Д</b>=Cu; <b>П</b> = прямоуг. петля.</td></tr>
            <tr><td><b>Электротех. сталь</b></td><td><code>3411</code>, <code>1511</code></td><td>1-я цифра: <b>1</b> горячекат. изотр., <b>2</b> холоднокат. изотр., <b>3</b> холоднокат. анизотр.; 2-я = % Si (4 → 2,8–3,8% Si).</td></tr>
            <tr><td><b>Магниты «альни»</b></td><td><code>ЮНДК18</code>, <code>ЮНД4</code></td><td><b>Ю</b>=Al, <b>Н</b>=Ni, <b>Д</b>=Cu, <b>К</b>=Co; число = % кобальта.</td></tr>
            <tr><td><b>Стержневой</b></td><td><code>ПЛМ 25×40×58</code></td><td>П-образный ленточный (М — уменьш. c/a): a×b×h = навивка 25 × лента 40 × окно 58 мм.</td></tr>
            <tr><td><b>Броневой</b></td><td><code>ШЛМ 20×32</code></td><td>Ш-образный ленточный: 2a×b = ширина ср. стержня 20 × лента 32 мм.</td></tr>
            <tr><td><b>Кольцевой</b></td><td><code>ОЛ 25/40–20</code> / <code>К10×6×4,5</code></td><td>ОЛ d/D–h (внутр. 25, наруж. 40, выс. 20 мм); феррит К D×d×h (10×6×4,5 мм).</td></tr>
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <h2>🔌 Провода, кабели, припои, лаки и платы</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Объект</th><th>Пример</th><th>Расшифровка</th></tr></thead>
          <tbody>
            <tr><td><b>Монтажный провод</b></td><td><code>МГТФ 0,1</code></td><td><b>М</b> монтажный, <b>Г</b> многопроволочный, <b>Т</b> термостойкий, <b>Ф</b> фторопласт, 0,1 мм². (В=ПВХ, Э=экранированный)</td></tr>
            <tr><td><b>Литцендрат</b></td><td><code>ЛЭШО 120×0,071</code></td><td>Литцендрат эмалированный в шёлковой обмотке: 120 изолированных жил Ø 0,071 мм.</td></tr>
            <tr><td><b>Кабель РК</b></td><td><code>РК 75-9-13</code> / <code>РК 75-9-42</code></td><td>РК Z–D–XY: Z=75 Ом, D=9 мм изоляции, X=теплостойкость (1 обычн. ПЭ, 3 полувозд. ПЭ, 4 фторопласт до 200 °C), Y=№ разработки. (Импорт: <b>RG</b>)</td></tr>
            <tr><td><b>Припои ПОС</b></td><td><code>ПОС-61</code>, <code>ПОСВ-50</code></td><td>Число = % олова Sn (ПОС-61 = 61% Sn, 183 °C). ПОСВ-50 = сплав Розе (50% Bi, 90–94 °C).</td></tr>
            <tr><td><b>Твёрдые припои</b></td><td><code>ПМЦ-36</code>, <code>ПСр-45</code></td><td>Медно-цинковый (36% Cu) / Серебряный (45% Ag); T<sub>пл</sub> > 300 °C (635–970 °C).</td></tr>
            <tr><td><b>Лаки</b></td><td><code>БТ-980</code>, <code>КО-964</code></td><td>Основа (БТ битум., ГФ глифтал., КО кремнийорг.) + цифра <b>9</b> (электроизоляционный) + номер.</td></tr>
            <tr><td><b>Стеклотекстолит</b></td><td><code>СФ-2-35-1,5</code></td><td>Стеклотекстолит фольгированный, 2-сторонний, фольга 35 мкм, толщина 1,5 мм.</td></tr>
          </tbody>
        </table></div>
      </div>
    </div>
  `;
}

/* ============================================================================
   2. GOST SCHEMATIC SYMBOLS & QUIZ
   ============================================================================ */
let gostFilter = 'all';
let gostQuizOpen = false;
let gostQuizTarget = null;

function filterGost(cat, btn) {
  gostFilter = cat;
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
  const items = cat === 'all' ? GOST_SYMBOLS : GOST_SYMBOLS.filter(x => x.cat === cat);
  document.getElementById('gostGrid').innerHTML = items.map(s => `
    <div class="gost-card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="badge badge-blue">${s.std}</span>
        <code style="font-size:11.5px;">${s.code}</code>
      </div>
      <div class="gost-svg-box">${s.svg}</div>
      <h3 style="margin:0;">${formatMath(s.title)}</h3>
      <p style="font-size:13px; color:var(--text-muted);">${formatMath(s.desc)}</p>
    </div>
  `).join('');
}

function renderGostRules() {
  document.getElementById('gostRulesContainer').innerHTML = GOST_RULES.map(r => `
    <div style="background:var(--surface-2); border:1px solid var(--border); border-radius:9px; padding:14px 16px;">
      <h3 style="margin-bottom:8px; color:var(--primary);">${formatMath(r.title)}</h3>
      <ul style="padding-left:18px; font-size:14px; display:flex; flex-direction:column; gap:7px; line-height:1.65;">
        ${r.items.map(i => `<li>${formatMath(i)}</li>`).join('')}
      </ul>
    </div>
  `).join('');
}

function toggleGostQuiz() {
  gostQuizOpen = !gostQuizOpen;
  const area = document.getElementById('gostQuizArea');
  area.style.display = gostQuizOpen ? 'block' : 'none';
  if (gostQuizOpen) nextGostQuiz();
}

function nextGostQuiz() {
  const pool = GOST_SYMBOLS;
  const target = pool[Math.floor(Math.random() * pool.length)];
  gostQuizTarget = target;
  const opts = [target];
  while (opts.length < 4) {
    const r = pool[Math.floor(Math.random() * pool.length)];
    if (!opts.includes(r)) opts.push(r);
  }
  opts.sort(() => Math.random() - 0.5);
  // strip text inside SVG so user identifies strictly by symbol!
  const cleanSvg = target.svg.replace(/<text[\s\S]*?<\/text>/g, '');
  document.getElementById('gostQuizArea').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
      <h2>🎯 Угадай элемент по его УГО по ГОСТ</h2>
      <button class="btn btn-sm" onclick="nextGostQuiz()">Следующий →</button>
    </div>
    <div class="grid-2" style="align-items:center;">
      <div class="gost-svg-box" style="height:150px;">${cleanSvg}</div>
      <div id="gqOpts">
        ${opts.map(o => `<button class="quiz-option" onclick="checkGostQuiz('${o.id}', this)">${formatMath(o.title)}</button>`).join('')}
      </div>
    </div>
    <div id="gqFeedback" style="margin-top:10px; font-size:13.5px;"></div>
  `;
}

function checkGostQuiz(id, btn) {
  document.querySelectorAll('#gqOpts button').forEach(b => b.disabled = true);
  if (id === gostQuizTarget.id) {
    btn.classList.add('correct');
    document.getElementById('gqFeedback').innerHTML = `<span style="color:var(--accent); font-weight:700;">✅ Точно!</span> (${gostQuizTarget.std}) ${formatMath(gostQuizTarget.desc)}`;
    state.drillsSolved++; saveState();
  } else {
    btn.classList.add('wrong');
    document.querySelectorAll('#gqOpts button').forEach(b => {
      if (b.getAttribute('onclick') === `checkGostQuiz('${gostQuizTarget.id}', this)`) b.classList.add('correct');
    });
    document.getElementById('gqFeedback').innerHTML = `<span style="color:var(--danger); font-weight:700;">❌ Это: ${formatMath(gostQuizTarget.title)}</span> (${gostQuizTarget.std}). ${formatMath(gostQuizTarget.desc)}`;
  }
}

/* ============================================================================
   3. PRINCIPLES
   ============================================================================ */
function filterPrinciples(cat, btn) {
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
  const items = cat === 'all' ? PRINCIPLES : PRINCIPLES.filter(p => p.cat === cat);
  const catNames = { base:'Тема 1', dielectric:'Тема 2', magnetic:'Тема 3', conductor:'Тема 4', resistor:'Тема 5', capacitor:'Тема 6' };
  document.getElementById('principlesList').innerHTML = items.map(p => `
    <div class="principle-card">
      <div><span class="badge badge-blue">${catNames[p.cat]}</span></div>
      <h2 style="margin:0;">${formatMath(p.title)}</h2>
      <div class="principle-essence">💡 Суть: ${formatMath(p.essence)}</div>
      <div class="principle-block" style="white-space:pre-line;"><span class="principle-block-title">Как работает:</span> ${formatMath(p.how)}</div>
      <div class="principle-block"><span class="principle-block-title">Зачем нужен / применение:</span> ${formatMath(p.why)}</div>
      ${p.svg ? `<div class="principle-diagram">${p.svg}${p.svgCap ? `<div class="principle-diagram-cap">${formatMath(p.svgCap)}</div>` : ''}</div>` : ''}
      ${renderFormulaGroup(p.formula)}
    </div>
  `).join('');
}

/* ============================================================================
   4. MATERIALS & PROS/CONS + COMPARISONS
   ============================================================================ */
function filterMaterials(cat, btn) {
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
  const cont = document.getElementById('materialsContainer');
  if (cat === 'compare') {
    cont.innerHTML = `<div style="display:flex; flex-direction:column; gap:20px;">
      ${COMPARISONS.map(c => `
        <div class="card">
          <h2>⚖️ ${formatMath(c.title)}</h2>
          <div class="table-wrap"><table>
            <thead><tr>${c.cols.map(col => `<th>${formatMath(col)}</th>`).join('')}</tr></thead>
            <tbody>${c.rows.map(r => `<tr>${r.map((cell, i) => `<td>${i===0 ? '<b>'+formatMath(cell)+'</b>' : formatMath(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table></div>
        </div>
      `).join('')}
    </div>`;
    return;
  }

  const items = cat === 'all' ? MATERIALS : MATERIALS.filter(m => m.cat === cat);
  const labels = { dielectric:'Диэлектрик', magnetic:'Магнитный материал', conductor:'Проводник / Пайка', resistor:'Резистор', capacitor:'Конденсатор' };
  cont.innerHTML = `<div class="grid-2">
    ${items.map(m => `
      <div class="card">
        <div style="display:flex; justify-content:space-between; gap:8px; align-items:flex-start;">
          <h2 style="margin:0;">${formatMath(m.name)}</h2>
          <span class="badge badge-purple" style="flex-shrink:0;">${labels[m.cat]}</span>
        </div>
        <div style="font-size:13.5px; color:var(--primary); font-weight:600; margin-top:8px;">📌 ${formatMath(m.params)}</div>
        <div class="pros-cons">
          <div class="pros-box"><strong>✅ Плюсы</strong><ul>${m.pros.map(x => `<li>${formatMath(x)}</li>`).join('')}</ul></div>
          <div class="cons-box"><strong>⚠️ Минусы</strong><ul>${m.cons.map(x => `<li>${formatMath(x)}</li>`).join('')}</ul></div>
        </div>
        <div style="font-size:13.5px; margin-top:12px; color:var(--text-muted); line-height:1.6;"><b>Где применяется:</b> ${formatMath(m.uses)}</div>
      </div>
    `).join('')}
  </div>`;
}

/* ============================================================================
   5. QUANTITIES, UNIT DRILL & CALCULATORS
   ============================================================================ */
function filterQuantities(topic, btn) {
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
  const items = topic === 'all' ? QUANTITIES : QUANTITIES.filter(q => q.topic === topic);
  document.getElementById('quantitiesTbody').innerHTML = items.map(q => `
    <tr>
      <td><span class="math-expr" style="font-weight:800; font-size:16px; color:var(--primary);">${formatMath(q.sym)}</span></td>
      <td><b>${formatMath(q.name)}</b><br><span class="badge badge-blue" style="margin-top:4px;">${q.topic}</span></td>
      <td><b>${formatMath(q.unit)}</b></td>
      <td>${renderFormulaCell(q.formula)}</td>
      <td style="font-size:13.5px; line-height:1.6;">${formatMath(q.meaning)}</td>
    </tr>
  `).join('');
}

let unitCardIdx = 0;
let unitCardFlipped = false;

function renderUnitFlashcard() {
  const q = QUANTITIES[unitCardIdx];
  document.getElementById('unitFlashcardArea').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
      <span class="badge badge-blue">Карточка ${unitCardIdx + 1} из ${QUANTITIES.length} · ${q.topic}</span>
      <div style="display:flex; gap:6px;">
        <button class="btn btn-sm" onclick="moveUnitCard(-1)">← Назад</button>
        <button class="btn btn-primary btn-sm" onclick="randomUnitCard()">🎲 Случайная</button>
        <button class="btn btn-sm" onclick="moveUnitCard(1)">Вперёд →</button>
      </div>
    </div>
    <div class="flashcard" onclick="flipUnitCard()">
      ${!unitCardFlipped ? `
        <div style="font-size:13px; color:var(--text-muted);">Нажми на карточку, чтобы увидеть ответ</div>
        <div class="math-expr" style="font-size:44px; font-weight:800; color:var(--primary);">${formatMath(q.sym)}</div>
        <div style="font-size:19px; font-weight:700;">${formatMath(q.name)}</div>
        <div style="font-size:14px; color:var(--text-muted);">Какова размерность и формула этой величины?</div>
      ` : `
        <div class="badge badge-green" style="font-size:14.5px; padding:6px 15px;">Размерность: ${formatMath(q.unit)}</div>
        ${renderFormulaGroup(q.formula)}
        <div style="font-size:15px; max-width:620px; line-height:1.65;">${formatMath(q.meaning)}</div>
        <div style="font-size:12.5px; color:var(--text-muted); margin-top:4px;">(нажми, чтобы перевернуть обратно)</div>
      `}
    </div>
  `;
}

function flipUnitCard() {
  unitCardFlipped = !unitCardFlipped;
  if (unitCardFlipped) { state.drillsSolved++; saveState(); }
  renderUnitFlashcard();
}
function moveUnitCard(d) { unitCardIdx = (unitCardIdx + d + QUANTITIES.length) % QUANTITIES.length; unitCardFlipped = false; renderUnitFlashcard(); }
function randomUnitCard() { unitCardIdx = Math.floor(Math.random() * QUANTITIES.length); unitCardFlipped = false; renderUnitFlashcard(); }

function renderCalculators() {
  document.getElementById('calcsContainer').innerHTML = `
    <div class="card">
      <h2>1. Выбор мощности резистора МЛТ по U<sub>max</sub> (Задача 1)</h2>
      ${renderFormulaGroup('U = \\sqrt{P · R} ≤ U_max')}
      <p style="font-size:13px; color:var(--text-muted); margin-top:6px;">Если расчётное U больше U<sub>max</sub> выбранной мощности — берём резистор большей мощности!</p>
      <div class="calc-form">
        <div class="field"><label>Сопротивление R (кОм)</label><input id="c1_r" type="number" value="1500" oninput="calc1()"></div>
        <div class="field"><label>Мощность в схеме P (Вт)</label><input id="c1_p" type="number" step="0.01" value="0.1" oninput="calc1()"></div>
      </div>
      <div id="c1_out" class="decoder-result"></div>
    </div>

    <div class="card">
      <h2>2. Уход сопротивления по ТКС (Задача 2)</h2>
      ${renderFormulaGroup('ΔR = ТКС · R · ΔT | 1 ppm/°C = 10⁻⁶ 1/°C')}
      <div class="calc-form">
        <div class="field"><label>R (кОм)</label><input id="c2_r" type="number" value="56" oninput="calc2()"></div>
        <div class="field"><label>ТКС (ppm/°C)</label><input id="c2_t" type="number" value="50" oninput="calc2()"></div>
        <div class="field"><label>±ΔT (°C)</label><input id="c2_dt" type="number" value="10" oninput="calc2()"></div>
      </div>
      <div id="c2_out" class="decoder-result"></div>
    </div>

    <div class="card">
      <h2>3. Тепловой и токовый шум резистора (Задачи 3 и 4)</h2>
      ${renderFormulaGroup('E_T = \\sqrt{4kTRΔf} | E_ш = k_ш · \\sqrt{P_ном · R_ном}')}
      <div class="calc-form">
        <div class="field"><label>R (кОм)</label><input id="c3_r" type="number" value="10" oninput="calc3()"></div>
        <div class="field"><label>P<sub>ном</sub> (Вт)</label><input id="c3_p" type="number" step="0.025" value="0.125" oninput="calc3()"></div>
        <div class="field"><label>Полоса Δf (Гц)</label><input id="c3_df" type="number" value="4950" oninput="calc3()"></div>
        <div class="field"><label>k<sub>ш</sub> (мкВ/В)</label><input id="c3_k" type="number" step="0.5" value="1" oninput="calc3()"></div>
      </div>
      <div id="c3_out" class="decoder-result"></div>
    </div>

    <div class="card">
      <h2>4. Надёжность: время до первого отказа (Задача 5)</h2>
      ${renderFormulaGroup('t_отк = \\frac{1000 ч}{N · λ_доля} | M=1%, P=0,1%, R=0,01%, S=0,001%')}
      <div class="calc-form">
        <div class="field"><label>Число резисторов N</label><input id="c4_n" type="number" value="200" oninput="calc4()"></div>
        <div class="field"><label>Уровень надёжности (% за 1000 ч)</label>
          <select id="c4_l" onchange="calc4()">
            <option value="1">M — 1%</option>
            <option value="0.1" selected>P — 0,1%</option>
            <option value="0.01">R — 0,01%</option>
            <option value="0.001">S — 0,001%</option>
          </select>
        </div>
      </div>
      <div id="c4_out" class="decoder-result"></div>
    </div>

    <div class="card">
      <h2>5. Глубина скин-слоя δ в металле (Тема 4)</h2>
      ${renderFormulaGroup('δ = 503 · \\sqrt{\\frac{ρ}{μ · f}} [м]')}
      <div class="calc-form">
        <div class="field"><label>Металл</label>
          <select id="c5_m" onchange="calc5()">
            <option value="1.72e-8">Медь (ρ = 0,0172 мкОм·м)</option>
            <option value="1.6e-8">Серебро (ρ = 0,016 мкОм·м)</option>
            <option value="2.8e-8">Алюминий (ρ = 0,028 мкОм·м)</option>
            <option value="2.2e-8">Золото (ρ = 0,022 мкОм·м)</option>
          </select>
        </div>
        <div class="field"><label>Частота f (кГц)</label><input id="c5_f" type="number" value="1000" oninput="calc5()"></div>
      </div>
      <div id="c5_out" class="decoder-result"></div>
    </div>

    <div class="card">
      <h2>6. Потери мощности в конденсаторе и добротность (Темы 2 и 6)</h2>
      ${renderFormulaGroup('P = 2π·f·C·U²·tgδ | Q = \\frac{1}{tgδ}')}
      <div class="calc-form">
        <div class="field"><label>C (пФ)</label><input id="c6_c" type="number" value="1000" oninput="calc6()"></div>
        <div class="field"><label>U<sub>действ</sub> (В)</label><input id="c6_u" type="number" value="100" oninput="calc6()"></div>
        <div class="field"><label>f (МГц)</label><input id="c6_f" type="number" step="0.1" value="1" oninput="calc6()"></div>
        <div class="field"><label>tgδ</label><input id="c6_tg" type="number" step="0.0001" value="0.001" oninput="calc6()"></div>
      </div>
      <div id="c6_out" class="decoder-result"></div>
    </div>
  `;
  calc1(); calc2(); calc3(); calc4(); calc5(); calc6();
}

function calc1() {
  const r = parseFloat(document.getElementById('c1_r').value) * 1e3;
  const p = parseFloat(document.getElementById('c1_p').value);
  if (!(r > 0 && p > 0)) return;
  const u = Math.sqrt(p * r);
  const mlt = [
    { name:'МЛТ-0,125', p:0.125, u:200 },
    { name:'МЛТ-0,25',  p:0.25,  u:250 },
    { name:'МЛТ-0,5',   p:0.5,   u:350 },
    { name:'МЛТ-1,0',   p:1.0,   u:500 },
    { name:'МЛТ-2,0',   p:2.0,   u:750 }
  ];
  const pick = mlt.find(x => x.p >= p && x.u >= u);
  document.getElementById('c1_out').innerHTML = `Напряжение на резисторе: <b>U = ${u.toFixed(1)} В</b>.<br>` +
    (pick ? `Подходит: <b style="color:var(--accent)">${pick.name}</b> (P<sub>ном</sub> = ${pick.p} Вт, U<sub>max</sub> = ${pick.u} В).`
          : `<b style="color:var(--danger)">Превышает U<sub>max</sub> (750 В) или P (2 Вт) для МЛТ — нужен высоковольтный резистор или последовательное соединение!</b>`);
}

function calc2() {
  const r = parseFloat(document.getElementById('c2_r').value) * 1e3;
  const t = parseFloat(document.getElementById('c2_t').value);
  const dt = parseFloat(document.getElementById('c2_dt').value);
  if (!(r > 0)) return;
  const dr1 = r * t * 1e-6;
  const dr = dr1 * dt;
  document.getElementById('c2_out').innerHTML = `Уход на 1 °C: <b>±${dr1.toFixed(2)} Ом</b>.<br>При ±${dt} °C: <b>ΔR = ±${dr.toFixed(2)} Ом</b> → диапазон от <b>${(r - dr).toFixed(1)}</b> до <b>${(r + dr).toFixed(1)} Ом</b>.`;
}

function calc3() {
  const r = parseFloat(document.getElementById('c3_r').value) * 1e3;
  const p = parseFloat(document.getElementById('c3_p').value);
  const df = parseFloat(document.getElementById('c3_df').value);
  const k = parseFloat(document.getElementById('c3_k').value);
  if (!(r > 0 && p > 0 && df > 0)) return;
  const et = Math.sqrt(4 * 1.38e-23 * 300 * r * df) * 1e6;
  const u = Math.sqrt(p * r);
  const ec = k * u;
  document.getElementById('c3_out').innerHTML = `Тепловой шум (300 К): <b>E<sub>T</sub> = ${et.toFixed(2)} мкВ</b>.<br>U<sub>ном</sub> = ${u.toFixed(1)} В ⇒ Токовый шум: <b>E<sub>ш</sub> = ${ec.toFixed(1)} мкВ</b> (в <b>${(ec/et).toFixed(0)} раз</b> больше теплового!).`;
}

function calc4() {
  const n = parseFloat(document.getElementById('c4_n').value);
  const lPct = parseFloat(document.getElementById('c4_l').value);
  if (!(n > 0)) return;
  const fails1000 = n * (lPct / 100);
  const hours = 1000 / fails1000;
  const days = hours / 24;
  document.getElementById('c4_out').innerHTML = `За 1000 ч откажет <b>${fails1000.toFixed(3)}</b> резисторов.<br>Среднее время до 1-го отказа: <b>${Math.round(hours).toLocaleString('ru-RU')} ч</b> (≈ ${Math.round(days)} сут. / ${(days/30).toFixed(1)} мес.).`;
}

function calc5() {
  const rho = parseFloat(document.getElementById('c5_m').value);
  const f = parseFloat(document.getElementById('c5_f').value) * 1e3;
  if (!(f > 0)) return;
  const dMm = 503 * Math.sqrt(rho / f) * 1e3;
  document.getElementById('c5_out').innerHTML = `Толщина скин-слоя: <b>δ = ${dMm < 0.01 ? (dMm*1000).toFixed(2)+' мкм' : dMm.toFixed(3)+' мм'}</b> (на частоте ${f>=1e6 ? (f/1e6)+' МГц' : (f/1e3)+' кГц'}).`;
}

function calc6() {
  const c = parseFloat(document.getElementById('c6_c').value) * 1e-12;
  const u = parseFloat(document.getElementById('c6_u').value);
  const f = parseFloat(document.getElementById('c6_f').value) * 1e6;
  const tg = parseFloat(document.getElementById('c6_tg').value);
  if (!(c > 0 && u > 0 && f > 0 && tg > 0)) return;
  const pMw = 2 * Math.PI * f * c * u * u * tg * 1e3;
  const q = 1 / tg;
  document.getElementById('c6_out').innerHTML = `Мощность потерь: <b>P = ${pMw >= 1000 ? (pMw/1000).toFixed(2)+' Вт' : pMw.toFixed(1)+' мВт'}</b>.<br>Добротность диэлектрика: <b>Q = ${Math.round(q)}</b>.`;
}

/* ============================================================================
   6. EXAM SIMULATOR: A) MCQ TEST, B) FREE-RESPONSE, C) ALL 108 QUESTIONS
   ============================================================================ */
let mcqSession = null;
let mcqTimerInterval = null;

function startMcq() {
  const topic = document.getElementById('mcqTopic').value;
  const maxN = parseInt(document.getElementById('mcqCount').value, 10);
  let pool = topic === 'all' ? [...MCQ_BANK] : MCQ_BANK.filter(q => q.cat === topic);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  pool = pool.slice(0, Math.min(maxN, pool.length)).map(shuffleQuestionOptions);

  mcqSession = {
    questions: pool,
    idx: 0,
    score: 0,
    answers: [], // { q, picked, ok }
    startTime: Date.now()
  };

  document.getElementById('mcqSetup').style.display = 'none';
  document.getElementById('mcqRun').style.display = 'block';
  if (mcqTimerInterval) clearInterval(mcqTimerInterval);
  mcqTimerInterval = setInterval(updateMcqTimer, 1000);
  renderMcqQuestion();
}

function updateMcqTimer() {
  const el = document.getElementById('mcqTimer');
  if (!el || !mcqSession) return;
  const sec = Math.floor((Date.now() - mcqSession.startTime) / 1000);
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  el.textContent = `⏱ ${mm}:${ss}`;
}

function renderMcqQuestion() {
  const s = mcqSession;
  const q = s.questions[s.idx];
  let svgHtml = '';
  if (q.svgId) {
    const sym = GOST_SYMBOLS.find(x => x.id === q.svgId);
    if (sym) {
      const cleanSvg = sym.svg.replace(/<text[\s\S]*?<\/text>/g, '');
      svgHtml = `<div class="gost-svg-box" style="margin:12px 0; height:130px;">${cleanSvg}</div>`;
    }
  }
  const pct = Math.round((s.idx / s.questions.length) * 100);
  const letters = ['А', 'Б', 'В', 'Г'];
  document.getElementById('mcqRun').innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span class="badge badge-blue">Вопрос ${s.idx + 1} из ${s.questions.length}</span>
        <div style="display:flex; gap:12px; align-items:center;">
          <span style="font-weight:700; color:var(--accent);">Верно: ${s.score}</span>
          <span id="mcqTimer" class="mono" style="font-size:13px;">⏱ 00:00</span>
          <button class="btn btn-sm" onclick="abortMcq()">Выйти</button>
        </div>
      </div>
      <div class="progress-track" style="margin-bottom:16px;"><div class="progress-fill" style="width:${pct}%"></div></div>
      <h2 style="font-size:18px; line-height:1.5; margin-bottom:14px;">${formatMath(q.q)}</h2>
      ${svgHtml}
      <div id="mcqOptsWrap">
        ${q.opts.map((opt, i) => `
          <button class="quiz-option" onclick="pickMcq(${i}, this)">
            <span class="quiz-opt-letter">${letters[i]}</span>
            <span>${formatMath(opt)}</span>
          </button>
        `).join('')}
      </div>
      <div id="mcqExpBox" style="display:none; margin-top:12px;"></div>
    </div>
  `;
  updateMcqTimer();
}

function pickMcq(idx, btn) {
  const s = mcqSession;
  const q = s.questions[s.idx];
  const btns = document.querySelectorAll('#mcqOptsWrap button');
  btns.forEach(b => b.disabled = true);
  const ok = idx === q.ans;
  if (ok) { s.score++; btn.classList.add('correct'); }
  else { btn.classList.add('wrong'); btns[q.ans].classList.add('correct'); }
  s.answers.push({ q, picked: idx, ok });

  const expBox = document.getElementById('mcqExpBox');
  expBox.style.display = 'block';
  expBox.innerHTML = `
    <div class="callout ${ok ? 'callout-tip' : 'callout-danger'}">
      <b>${ok ? '✅ Верно!' : '❌ Неверно!'}</b> ${formatMath(q.exp)}
    </div>
    <button class="btn btn-primary" onclick="nextMcq()">${s.idx + 1 < s.questions.length ? 'Следующий вопрос →' : 'Завершить и посмотреть разбор'}</button>
  `;
}

function nextMcq() {
  mcqSession.idx++;
  if (mcqSession.idx >= mcqSession.questions.length) finishMcq();
  else renderMcqQuestion();
}

function finishMcq() {
  if (mcqTimerInterval) clearInterval(mcqTimerInterval);
  const s = mcqSession;
  const pct = Math.round((s.score / s.questions.length) * 100);
  const prevPct = state.bestMcq ? parseInt(state.bestMcq.match(/\((\d+)%\)/)?.[1] || '0', 10) : -1;
  if (pct >= prevPct) {
    state.bestMcq = `${s.score}/${s.questions.length} (${pct}%)`;
    saveState();
  }
  const verdict = pct >= 85 ? '🏆 Отлично! Ты уверенно сдашь компьютерный тест!' :
                  pct >= 65 ? '👍 Хороший результат! Разбери ошибки ниже и будешь готов на 100%.' :
                              '📚 Нужно ещё немного повторить слабые темы — разбери ошибки ниже!';
  const mistakes = s.answers.filter(a => !a.ok);
  document.getElementById('mcqRun').innerHTML = `
    <div class="card">
      <h2>Результат компьютерного теста</h2>
      <div style="font-size:38px; font-weight:800; color:${pct>=75 ? 'var(--accent)' : 'var(--warn)'}; margin:8px 0;">
        ${s.score} из ${s.questions.length} (${pct}%)
      </div>
      <p style="font-size:15px; margin-bottom:14px;">${verdict}</p>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:18px;">
        <button class="btn btn-primary" onclick="abortMcq()">Пройти новый тест</button>
        <button class="btn btn-accent" onclick="switchExamTab('free')">Перейти к самостоятельным ответам →</button>
      </div>
      ${mistakes.length ? `
        <h3 style="margin-bottom:10px; color:var(--danger);">Разбор ошибок (${mistakes.length}):</h3>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${mistakes.map(m => `
            <div style="padding:14px; border:1px solid var(--border); border-left:4px solid var(--danger); border-radius:9px; background:var(--surface-2);">
              <div style="font-weight:700;">${formatMath(m.q.q)}</div>
              <div style="font-size:13.5px; color:var(--danger); margin-top:5px;">Твой ответ: ${formatMath(m.q.opts[m.picked])}</div>
              <div style="font-size:13.5px; color:var(--accent); font-weight:700;">Правильный ответ: ${formatMath(m.q.opts[m.q.ans])}</div>
              <div style="font-size:13.5px; margin-top:5px;">💡 ${formatMath(m.q.exp)}</div>
            </div>
          `).join('')}
        </div>
      ` : '<div class="callout callout-tip">Ни одной ошибки! Идеальное прохождение!</div>'}
    </div>
  `;
}

function abortMcq() {
  if (mcqTimerInterval) clearInterval(mcqTimerInterval);
  mcqSession = null;
  document.getElementById('mcqRun').style.display = 'none';
  document.getElementById('mcqSetup').style.display = 'block';
}

/* ---------- 6B: FREE-RESPONSE SELF-ANSWER TRAINER ---------- */
let currentFreeQ = null;

function loadRandomFreeQuestion() {
  const tf = document.getElementById('freeTopicFilter')?.value || 'all';
  let pool = tf === 'all' ? EXAM_108 : EXAM_108.filter(x => String(x.t) === tf);
  if (!pool.length) pool = EXAM_108;
  // prefer unlearned if available
  const unlearned = pool.filter(x => !state.learned[x.n]);
  if (unlearned.length > 0 && Math.random() < 0.75) pool = unlearned;
  currentFreeQ = pool[Math.floor(Math.random() * pool.length)];
  renderFreeQuestion();
}

function renderFreeQuestion() {
  const q = currentFreeQ;
  document.getElementById('freeQuestionCard').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <span class="badge badge-purple">Вопрос №${q.n} · ${TOPIC_NAMES[q.t]}</span>
      ${state.learned[q.n] ? '<span class="badge badge-green">✓ Отмечен как выученный</span>' : ''}
    </div>
    <h3 style="font-size:18px; margin-bottom:12px; line-height:1.45;">${formatMath(q.q)}</h3>
    <textarea id="freeUserText" class="text-input" rows="5" style="width:100%; resize:vertical;" placeholder="Сформулируй ответ своими словами: определения, формулы, размерности, примеры, плюсы/минусы..."></textarea>
    <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
      <button class="btn btn-primary" onclick="checkFreeAnswer()">✅ Проверить мой ответ</button>
      <button class="btn" onclick="revealFreeAnswerOnly()">👁 Показать эталон сразу</button>
      <button class="btn btn-sm" style="margin-left:auto;" onclick="loadRandomFreeQuestion()">Пропустить →</button>
    </div>
    <div id="freeResultBox" style="margin-top:14px;"></div>
  `;
}

function normalizeRu(str) {
  return str.toLowerCase().replace(/ё/g, 'е').replace(/[,\.\-—–;:()]/g, ' ');
}

function checkFreeAnswer() {
  const q = currentFreeQ;
  const userNorm = normalizeRu(document.getElementById('freeUserText').value);
  const hits = [];
  const misses = [];
  q.kw.forEach(k => {
    const kn = normalizeRu(k);
    // fuzzy match by first 5 chars for Russian word stems if length >= 6
    const stem = kn.length >= 6 ? kn.slice(0, Math.min(kn.length - 1, 6)) : kn;
    if (userNorm.includes(kn) || (stem.length >= 4 && userNorm.includes(stem))) hits.push(k);
    else misses.push(k);
  });
  const pct = Math.round((hits.length / q.kw.length) * 100);
  state.freeDone++; saveState();

  document.getElementById('freeResultBox').innerHTML = `
    <div class="callout ${pct >= 65 ? 'callout-tip' : (pct >= 35 ? 'callout-warn' : 'callout-danger')}">
      <strong>Покрытие ключевых тезисов: ${hits.length} из ${q.kw.length} (${pct}%)</strong>
      <div class="kw-list">
        ${hits.map(k => `<span class="kw-hit">✓ ${formatMath(k)}</span>`).join('')}
        ${misses.map(k => `<span class="kw-miss">✗ не упомянуто: ${formatMath(k)}</span>`).join('')}
      </div>
    </div>
    <div class="card" style="background:var(--surface-2); margin-top:12px;">
      <h3>📖 Эталонный ответ для зачёта:</h3>
      <p style="font-size:14.5px; margin-top:8px; line-height:1.72;">${formatMath(q.a)}</p>
      <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
        <button class="btn btn-accent btn-sm" onclick="markLearnedAndNext(${q.n})">✓ Запомнил — следующий вопрос</button>
        <button class="btn btn-sm" onclick="loadRandomFreeQuestion()">Ещё потренирую позже →</button>
      </div>
    </div>
  `;
}

function revealFreeAnswerOnly() {
  const q = currentFreeQ;
  document.getElementById('freeResultBox').innerHTML = `
    <div class="card" style="background:var(--surface-2);">
      <h3>📖 Эталонный ответ:</h3>
      <p style="font-size:14.5px; margin-top:8px; line-height:1.72;">${formatMath(q.a)}</p>
      <div class="kw-list" style="margin-top:10px;">
        <span style="font-size:12.5px; color:var(--text-muted); align-self:center;">Опорные слова:</span>
        ${q.kw.map(k => `<span class="badge badge-blue">${formatMath(k)}</span>`).join('')}
      </div>
      <div style="margin-top:12px;">
        <button class="btn btn-primary btn-sm" onclick="loadRandomFreeQuestion()">Следующий вопрос →</button>
      </div>
    </div>
  `;
}

function markLearnedAndNext(n) {
  state.learned[n] = true;
  saveState();
  render108List();
  loadRandomFreeQuestion();
}

/* ---------- 6C: ALL 108 EXAM QUESTIONS LIST ---------- */
let q108Filter = 'all';
let all108Expanded = false;

function filter108(mode, btn) {
  q108Filter = mode;
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
  }
  render108List();
}

function render108List(openNum = null) {
  const search = (document.getElementById('q108Search')?.value || '').trim().toLowerCase();
  let items = EXAM_108.filter(x => {
    if (q108Filter === 'unlearned') return !state.learned[x.n];
    if (q108Filter !== 'all') return String(x.t) === q108Filter;
    return true;
  });
  if (search) {
    items = items.filter(x => (x.q + ' ' + x.a).toLowerCase().includes(search));
  }

  const cont = document.getElementById('q108Container');
  if (!items.length) {
    cont.innerHTML = '<div class="card">По выбранному фильтру вопросов нет! 🎉</div>';
    return;
  }

  cont.innerHTML = items.map(x => {
    const isL = !!state.learned[x.n];
    const isOpen = all108Expanded || openNum === x.n;
    return `
      <div class="q-item ${isL ? 'learned' : ''} ${isOpen ? 'open' : ''}" id="q108-${x.n}">
        <div class="q-header" onclick="toggleQ108(${x.n})">
          <span class="q-num">№${x.n}</span>
          <span class="badge badge-blue" style="flex-shrink:0;">Т${x.t}</span>
          <span class="q-title">${formatMath(x.q)}</span>
          <label onclick="event.stopPropagation()" style="display:flex; align-items:center; gap:5px; font-size:12.5px; cursor:pointer; color:var(--accent); font-weight:700;">
            <input type="checkbox" ${isL ? 'checked' : ''} onchange="toggleLearned(${x.n}, this.checked)" /> Выучил
          </label>
        </div>
        <div class="q-body">
          <p>${formatMath(x.a)}</p>
          <div style="margin-top:10px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
            <span style="font-size:12.5px; color:var(--text-muted);">Ключевые слова:</span>
            ${x.kw.map(k => `<span class="badge badge-purple">${formatMath(k)}</span>`).join('')}
            <button class="btn btn-sm" style="margin-left:auto;" onclick="practiceSingleFree(${x.n})">✍️ Потренировать этот вопрос</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleQ108(n) {
  const el = document.getElementById('q108-' + n);
  if (el) el.classList.toggle('open');
}

function toggleAll108Open() {
  all108Expanded = !all108Expanded;
  render108List();
}

function toggleLearned(n, checked) {
  state.learned[n] = checked;
  saveState();
  const el = document.getElementById('q108-' + n);
  if (el) el.classList.toggle('learned', checked);
}

function practiceSingleFree(n) {
  currentFreeQ = EXAM_108.find(x => x.n === n);
  switchExamTab('free');
  renderFreeQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- BOOT ---------- */
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initGlobalSearch();
  renderGotchas();
  renderResistorLab();
  decodeResistorInput();
  decodeCapacitorInput();
  nextCodeDrill();
  renderMarkingTables();
  filterGost('all');
  renderGostRules();
  filterPrinciples('all');
  filterMaterials('all');
  filterQuantities('all');
  renderUnitFlashcard();
  renderCalculators();
  loadRandomFreeQuestion();
  render108List();
});

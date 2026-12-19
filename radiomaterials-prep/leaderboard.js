/* ============================================================================
   РЕЙТИНГ ЛУЧШИХ ПО ПОДГОТОВКЕ (ХРАНЕНИЕ НА GITHUB: leaderboard.json + ISSUES)
   ============================================================================ */

const LB_REPO = 'XyLIIGAH/XyLIIGAH.github.io';
const LB_PROFILE_KEY = 'rm_leaderboard_profile_v1';
const LB_MARKER_RE = /<!--\s*LEADERBOARD_JSON\s*(\{[\s\S]*?\})\s*-->/;
const LB_FENCE_RE = /```json\s*(\{[\s\S]*?\})\s*```/;

let lbPlayers = [];
let lbStatusText = 'Загрузка рейтинга…';
let lbLoading = false;

function lbClampInt(v, lo, hi) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function lbCleanText(v, maxLen) {
  return String(v || '').replace(/\s+/g, ' ').replace(/[<>`]/g, '').trim().slice(0, maxLen);
}

function lbEscape(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function lbComputeScore(learned, mcqPct, freeDone, drills) {
  return (
    learned * 5 +
    mcqPct * 4 +
    Math.min(freeDone, 30) * 8 +
    Math.min(drills, 60) * 3
  );
}

function lbGetRank(score) {
  if (score >= 1100) return { icon: '🏆', title: 'Автомат на зачёте', cls: 'lb-rank-gold', next: null };
  if (score >= 850)  return { icon: '🎖️', title: 'Мастер РМ',          cls: 'lb-rank-purple', next: 1100 };
  if (score >= 550)  return { icon: '⚡', title: 'Инженер',            cls: 'lb-rank-blue', next: 850 };
  if (score >= 300)  return { icon: '🔧', title: 'Практик',            cls: 'lb-rank-green', next: 550 };
  if (score >= 100)  return { icon: '📘', title: 'Студент',            cls: 'lb-rank-warn', next: 300 };
  return               { icon: '🌱', title: 'Новичок',            cls: 'lb-rank-muted', next: 100 };
}

function lbLoadProfile() {
  try {
    const raw = localStorage.getItem(LB_PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { name: '', group: '' };
}

function lbSaveProfile(name, group) {
  const clean = { name: lbCleanText(name, 28), group: lbCleanText(group, 20) };
  try { localStorage.setItem(LB_PROFILE_KEY, JSON.stringify(clean)); } catch (e) {}
  return clean;
}

function lbGetMyStats() {
  const learned = Object.values(state.learned || {}).filter(Boolean).length;
  const mcqMatch = state.bestMcq ? String(state.bestMcq).match(/\((\d+)%\)/) : null;
  const mcqPct = mcqMatch ? lbClampInt(mcqMatch[1], 0, 100) : 0;
  const mcqLabel = state.bestMcq || '—';
  const freeDone = lbClampInt(state.freeDone || 0, 0, 500);
  const drills = lbClampInt(state.drillsSolved || 0, 0, 1000);
  const score = lbComputeScore(learned, mcqPct, freeDone, drills);
  return {
    learned,
    mcqPct,
    mcqLabel,
    freeDone,
    drills,
    score,
    rank: lbGetRank(score),
    parts: {
      learnedPts: learned * 5,
      mcqPts: mcqPct * 4,
      freePts: Math.min(freeDone, 30) * 8,
      drillsPts: Math.min(drills, 60) * 3
    }
  };
}

function lbParseIssue(issue) {
  if (!issue || issue.pull_request) return null;
  const title = String(issue.title || '');
  const body = String(issue.body || '');
  if (!title.includes('[Рейтинг]') && !body.includes('LEADERBOARD_JSON')) return null;

  const match = body.match(LB_MARKER_RE) || body.match(LB_FENCE_RE);
  if (!match) return null;

  let raw;
  try { raw = JSON.parse(match[1]); } catch (e) { return null; }
  if (!raw || typeof raw !== 'object') return null;

  const github = lbCleanText(issue.user?.login || '', 39);
  const name = lbCleanText(raw.name || github || 'Студент', 28);
  if (!name) return null;

  const group = lbCleanText(raw.group || '', 20);
  const learned = lbClampInt(raw.learned, 0, 108);
  const mcqPct = lbClampInt(raw.mcqPct, 0, 100);
  const mcqLabel = lbCleanText(raw.mcqLabel || (mcqPct ? `${mcqPct}%` : '—'), 24);
  const freeDone = lbClampInt(raw.freeDone, 0, 500);
  const drills = lbClampInt(raw.drills, 0, 1000);
  const score = lbComputeScore(learned, mcqPct, freeDone, drills);
  const updatedAt = String(issue.updated_at || issue.created_at || '');

  return {
    key: github ? `gh:${github.toLowerCase()}` : `name:${name.toLowerCase()}`,
    name,
    group,
    github,
    learned,
    mcqPct,
    mcqLabel,
    freeDone,
    drills,
    score,
    updatedAt
  };
}

function lbMergePlayers(staticList, issueList) {
  const byKey = new Map();

  const ingest = (entry) => {
    if (!entry || !entry.name) return;
    const key = entry.key || (entry.github ? `gh:${entry.github.toLowerCase()}` : `name:${entry.name.toLowerCase()}`);
    const learned = lbClampInt(entry.learned, 0, 108);
    const mcqPct = lbClampInt(entry.mcqPct, 0, 100);
    const freeDone = lbClampInt(entry.freeDone, 0, 500);
    const drills = lbClampInt(entry.drills, 0, 1000);
    const score = lbComputeScore(learned, mcqPct, freeDone, drills);
    const clean = {
      key,
      name: lbCleanText(entry.name, 28),
      group: lbCleanText(entry.group || '', 20),
      github: lbCleanText(entry.github || '', 39),
      learned,
      mcqPct,
      mcqLabel: lbCleanText(entry.mcqLabel || (mcqPct ? `${mcqPct}%` : '—'), 24),
      freeDone,
      drills,
      score,
      updatedAt: String(entry.updatedAt || '')
    };
    const prev = byKey.get(key);
    if (!prev || clean.score > prev.score || (clean.score === prev.score && clean.updatedAt > prev.updatedAt)) {
      byKey.set(key, clean);
    }
  };

  (staticList || []).forEach(ingest);
  (issueList || []).forEach(ingest);

  return Array.from(byKey.values()).sort((a, b) =>
    b.score - a.score || b.learned - a.learned || b.mcqPct - a.mcqPct || a.name.localeCompare(b.name, 'ru')
  );
}

async function fetchLeaderboard(manualRefresh = false) {
  if (lbLoading) return;
  lbLoading = true;
  if (manualRefresh) {
    lbStatusText = 'Обновляю данные с GitHub…';
    renderLeaderboardTable();
  }

  let staticPlayers = [];
  let issuePlayers = [];
  let loadedFromApi = false;

  try {
    const res = await fetch('../leaderboard.json', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.players)) staticPlayers = data.players;
    }
  } catch (e) {}

  try {
    const res = await fetch(`https://api.github.com/repos/${LB_REPO}/issues?state=all&per_page=100`, {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (res.ok) {
      const issues = await res.json();
      if (Array.isArray(issues)) {
        issuePlayers = issues.map(lbParseIssue).filter(Boolean);
        loadedFromApi = true;
      }
    }
  } catch (e) {}

  lbPlayers = lbMergePlayers(staticPlayers, issuePlayers);
  lbStatusText = loadedFromApi
    ? `Синхронизировано с GitHub · участников: ${lbPlayers.length}`
    : `Загружено из leaderboard.json · участников: ${lbPlayers.length}`;
  lbLoading = false;

  renderLeaderboardSelf();
  renderLeaderboardTable();
}

function updateLeaderboardSelf() {
  renderLeaderboardSelf();
  renderLeaderboardTable();
}

function renderLeaderboardSelf() {
  const me = lbGetMyStats();
  const dashScore = document.getElementById('dashLbScore');
  const dashRank = document.getElementById('dashLbRank');
  if (dashScore) dashScore.textContent = `${me.score} / 1360`;
  if (dashRank) dashRank.textContent = `${me.rank.icon} ${me.rank.title}`;

  const myBox = document.getElementById('lbMySummary');
  if (!myBox) return;

  const pctTotal = Math.min(100, Math.round((me.score / 1360) * 100));
  const nextHint = me.rank.next
    ? `До следующего звания осталось <strong>${me.rank.next - me.score}</strong> очков`
    : 'Максимальное звание достигнуто! 🎉';

  myBox.innerHTML = `
    <div class="lb-score-hero">
      <div>
        <div class="lb-score-big">${me.score} <span class="lb-score-max">/ 1360</span></div>
        <div style="margin-top:4px;"><span class="lb-rank-badge ${me.rank.cls}">${me.rank.icon} ${lbEscape(me.rank.title)}</span></div>
      </div>
      <div style="flex:1; min-width:220px;">
        <div style="display:flex; justify-content:space-between; font-size:12.5px; color:var(--text-muted); margin-bottom:5px;">
          <span>${nextHint}</span>
          <span>${pctTotal}%</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pctTotal}%"></div></div>
      </div>
    </div>
    <div class="lb-breakdown">
      <div class="lb-part">
        <div class="lb-part-lbl">Выучено вопросов (${me.learned}/108 × 5)</div>
        <div class="lb-part-val">+${me.parts.learnedPts}</div>
      </div>
      <div class="lb-part">
        <div class="lb-part-lbl">Лучший тест (${me.mcqPct}% × 4)</div>
        <div class="lb-part-val">+${me.parts.mcqPts}</div>
      </div>
      <div class="lb-part">
        <div class="lb-part-lbl">Сам. ответы (${Math.min(me.freeDone, 30)}/30 × 8)</div>
        <div class="lb-part-val">+${me.parts.freePts}</div>
      </div>
      <div class="lb-part">
        <div class="lb-part-lbl">Тренажёры (${Math.min(me.drills, 60)}/60 × 3)</div>
        <div class="lb-part-val">+${me.parts.drillsPts}</div>
      </div>
    </div>
  `;
}

function lbFormatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}

function renderLeaderboardTable() {
  const statusEl = document.getElementById('lbStatus');
  if (statusEl) statusEl.textContent = lbStatusText;

  const wrap = document.getElementById('lbTableWrap');
  if (!wrap) return;

  const profile = lbLoadProfile();
  const me = lbGetMyStats();
  const myName = profile.name || 'Ты (локально)';

  // Собираем список: опубликованные игроки + локальная строка текущего пользователя (если ещё не опубликован или локальный балл выше)
  const rows = lbPlayers.map((p) => ({ ...p, isMe: false, isDraft: false }));
  const existingIdx = profile.name
    ? rows.findIndex((p) => p.name.toLowerCase() === profile.name.toLowerCase())
    : -1;

  if (existingIdx >= 0) {
    rows[existingIdx].isMe = true;
    if (me.score > rows[existingIdx].score) {
      rows[existingIdx] = {
        ...rows[existingIdx],
        learned: me.learned,
        mcqPct: me.mcqPct,
        mcqLabel: me.mcqLabel,
        freeDone: me.freeDone,
        drills: me.drills,
        score: me.score,
        isDraft: true
      };
    }
  } else if (me.score > 0 || profile.name) {
    rows.push({
      name: myName,
      group: profile.group || '',
      github: '',
      learned: me.learned,
      mcqPct: me.mcqPct,
      mcqLabel: me.mcqLabel,
      freeDone: me.freeDone,
      drills: me.drills,
      score: me.score,
      updatedAt: '',
      isMe: true,
      isDraft: true
    });
  }

  rows.sort((a, b) =>
    b.score - a.score || b.learned - a.learned || b.mcqPct - a.mcqPct || a.name.localeCompare(b.name, 'ru')
  );

  if (!rows.length) {
    wrap.innerHTML = `
      <div class="lb-empty">
        <div style="font-size:36px; margin-bottom:8px;">🏆</div>
        <strong>Таблица пока пуста — стань первым!</strong>
        <p style="font-size:13.5px; color:var(--text-muted); margin-top:6px;">
          Отметь выученные вопросы или пройди компьютерный тест, введи своё имя выше и нажми «Опубликовать на GitHub».
        </p>
      </div>
    `;
    return;
  }

  const medals = ['🥇', '🥈', '🥉'];
  wrap.innerHTML = `
    <div style="overflow-x:auto;">
      <table class="lb-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Участник</th>
            <th>Звание</th>
            <th>Очки</th>
            <th>Выучено</th>
            <th>Тест</th>
            <th>Ответы</th>
            <th>Тренажёры</th>
            <th>Дата</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((p, idx) => {
            const rank = lbGetRank(p.score);
            const place = idx < 3 ? `<span class="lb-medal">${medals[idx]}</span>` : `<span class="lb-place-num">${idx + 1}</span>`;
            const meTag = p.isMe
              ? (p.isDraft ? '<span class="lb-tag-draft">не опубликовано</span>' : '<span class="lb-tag-me">ты</span>')
              : '';
            const ghTag = p.github ? `<span class="lb-gh">@${lbEscape(p.github)}</span>` : '';
            const grpTag = p.group ? `<span class="lb-grp">${lbEscape(p.group)}</span>` : '';
            return `
              <tr class="${p.isMe ? 'lb-row-me' : ''} ${idx === 0 ? 'lb-row-first' : ''}">
                <td>${place}</td>
                <td>
                  <div class="lb-player-name">${lbEscape(p.name)} ${meTag}</div>
                  ${(grpTag || ghTag) ? `<div class="lb-player-sub">${grpTag} ${ghTag}</div>` : ''}
                </td>
                <td><span class="lb-rank-badge ${rank.cls}">${rank.icon} ${lbEscape(rank.title)}</span></td>
                <td><strong class="lb-pts">${p.score}</strong></td>
                <td>${p.learned} / 108</td>
                <td>${lbEscape(p.mcqLabel)}</td>
                <td>${p.freeDone}</td>
                <td>${p.drills}</td>
                <td style="color:var(--text-muted); font-size:12.5px;">${p.isDraft ? 'сейчас' : lbFormatDate(p.updatedAt)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function submitToGitHubLeaderboard() {
  const nameInput = document.getElementById('lbNameInput');
  const groupInput = document.getElementById('lbGroupInput');
  const noteEl = document.getElementById('lbSubmitNote');

  const name = lbCleanText(nameInput?.value || '', 28);
  const group = lbCleanText(groupInput?.value || '', 20);
  if (name.length < 2) {
    if (noteEl) {
      noteEl.style.display = 'block';
      noteEl.className = 'lb-note lb-note-warn';
      noteEl.textContent = '⚠️ Сначала введи своё имя или ник (минимум 2 символа).';
    }
    nameInput?.focus();
    return;
  }

  lbSaveProfile(name, group);
  renderLeaderboardTable();

  const me = lbGetMyStats();
  const payload = {
    name,
    group,
    learned: me.learned,
    mcqPct: me.mcqPct,
    mcqLabel: me.mcqLabel,
    freeDone: me.freeDone,
    drills: me.drills
  };

  const title = `[Рейтинг] ${name}${group ? ` (${group})` : ''} — ${me.score} очков`;
  const body = [
    `### Результат подготовки к зачёту по радиоматериалам`,
    ``,
    `- **Участник:** ${name}${group ? ` (${group})` : ''}`,
    `- **Очки:** ${me.score} / 1360 (${me.rank.title})`,
    `- **Выучено вопросов:** ${me.learned} / 108`,
    `- **Лучший тест:** ${me.mcqLabel}`,
    `- **Самостоятельные ответы:** ${me.freeDone}`,
    `- **Тренажёры:** ${me.drills}`,
    ``,
    `> Просто нажмите зелёную кнопку **Create / Submit new issue** — GitHub Action сам проверит данные, обновит таблицу рейтинга и закроет это обращение.`,
    ``,
    `<!-- LEADERBOARD_JSON ${JSON.stringify(payload)} -->`
  ].join('\n');

  const url = `https://github.com/${LB_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  window.open(url, '_blank', 'noopener');

  if (noteEl) {
    noteEl.style.display = 'block';
    noteEl.className = 'lb-note lb-note-ok';
    noteEl.innerHTML = '✅ Открылась страница GitHub! Нажми там зелёную кнопку <strong>Create / Submit new issue</strong>, затем вернись сюда и нажми <strong>«🔄 Обновить»</strong> — твой результат сразу появится в общем рейтинге.';
  }
}

function copyLeaderboardResult() {
  const nameInput = document.getElementById('lbNameInput');
  const groupInput = document.getElementById('lbGroupInput');
  const noteEl = document.getElementById('lbSubmitNote');
  const name = lbCleanText(nameInput?.value || 'Студент', 28);
  const group = lbCleanText(groupInput?.value || '', 20);
  lbSaveProfile(name, group);
  const me = lbGetMyStats();

  const text = `🏆 Рейтинг «Радиоматериалы»: ${name}${group ? ` (${group})` : ''} — ${me.score}/1360 (${me.rank.title}) | Выучено: ${me.learned}/108 | Тест: ${me.mcqLabel} | Ответы: ${me.freeDone} | Тренажёры: ${me.drills}`;
  navigator.clipboard?.writeText(text).then(() => {
    if (noteEl) {
      noteEl.style.display = 'block';
      noteEl.className = 'lb-note lb-note-ok';
      noteEl.textContent = '📋 Результат скопирован в буфер обмена! Можешь отправить его в чат или владельцу сайта.';
    }
  }).catch(() => {
    prompt('Скопируй свой результат:', text);
  });
}

function initLeaderboard() {
  const profile = lbLoadProfile();
  const nameInput = document.getElementById('lbNameInput');
  const groupInput = document.getElementById('lbGroupInput');
  if (nameInput && profile.name) nameInput.value = profile.name;
  if (groupInput && profile.group) groupInput.value = profile.group;

  nameInput?.addEventListener('input', () => {
    lbSaveProfile(nameInput.value, groupInput?.value || '');
    renderLeaderboardTable();
  });
  groupInput?.addEventListener('input', () => {
    lbSaveProfile(nameInput?.value || '', groupInput.value);
    renderLeaderboardTable();
  });

  renderLeaderboardSelf();
  fetchLeaderboard(false);

  if (location.hash === '#leaderboard') {
    switchSection('leaderboard');
  }
  window.addEventListener('hashchange', () => {
    if (location.hash === '#leaderboard') switchSection('leaderboard');
  });
}

document.addEventListener('DOMContentLoaded', initLeaderboard);

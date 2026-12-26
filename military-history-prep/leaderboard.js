/* ============================================================================
   РЕЙТИНГ ЛУЧШИХ ПО ВОЕННОЙ ИСТОРИИ (GITHUB: leaderboard.json + ISSUES)
   ============================================================================ */
(function () {
  const LB_REPO = "XyLIIGAH/XyLIIGAH.github.io";
  const LB_PROFILE_KEY = "vh_leaderboard_profile_v1";
  const LB_MARKER_RE = /<!--\s*LEADERBOARD_VH_JSON\s*(\{[\s\S]*?\})\s*-->/;

  let lbPlayers = [];
  let lbStatusText = "Загрузка рейтинга…";
  let lbLoading = false;

  function clampInt(v, lo, hi) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function cleanText(v, maxLen) {
    return String(v || "").replace(/\s+/g, " ").replace(/[<>`]/g, "").trim().slice(0, maxLen);
  }

  function esc(str) {
    return String(str || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function computeScore(learned, battles, quizPct, duelWins) {
    return (
      learned * 15 +
      battles * 20 +
      quizPct * 3 +
      Math.min(duelWins, 30) * 7
    );
  }

  function getRank(score) {
    if (score >= 1150) return { icon: "🏆", title: "Генералиссимус", cls: "lb-rank-gold", next: null };
    if (score >= 850)  return { icon: "🎖️", title: "Фельдмаршал",    cls: "lb-rank-purple", next: 1150 };
    if (score >= 550)  return { icon: "⚔️", title: "Полководец",     cls: "lb-rank-blue", next: 850 };
    if (score >= 300)  return { icon: "🛡️", title: "Комдив",         cls: "lb-rank-green", next: 550 };
    if (score >= 100)  return { icon: "📜", title: "Курсант",        cls: "lb-rank-warn", next: 300 };
    return               { icon: "🌱", title: "Новобранец",     cls: "lb-rank-muted", next: 100 };
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(LB_PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { name: "", group: "" };
  }

  function saveProfile(name, group) {
    const clean = { name: cleanText(name, 28), group: cleanText(group, 20) };
    try { localStorage.setItem(LB_PROFILE_KEY, JSON.stringify(clean)); } catch (e) {}
    return clean;
  }

  function getMyStats() {
    const raw = (typeof window.getVHProgressStats === "function")
      ? window.getVHProgressStats()
      : { learned: 0, battles: 0, quizPct: 0, quizLabel: "—", duelWins: 0 };
    const learned = clampInt(raw.learned, 0, 38);
    const battles = clampInt(raw.battles, 0, 16);
    const quizPct = clampInt(raw.quizPct, 0, 100);
    const quizLabel = cleanText(raw.quizLabel || (quizPct ? `${quizPct}%` : "—"), 24);
    const duelWins = clampInt(raw.duelWins, 0, 500);
    const score = computeScore(learned, battles, quizPct, duelWins);
    return {
      learned,
      battles,
      quizPct,
      quizLabel,
      duelWins,
      score,
      rank: getRank(score),
      parts: {
        learnedPts: learned * 15,
        battlesPts: battles * 20,
        quizPts: quizPct * 3,
        duelPts: Math.min(duelWins, 30) * 7
      }
    };
  }

  function parseIssue(issue) {
    if (!issue || issue.pull_request) return null;
    const title = String(issue.title || "");
    const body = String(issue.body || "");
    if (!title.includes("[Рейтинг ВИ]") && !body.includes("LEADERBOARD_VH_JSON")) return null;

    const match = body.match(LB_MARKER_RE);
    if (!match) return null;

    let raw;
    try { raw = JSON.parse(match[1]); } catch (e) { return null; }
    if (!raw || typeof raw !== "object") return null;

    const github = cleanText(issue.user?.login || "", 39);
    const name = cleanText(raw.name || github || "Курсант", 28);
    if (!name) return null;

    const group = cleanText(raw.group || "", 20);
    const learned = clampInt(raw.learned, 0, 38);
    const battles = clampInt(raw.battles, 0, 16);
    const quizPct = clampInt(raw.quizPct, 0, 100);
    const quizLabel = cleanText(raw.quizLabel || (quizPct ? `${quizPct}%` : "—"), 24);
    const duelWins = clampInt(raw.duelWins, 0, 500);
    const score = computeScore(learned, battles, quizPct, duelWins);
    const updatedAt = String(issue.updated_at || issue.created_at || "");

    return {
      key: github ? `gh:${github.toLowerCase()}` : `name:${name.toLowerCase()}`,
      name,
      group,
      github,
      learned,
      battles,
      quizPct,
      quizLabel,
      duelWins,
      score,
      updatedAt
    };
  }

  function mergePlayers(staticList, issueList) {
    const byKey = new Map();
    const ingest = (entry) => {
      if (!entry || !entry.name) return;
      const key = entry.key || (entry.github ? `gh:${entry.github.toLowerCase()}` : `name:${entry.name.toLowerCase()}`);
      const learned = clampInt(entry.learned, 0, 38);
      const battles = clampInt(entry.battles, 0, 16);
      const quizPct = clampInt(entry.quizPct, 0, 100);
      const duelWins = clampInt(entry.duelWins, 0, 500);
      const score = computeScore(learned, battles, quizPct, duelWins);
      const clean = {
        key,
        name: cleanText(entry.name, 28),
        group: cleanText(entry.group || "", 20),
        github: cleanText(entry.github || "", 39),
        learned,
        battles,
        quizPct,
        quizLabel: cleanText(entry.quizLabel || (quizPct ? `${quizPct}%` : "—"), 24),
        duelWins,
        score,
        updatedAt: String(entry.updatedAt || "")
      };
      const prev = byKey.get(key);
      if (!prev || clean.score > prev.score || (clean.score === prev.score && clean.updatedAt > prev.updatedAt)) {
        byKey.set(key, clean);
      }
    };
    (staticList || []).forEach(ingest);
    (issueList || []).forEach(ingest);

    return Array.from(byKey.values()).sort((a, b) =>
      b.score - a.score || b.learned - a.learned || b.battles - a.battles || a.name.localeCompare(b.name, "ru")
    );
  }

  async function fetchLeaderboard(manualRefresh = false) {
    if (lbLoading) return;
    lbLoading = true;
    if (manualRefresh) {
      lbStatusText = "Обновляю данные с GitHub…";
      renderTable();
    }

    let staticPlayers = [];
    let issuePlayers = [];
    let loadedFromApi = false;

    try {
      const res = await fetch("../leaderboard.json", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if ((!data.subject || data.subject === "military-history") && Array.isArray(data.players)) {
          staticPlayers = data.players;
        }
      }
    } catch (e) {}

    try {
      const res = await fetch(`https://api.github.com/repos/${LB_REPO}/issues?state=all&per_page=100`, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (res.ok) {
        const issues = await res.json();
        if (Array.isArray(issues)) {
          issuePlayers = issues.map(parseIssue).filter(Boolean);
          loadedFromApi = true;
        }
      }
    } catch (e) {}

    lbPlayers = mergePlayers(staticPlayers, issuePlayers);
    lbStatusText = loadedFromApi
      ? `Синхронизировано с GitHub · участников: ${lbPlayers.length}`
      : `Загружено из leaderboard.json · участников: ${lbPlayers.length}`;
    lbLoading = false;

    renderSelf();
    renderTable();
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
  }

  function renderSelf() {
    const me = getMyStats();
    const myBox = document.getElementById("lbMySummary");
    if (!myBox) return;

    const pctTotal = Math.min(100, Math.round((me.score / 1400) * 100));
    const nextHint = me.rank.next
      ? `До следующего звания осталось <strong>${me.rank.next - me.score}</strong> очков`
      : "Максимальное звание достигнуто! 🎉";

    myBox.innerHTML = `
      <div class="lb-score-hero">
        <div>
          <div class="lb-score-big">${me.score} <span class="lb-score-max">/ 1400</span></div>
          <div style="margin-top:6px;"><span class="lb-rank-badge ${me.rank.cls}">${me.rank.icon} ${esc(me.rank.title)}</span></div>
        </div>
        <div style="flex:1; min-width:220px;">
          <div style="display:flex; justify-content:space-between; font-size:12.8px; color:var(--ink-muted); margin-bottom:6px;">
            <span>${nextHint}</span>
            <span>${pctTotal}%</span>
          </div>
          <div class="day-progress-bar" style="height:9px;"><div class="day-progress-fill" style="width:${pctTotal}%"></div></div>
        </div>
      </div>
      <div class="lb-breakdown">
        <div class="lb-part">
          <div class="lb-part-lbl">Выучено билетов (${me.learned}/38 × 15)</div>
          <div class="lb-part-val">+${me.parts.learnedPts}</div>
        </div>
        <div class="lb-part">
          <div class="lb-part-lbl">Запомнено битв (${me.battles}/16 × 20)</div>
          <div class="lb-part-val">+${me.parts.battlesPts}</div>
        </div>
        <div class="lb-part">
          <div class="lb-part-lbl">Лучший блиц (${me.quizPct}% × 3)</div>
          <div class="lb-part-val">+${me.parts.quizPts}</div>
        </div>
        <div class="lb-part">
          <div class="lb-part-lbl">Дуэль битв (${Math.min(me.duelWins, 30)}/30 × 7)</div>
          <div class="lb-part-val">+${me.parts.duelPts}</div>
        </div>
      </div>
    `;
  }

  function renderTable() {
    const statusEl = document.getElementById("lbStatus");
    if (statusEl) statusEl.textContent = lbStatusText;

    const wrap = document.getElementById("lbTableWrap");
    if (!wrap) return;

    const profile = loadProfile();
    const me = getMyStats();
    const myName = profile.name || "Ты (локально)";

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
          battles: me.battles,
          quizPct: me.quizPct,
          quizLabel: me.quizLabel,
          duelWins: me.duelWins,
          score: me.score,
          isDraft: true
        };
      }
    } else if (me.score > 0 || profile.name) {
      rows.push({
        name: myName,
        group: profile.group || "",
        github: "",
        learned: me.learned,
        battles: me.battles,
        quizPct: me.quizPct,
        quizLabel: me.quizLabel,
        duelWins: me.duelWins,
        score: me.score,
        updatedAt: "",
        isMe: true,
        isDraft: true
      });
    }

    rows.sort((a, b) =>
      b.score - a.score || b.learned - a.learned || b.battles - a.battles || a.name.localeCompare(b.name, "ru")
    );

    if (!rows.length) {
      wrap.innerHTML = `
        <div class="lb-empty">
          <div style="font-size:36px; margin-bottom:8px;">🏆</div>
          <strong>Таблица пока пуста — стань первым!</strong>
          <p style="font-size:13.5px; color:var(--ink-muted); margin-top:6px;">
            Отметь выученные билеты или сражения, пройди блиц-тест, введи своё имя выше и нажми «Опубликовать на GitHub».
          </p>
        </div>
      `;
      return;
    }

    const medals = ["🥇", "🥈", "🥉"];
    wrap.innerHTML = `
      <div style="overflow-x:auto;">
        <table class="cheat-table lb-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Участник</th>
              <th>Звание</th>
              <th>Очки</th>
              <th>Билеты</th>
              <th>Битвы</th>
              <th>Блиц</th>
              <th>Дуэль</th>
              <th>Дата</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((p, idx) => {
              const rank = getRank(p.score);
              const place = idx < 3 ? `<span class="lb-medal">${medals[idx]}</span>` : `<strong>${idx + 1}</strong>`;
              const meTag = p.isMe
                ? (p.isDraft ? `<span class="lb-tag-draft">не опубликовано</span>` : `<span class="lb-tag-me">ты</span>`)
                : "";
              const ghTag = p.github ? `<span class="lb-gh">@${esc(p.github)}</span>` : "";
              const grpTag = p.group ? `<span class="lb-grp">${esc(p.group)}</span>` : "";
              return `
                <tr class="${p.isMe ? "lb-row-me" : ""}">
                  <td>${place}</td>
                  <td>
                    <div class="lb-player-name">${esc(p.name)} ${meTag}</div>
                    ${(grpTag || ghTag) ? `<div class="lb-player-sub">${grpTag} ${ghTag}</div>` : ""}
                  </td>
                  <td><span class="lb-rank-badge ${rank.cls}">${rank.icon} ${esc(rank.title)}</span></td>
                  <td><strong style="color:var(--crimson); font-size:15px;">${p.score}</strong></td>
                  <td>${p.learned} / 38</td>
                  <td>${p.battles} / 16</td>
                  <td>${esc(p.quizLabel)}</td>
                  <td>${p.duelWins}</td>
                  <td style="color:var(--ink-muted); font-size:12px;">${p.isDraft ? "сейчас" : formatDate(p.updatedAt)}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function submitToGitHub() {
    const nameInput = document.getElementById("lbNameInput");
    const groupInput = document.getElementById("lbGroupInput");
    const noteEl = document.getElementById("lbSubmitNote");

    const name = cleanText(nameInput?.value || "", 28);
    const group = cleanText(groupInput?.value || "", 20);
    if (name.length < 2) {
      if (noteEl) {
        noteEl.style.display = "block";
        noteEl.className = "lb-note lb-note-warn";
        noteEl.textContent = "⚠️ Сначала введи своё имя или ник (минимум 2 символа).";
      }
      nameInput?.focus();
      return;
    }

    saveProfile(name, group);
    renderTable();

    const me = getMyStats();
    const payload = {
      subject: "military-history",
      name,
      group,
      learned: me.learned,
      battles: me.battles,
      quizPct: me.quizPct,
      quizLabel: me.quizLabel,
      duelWins: me.duelWins
    };

    const title = `[Рейтинг ВИ] ${name}${group ? ` (${group})` : ""} — ${me.score} очков`;
    const body = [
      `### Результат подготовки к зачёту по Военной истории`,
      ``,
      `- **Участник:** ${name}${group ? ` (${group})` : ""}`,
      `- **Очки:** ${me.score} / 1400 (${me.rank.title})`,
      `- **Выучено билетов:** ${me.learned} / 38`,
      `- **Запомнено битв:** ${me.battles} / 16`,
      `- **Лучший блиц-тест:** ${me.quizLabel}`,
      `- **Верных ответов в Дуэли:** ${me.duelWins}`,
      ``,
      `> Просто нажмите зелёную кнопку **Create / Submit new issue** — GitHub Action сам проверит данные, обновит таблицу рейтинга и закроет это обращение.`,
      ``,
      `<!-- LEADERBOARD_VH_JSON ${JSON.stringify(payload)} -->`
    ].join("\n");

    const url = `https://github.com/${LB_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener");

    if (noteEl) {
      noteEl.style.display = "block";
      noteEl.className = "lb-note lb-note-ok";
      noteEl.innerHTML = "✅ Открылась страница GitHub! Нажми там зелёную кнопку <strong>Create / Submit new issue</strong>, затем вернись сюда и нажми <strong>«🔄 Обновить таблицу»</strong>.";
    }
  }

  function copyResult() {
    const nameInput = document.getElementById("lbNameInput");
    const groupInput = document.getElementById("lbGroupInput");
    const noteEl = document.getElementById("lbSubmitNote");
    const name = cleanText(nameInput?.value || "Курсант", 28);
    const group = cleanText(groupInput?.value || "", 20);
    saveProfile(name, group);
    const me = getMyStats();

    const text = `🏆 Рейтинг «Военная история»: ${name}${group ? ` (${group})` : ""} — ${me.score}/1400 (${me.rank.title}) | Билеты: ${me.learned}/38 | Битвы: ${me.battles}/16 | Блиц: ${me.quizLabel} | Дуэль: ${me.duelWins}`;
    navigator.clipboard?.writeText(text).then(() => {
      if (noteEl) {
        noteEl.style.display = "block";
        noteEl.className = "lb-note lb-note-ok";
        noteEl.textContent = "📋 Результат скопирован в буфер обмена!";
      }
    }).catch(() => {
      prompt("Скопируй свой результат:", text);
    });
  }

  window.updateLeaderboardSelf = function () {
    renderSelf();
    renderTable();
  };
  window.fetchLeaderboard = fetchLeaderboard;
  window.submitToGitHubLeaderboard = submitToGitHub;
  window.copyLeaderboardResult = copyResult;

  document.addEventListener("DOMContentLoaded", () => {
    const profile = loadProfile();
    const nameInput = document.getElementById("lbNameInput");
    const groupInput = document.getElementById("lbGroupInput");
    if (nameInput && profile.name) nameInput.value = profile.name;
    if (groupInput && profile.group) groupInput.value = profile.group;

    nameInput?.addEventListener("input", () => {
      saveProfile(nameInput.value, groupInput?.value || "");
      renderTable();
    });
    groupInput?.addEventListener("input", () => {
      saveProfile(nameInput?.value || "", groupInput.value);
      renderTable();
    });

    renderSelf();
    fetchLeaderboard(false);
  });
})();

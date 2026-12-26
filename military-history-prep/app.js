(function () {
  const STORAGE_KEY = "vh_prep_learned_v1";
  const THEME_KEY = "vh_prep_theme_v1";
  const KNOWN_BATTLES_KEY = "vh_prep_known_battles_v1";
  const STATS_KEY = "vh_prep_stats_v1";

  const ALL_QUESTIONS = [
    ...(window.QUESTIONS_PART_1 || []),
    ...(window.QUESTIONS_PART_2 || [])
  ].sort((a, b) => a.id - b.id);

  const ALL_BATTLES = window.BATTLES || [];
  const BATTLES_MAP = {};
  ALL_BATTLES.forEach(b => { BATTLES_MAP[b.id] = b; });

  let learnedSet = new Set();
  let knownBattlesSet = new Set();
  let persistedStats = { bestQuizPct: 0, bestQuizLabel: "—", duelWins: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    learnedSet = new Set(saved);
  } catch (e) {}
  try {
    const savedB = JSON.parse(localStorage.getItem(KNOWN_BATTLES_KEY) || "[]");
    knownBattlesSet = new Set(savedB);
  } catch (e) {}
  try {
    const savedS = JSON.parse(localStorage.getItem(STATS_KEY) || "{}");
    if (savedS && typeof savedS === "object") {
      persistedStats = {
        bestQuizPct: Number(savedS.bestQuizPct) || 0,
        bestQuizLabel: String(savedS.bestQuizLabel || "—"),
        duelWins: Number(savedS.duelWins) || 0
      };
    }
  } catch (e) {}

  function savePersistedStats() {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(persistedStats));
    } catch (e) {}
    if (typeof window.updateLeaderboardSelf === "function") window.updateLeaderboardSelf();
  }

  window.getVHProgressStats = function () {
    return {
      learned: learnedSet.size,
      battles: knownBattlesSet.size,
      quizPct: persistedStats.bestQuizPct,
      quizLabel: persistedStats.bestQuizLabel,
      duelWins: persistedStats.duelWins
    };
  };

  let state = {
    view: "chronicle",
    eraFilter: "all",
    chipFilter: "all",
    dayFilter: "all",
    search: "",
    openCards: new Set([1]),
    battlePhases: {}, // battleInstanceId -> phaseIdx
    timers: {},
    quizIdx: 0,
    quizScore: 0,
    quizAnswered: 0,
    quizLocked: false,
    // Battle Memory Trainer state
    trainerMode: "flashcards",
    fcIdx: 0,
    fcFlipped: false,
    fcOnlyUnlearned: false,
    duelFocus: "all", // all | sides | commanders | context | map
    duelScore: 0,
    duelTotal: 0,
    duelStreak: 0,
    duelCurrent: null,
    duelLocked: false,
    tableMask: { date: false, sides: false, history: false, goal: false }
  };

  function saveKnownBattles() {
    try {
      localStorage.setItem(KNOWN_BATTLES_KEY, JSON.stringify([...knownBattlesSet]));
    } catch (e) {}
    if (typeof window.updateLeaderboardSelf === "function") window.updateLeaderboardSelf();
  }

  function saveLearned() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...learnedSet]));
    } catch (e) {}
    updateProgressUI();
    if (typeof window.updateLeaderboardSelf === "function") window.updateLeaderboardSelf();
  }

  function updateProgressUI() {
    const count = learnedSet.size;
    const total = ALL_QUESTIONS.length || 38;
    const pct = Math.round((count / total) * 100);
    document.getElementById("progress-label").textContent = `${count} / ${total}`;
    document.getElementById("progress-fill-mini").style.width = pct + "%";
    const badge = document.getElementById("grade-badge");
    if (pct >= 90) { badge.textContent = "оценка 5!"; badge.style.background = "var(--olive-soft)"; badge.style.color = "var(--olive)"; }
    else if (pct >= 65) { badge.textContent = "уверенная 4"; badge.style.background = "var(--gold-soft)"; badge.style.color = "var(--gold)"; }
    else if (pct >= 30) { badge.textContent = "в процессе"; badge.style.background = "var(--gold-soft)"; badge.style.color = "var(--gold)"; }
    else { badge.textContent = "старт"; badge.style.background = "var(--bg-elev)"; badge.style.color = "var(--ink-muted)"; }
    renderEraRibbon();
    if (state.view === "plan") renderPlan();
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || "light";
    document.documentElement.setAttribute("data-theme", saved);
    document.getElementById("theme-toggle").textContent = saved === "dark" ? "☀️" : "🌙";
    document.getElementById("theme-toggle").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
      document.getElementById("theme-toggle").textContent = next === "dark" ? "☀️" : "🌙";
    });
  }

  function renderEraRibbon() {
    const ribbon = document.getElementById("era-ribbon");
    const eraCounts = {};
    ALL_QUESTIONS.forEach(q => {
      if (!eraCounts[q.era]) eraCounts[q.era] = { total: 0, done: 0 };
      eraCounts[q.era].total++;
      if (learnedSet.has(q.id)) eraCounts[q.era].done++;
    });

    ribbon.innerHTML = (window.ERAS || []).map(era => {
      const c = eraCounts[era.id] || { total: 0, done: 0 };
      const active = state.eraFilter === era.id ? "active" : "";
      return `
        <button class="era-tab ${active}" data-era="${era.id}">
          <div class="era-years">${era.years}</div>
          <div class="era-name">${era.shortTitle}</div>
          <div class="era-meta">
            <span>${era.qRange}</span>
            <span>${c.done}/${c.total} ✓</span>
          </div>
        </button>
      `;
    }).join("");

    ribbon.querySelectorAll(".era-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        const eraId = btn.dataset.era;
        if (state.view !== "chronicle") switchView("chronicle");
        if (state.eraFilter === eraId) {
          state.eraFilter = "all";
        } else {
          state.eraFilter = eraId;
        }
        renderEraRibbon();
        renderChronicle();
        const target = document.getElementById("era-sec-" + eraId);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function buildBattleWidgetHTML(battleId, instancePrefix) {
    const b = BATTLES_MAP[battleId];
    if (!b) return "";
    const instId = `${instancePrefix}_${battleId}`;
    const curPhase = state.battlePhases[instId] || 0;
    const phase = b.phases[curPhase] || b.phases[0];

    const phaseBtns = b.phases.map((p, i) => `
      <button class="phase-btn ${i === curPhase ? "active" : ""}" data-inst="${instId}" data-battle="${battleId}" data-phase="${i}">
        Этап ${i + 1}: ${p.short}
      </button>
    `).join("");

    const svgContent = b.renderSvg(curPhase);
    const ytHtml = b.video
      ? `<a class="yt-link-btn" href="${b.video.url}" target="_blank" rel="noopener noreferrer" title="${b.video.label} (${b.video.channel})">▶ YouTube-разбор</a>`
      : "";

    const hs = b.historySteps || { why: b.context, how: b.goalTitle || "", result: b.outcome };
    const drawStepsHtml = (b.drawIn30s && b.drawIn30s.length)
      ? `<details class="draw30-details">
          <summary>✏️ Как нарисовать эту схему на листке на зачёте за 30 секунд (3 штриха)</summary>
          <ol>${b.drawIn30s.map(st => `<li>${st}</li>`).join("")}</ol>
        </details>`
      : "";

    return `
      <div class="battle-widget" id="widget-${instId}" data-inst="${instId}" data-battle="${battleId}">
        <div class="battle-top">
          <div class="battle-top-left">
            <span class="battle-era-sub">${b.eraLabel || "Военная история"}</span>
            <h3>⚔ ${b.title}</h3>
          </div>
          <div class="battle-top-actions">
            <span class="battle-date-pill maskable" title="Кликните, чтобы открыть">${b.date}</span>
            ${ytHtml}
            <button class="selfcheck-btn" data-selfcheck="${instId}" title="Скрыть стороны, полководцев и справку для самопроверки">🙈 Проверить себя</button>
          </div>
        </div>

        ${b.goalTitle ? `
          <div class="battle-goal-strip">
            <strong>🎯 Цель манёвра:</strong> <span class="maskable">${b.goalTitle}</span>
          </div>
        ` : ""}

        <div class="vs-panel">
          <div class="mask-hint">🧠 Режим самопроверки: вспомните вслух стороны, полководцев и справку — кликните по размытому блоку, чтобы открыть ответ.</div>
          <div class="vs-grid">
            <div class="vs-card" style="border-top-color:${b.sideA.color || "var(--blue-unit)"}">
              <div class="vs-card-head">
                <div class="vs-icon" style="background:${b.sideA.color || "var(--blue-unit)"}">${b.sideA.icon || "⚔"}</div>
                <div class="vs-state maskable">${b.sideA.state || b.sideA.name}</div>
              </div>
              <div class="vs-cmdr">Полководец: <strong class="maskable">${b.sideA.commander || b.sideA.name}</strong></div>
              <div class="vs-forces maskable">Силы: ${b.sideA.forces}</div>
              ${b.sideA.trumpCard ? `<div class="vs-trump">Козырь: <strong class="maskable">${b.sideA.trumpCard}</strong></div>` : ""}
            </div>

            <div class="vs-center">
              <div class="vs-badge">VS</div>
            </div>

            <div class="vs-card side-b-card" style="border-top-color:${b.sideB.color || "var(--red-unit)"}">
              <div class="vs-card-head">
                <div class="vs-icon" style="background:${b.sideB.color || "var(--red-unit)"}">${b.sideB.icon || "🛡"}</div>
                <div class="vs-state maskable">${b.sideB.state || b.sideB.name}</div>
              </div>
              <div class="vs-cmdr">Полководец: <strong class="maskable">${b.sideB.commander || b.sideB.name}</strong></div>
              <div class="vs-forces maskable">Силы: ${b.sideB.forces}</div>
              ${b.sideB.trumpCard ? `<div class="vs-trump">Козырь: <strong class="maskable">${b.sideB.trumpCard}</strong></div>` : ""}
            </div>
          </div>
        </div>

        <div class="history-steps-wrap">
          <div class="history-3steps">
            <div class="h-step">
              <div class="h-step-label">1. Завязка (зачем сошлись)</div>
              <div class="maskable">${hs.why}</div>
            </div>
            <div class="h-step">
              <div class="h-step-label">2. Ключевой ход битвы</div>
              <div class="maskable">${hs.how}</div>
            </div>
            <div class="h-step">
              <div class="h-step-label">3. Итог и значение</div>
              <div class="maskable">${hs.result}</div>
            </div>
          </div>
          ${b.mnemonic ? `
            <div class="mnemonic-bar">
              <strong>🧠 Мнемоника (запомнить за 5 сек):</strong> <span class="maskable">${b.mnemonic}</span>
            </div>
          ` : ""}
        </div>

        <div class="battle-canvas-area">
          <div class="phase-controls">
            ${phaseBtns}
            <button class="play-btn" data-play="${instId}" data-battle="${battleId}">▶ Показать по этапам</button>
          </div>
          <div class="svg-frame" id="svg-${instId}">
            ${svgContent}
          </div>
          <div class="phase-caption" id="cap-${instId}">
            <strong>Этап ${curPhase + 1}. ${phase.short}:</strong> ${phase.text}
          </div>
          ${drawStepsHtml}
        </div>

        <div class="battle-outcome">
          <strong>Вклад в военное искусство:</strong> ${b.outcome}
          <div class="battle-losses-line"><strong>Потери и результат:</strong> ${b.losses}</div>
        </div>
      </div>
    `;
  }

  function wireBattleWidgets(rootEl) {
    rootEl.querySelectorAll(".phase-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const instId = btn.dataset.inst;
        const battleId = btn.dataset.battle;
        const phaseIdx = parseInt(btn.dataset.phase, 10);
        stopBattleTimer(instId);
        setBattlePhase(instId, battleId, phaseIdx);
      });
    });

    rootEl.querySelectorAll(".selfcheck-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const instId = btn.dataset.selfcheck;
        const widget = document.getElementById("widget-" + instId);
        if (!widget) return;
        const nowMasked = !widget.classList.contains("masked");
        widget.classList.toggle("masked", nowMasked);
        btn.classList.toggle("active", nowMasked);
        btn.textContent = nowMasked ? "👁 Показать всё" : "🙈 Проверить себя";
        widget.querySelectorAll(".maskable").forEach(el => el.classList.remove("revealed"));
      });
    });

    rootEl.querySelectorAll(".battle-widget .maskable").forEach(el => {
      el.addEventListener("click", (e) => {
        const w = el.closest(".battle-widget");
        if (w && w.classList.contains("masked")) {
          e.stopPropagation();
          el.classList.toggle("revealed");
        }
      });
    });

    rootEl.querySelectorAll(".play-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const instId = btn.dataset.play;
        const battleId = btn.dataset.battle;
        if (state.timers[instId]) {
          stopBattleTimer(instId);
          btn.textContent = "▶ Показать по этапам";
          return;
        }
        const b = BATTLES_MAP[battleId];
        if (!b) return;
        let idx = 0;
        setBattlePhase(instId, battleId, 0);
        btn.textContent = "⏸ Пауза";
        state.timers[instId] = setInterval(() => {
          idx = (idx + 1) % b.phases.length;
          setBattlePhase(instId, battleId, idx);
        }, 3200);
      });
    });
  }

  function stopBattleTimer(instId) {
    if (state.timers[instId]) {
      clearInterval(state.timers[instId]);
      delete state.timers[instId];
      const playBtn = document.querySelector(`.play-btn[data-play="${instId}"]`);
      if (playBtn) playBtn.textContent = "▶ Показать по этапам";
    }
  }

  function setBattlePhase(instId, battleId, phaseIdx) {
    const b = BATTLES_MAP[battleId];
    if (!b) return;
    state.battlePhases[instId] = phaseIdx;
    const svgBox = document.getElementById("svg-" + instId);
    const capBox = document.getElementById("cap-" + instId);
    const widget = document.getElementById("widget-" + instId);
    if (svgBox) svgBox.innerHTML = b.renderSvg(phaseIdx);
    const phase = b.phases[phaseIdx];
    if (capBox && phase) {
      capBox.innerHTML = `<strong>Этап ${phaseIdx + 1}. ${phase.short}:</strong> ${phase.text}`;
    }
    if (widget) {
      widget.querySelectorAll(".phase-btn").forEach((btn, i) => {
        btn.classList.toggle("active", i === phaseIdx);
      });
    }
  }

  function buildQuestionBodyHTML(q, prefix) {
    const blocksHTML = q.sections.map(sec => `
      <div class="answer-block">
        <h4>${sec.heading}</h4>
        <ul>
          ${sec.points.map(pt => `<li>${pt}</li>`).join("")}
        </ul>
      </div>
    `).join("");

    const battlesHTML = (q.battles || []).map(bid => buildBattleWidgetHTML(bid, `${prefix}_q${q.id}`)).join("");

    return `
      <div class="story-hook">
        <strong>Хронологический мостик — как к этому пришли:</strong> ${q.hook}
      </div>
      <div class="answer-grid">
        ${blocksHTML}
      </div>
      ${battlesHTML}
      <div class="memory-anchor">
        <strong>Якорь для памяти (ответ на «5» в двух фразах):</strong> ${q.anchor}
      </div>
      ${q.examTip ? `<div class="exam-tip"><strong>Что любит спрашивать преподаватель:</strong> ${q.examTip}</div>` : ""}
    `;
  }

  function matchesFilters(q) {
    if (state.eraFilter !== "all" && q.era !== state.eraFilter) return false;
    if (state.dayFilter !== "all" && String(q.day) !== String(state.dayFilter)) return false;
    if (state.chipFilter === "unlearned" && learnedSet.has(q.id)) return false;
    if (state.chipFilter === "with-battle" && (!q.battles || q.battles.length === 0)) return false;
    if (state.chipFilter === "vks" && q.id < 30) return false;
    if (state.search.trim()) {
      const s = state.search.trim().toLowerCase();
      const hay = [
        String(q.id),
        q.title,
        q.dateLabel || "",
        q.hook,
        q.anchor,
        ...(q.sections || []).flatMap(x => [x.heading, ...x.points])
      ].join(" ").toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  }

  function renderChronicle() {
    const container = document.getElementById("chronicle-list");
    const filtered = ALL_QUESTIONS.filter(matchesFilters);

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="era-banner">
          <h2>Ничего не найдено</h2>
          <p>Попробуйте сбросить фильтры или изменить поисковый запрос.</p>
        </div>
      `;
      return;
    }

    const byEra = {};
    filtered.forEach(q => {
      if (!byEra[q.era]) byEra[q.era] = [];
      byEra[q.era].push(q);
    });

    const html = (window.ERAS || []).filter(e => byEra[e.id] && byEra[e.id].length > 0).map(era => {
      const cards = byEra[era.id].map(q => {
        const isLearned = learnedSet.has(q.id);
        const isOpen = state.openCards.has(q.id) || state.search.trim().length > 0;
        const hasBattle = q.battles && q.battles.length > 0;
        return `
          <article class="q-card ${isLearned ? "learned" : ""} ${isOpen ? "open" : ""}" id="q-card-${q.id}" data-qid="${q.id}">
            <div class="q-header" data-toggle="${q.id}">
              <div class="q-head-left">
                <div class="q-num">${q.id}</div>
                <div>
                  <div class="q-title">${q.title}</div>
                  <div class="q-badges">
                    ${q.dateLabel ? `<span class="badge date">⏳ ${q.dateLabel}</span>` : ""}
                    <span class="badge day-tag">День ${q.day}</span>
                    ${hasBattle ? `<span class="badge battle-tag">🗺 Схема сражения (${q.battles.length})</span>` : ""}
                    ${q.id >= 30 ? `<span class="badge vks-tag">✈ Профиль ВКС</span>` : ""}
                    ${q.supplemented ? `<span class="badge source-missing" title="Этой презентации не было в папке — материал полностью восстановлен по программе курса">★ Дополнено сверх папки</span>` : ""}
                  </div>
                </div>
              </div>
              <div class="q-head-right">
                <button class="learn-btn ${isLearned ? "done" : ""}" data-learn="${q.id}">
                  ${isLearned ? "✓ Выучено" : "Отметить"}
                </button>
                <span class="chevron">▼</span>
              </div>
            </div>
            <div class="q-body">
              ${isOpen ? buildQuestionBodyHTML(q, "chr") : ""}
            </div>
          </article>
        `;
      }).join("");

      return `
        <section class="era-section" id="era-sec-${era.id}">
          <div class="era-banner">
            <div class="era-banner-top">
              <div class="eyebrow" style="color:var(--crimson)">${era.years} • ${era.qRange} • День ${era.day}</div>
              <span class="badge">${byEra[era.id].length} вопр.</span>
            </div>
            <h2>${era.title}</h2>
            <div class="era-bridge">
              <div class="bridge-box">
                <strong>🔗 Связка с прошлой эпохой</strong>
                ${era.bridgeFrom}
              </div>
              <div class="bridge-box">
                <strong>🚀 Главный прорыв эпохи</strong>
                ${era.breakthrough}
              </div>
            </div>
          </div>
          ${cards}
        </section>
      `;
    }).join("");

    container.innerHTML = html;

    // Bind toggles
    container.querySelectorAll(".q-header").forEach(head => {
      head.addEventListener("click", (e) => {
        if (e.target.closest(".learn-btn")) return;
        const qid = parseInt(head.dataset.toggle, 10);
        const card = document.getElementById("q-card-" + qid);
        const body = card.querySelector(".q-body");
        if (state.openCards.has(qid)) {
          state.openCards.delete(qid);
          card.classList.remove("open");
        } else {
          state.openCards.add(qid);
          if (!body.innerHTML.trim()) {
            const q = ALL_QUESTIONS.find(x => x.id === qid);
            body.innerHTML = buildQuestionBodyHTML(q, "chr");
            wireBattleWidgets(body);
          }
          card.classList.add("open");
        }
      });
    });

    container.querySelectorAll(".learn-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const qid = parseInt(btn.dataset.learn, 10);
        toggleLearned(qid);
        const card = document.getElementById("q-card-" + qid);
        const isNow = learnedSet.has(qid);
        card.classList.toggle("learned", isNow);
        btn.classList.toggle("done", isNow);
        btn.textContent = isNow ? "✓ Выучено" : "Отметить";
      });
    });

    wireBattleWidgets(container);
  }

  function toggleLearned(qid) {
    if (learnedSet.has(qid)) learnedSet.delete(qid);
    else learnedSet.add(qid);
    saveLearned();
  }

  function renderBattlesGallery() {
    const pills = document.getElementById("battle-pills");
    const gallery = document.getElementById("battles-gallery");
    const list = window.BATTLES || [];

    pills.innerHTML = list.map((b, i) => `
      <button class="b-pill" data-jump="gal_${b.id}">${i + 1}. ${b.shortName} (${b.shortDate})</button>
    `).join("");

    gallery.innerHTML = list.map(b => `
      <div id="jump-gal_${b.id}">
        ${buildBattleWidgetHTML(b.id, "gal")}
      </div>
    `).join("");

    pills.querySelectorAll(".b-pill").forEach(p => {
      p.addEventListener("click", () => {
        const el = document.getElementById("jump-" + p.dataset.jump);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    wireBattleWidgets(gallery);
  }

  function renderPlan() {
    const grid = document.getElementById("plan-grid");
    grid.innerHTML = (window.STUDY_PLAN || []).map(day => {
      const total = day.questions.length;
      const done = day.questions.filter(id => learnedSet.has(id)).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : (learnedSet.size >= 34 ? 100 : Math.round((learnedSet.size / 38) * 100));
      const complete = total > 0 && done === total;

      const chips = total > 0
        ? day.questions.map(id => {
            const q = ALL_QUESTIONS.find(x => x.id === id);
            const title = q ? q.title : "";
            return `<button class="day-q-chip ${learnedSet.has(id) ? "done" : ""}" data-openq="${id}" title="${title}">№${id}</button>`;
          }).join("")
        : `<button class="btn-primary" id="plan-go-exam">Открыть Экзаменатор →</button>`;

      return `
        <div class="day-card ${complete ? "day-complete" : ""}">
          <div class="day-top">
            <span class="day-num-badge">ДЕНЬ ${day.day}</span>
            <span class="day-hours">⏱ ${day.hours}</span>
          </div>
          <h3>${day.title}</h3>
          <p class="day-focus">${day.focus}</p>
          <div class="day-q-list">${chips}</div>
          <div class="day-schemes"><strong>🗺 Главные схемы дня:</strong> ${day.schemes}</div>
          <div style="font-size:12.5px; color:var(--ink-muted)"><strong>💡 Лайфхак:</strong> ${day.tip}</div>
          <div class="day-progress-bar"><div class="day-progress-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll(".day-q-chip").forEach(ch => {
      ch.addEventListener("click", () => openQuestionModal(parseInt(ch.dataset.openq, 10)));
    });
    const goExam = document.getElementById("plan-go-exam");
    if (goExam) goExam.addEventListener("click", () => switchView("exam"));
  }

  function openQuestionModal(qid) {
    const q = ALL_QUESTIONS.find(x => x.id === qid);
    if (!q) return;
    const backdrop = document.getElementById("modal-backdrop");
    document.getElementById("modal-title").textContent = `Вопрос №${q.id}. ${q.title}`;
    const body = document.getElementById("modal-body");
    const isLearned = learnedSet.has(q.id);
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
        <div class="q-badges">
          ${q.dateLabel ? `<span class="badge date">⏳ ${q.dateLabel}</span>` : ""}
          <span class="badge day-tag">День ${q.day}</span>
        </div>
        <button class="learn-btn ${isLearned ? "done" : ""}" id="modal-learn-btn">
          ${isLearned ? "✓ Выучено" : "Отметить выученным"}
        </button>
      </div>
      ${buildQuestionBodyHTML(q, "mod")}
    `;
    wireBattleWidgets(body);
    document.getElementById("modal-learn-btn").addEventListener("click", (e) => {
      toggleLearned(q.id);
      const now = learnedSet.has(q.id);
      e.target.classList.toggle("done", now);
      e.target.textContent = now ? "✓ Выучено" : "Отметить выученным";
      renderChronicle();
    });
    backdrop.classList.remove("hidden");
  }

  function initModal() {
    const backdrop = document.getElementById("modal-backdrop");
    document.getElementById("modal-close").addEventListener("click", () => backdrop.classList.add("hidden"));
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.add("hidden");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") backdrop.classList.add("hidden");
    });
  }

  /* EXAM SIMULATOR */
  function drawTicket() {
    const poolA = ALL_QUESTIONS.filter(q => q.id <= 24);
    const poolB = ALL_QUESTIONS.filter(q => q.id >= 25);
    const q1 = poolA[Math.floor(Math.random() * poolA.length)];
    const q2 = poolB[Math.floor(Math.random() * poolB.length)];
    const stage = document.getElementById("ticket-stage");

    stage.innerHTML = [q1, q2].map((q, idx) => `
      <div class="ticket-item">
        <div class="ticket-q-title">Вопрос ${idx + 1} (билет №${q.id}): ${q.title}</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn-secondary" data-reveal="${q.id}">Показать тезисы на «5»</button>
          <button class="btn-secondary" data-full="${q.id}">Открыть полностью со схемой</button>
        </div>
        <div class="ticket-answer hidden" id="t-ans-${q.id}" style="display:none;">
          <p style="margin:0 0 6px;"><strong>Якорь:</strong> ${q.anchor}</p>
          <ul style="margin:0; padding-left:18px;">
            ${q.sections.flatMap(s => s.points.slice(0, 2)).slice(0, 5).map(p => `<li>${p}</li>`).join("")}
          </ul>
        </div>
      </div>
    `).join("");

    stage.querySelectorAll("[data-reveal]").forEach(btn => {
      btn.addEventListener("click", () => {
        const box = document.getElementById("t-ans-" + btn.dataset.reveal);
        const vis = box.style.display === "block";
        box.style.display = vis ? "none" : "block";
        btn.textContent = vis ? "Показать тезисы на «5»" : "Скрыть подсказку";
      });
    });
    stage.querySelectorAll("[data-full]").forEach(btn => {
      btn.addEventListener("click", () => openQuestionModal(parseInt(btn.dataset.full, 10)));
    });
  }

  /* QUIZ */
  function renderQuiz() {
    const data = window.QUIZ_DATA || [];
    const stage = document.getElementById("quiz-stage");
    document.getElementById("quiz-score").textContent = `Счёт: ${state.quizScore} / ${state.quizAnswered}`;

    if (state.quizIdx >= data.length) {
      const pct = Math.round((state.quizScore / data.length) * 100);
      if (pct > persistedStats.bestQuizPct) {
        persistedStats.bestQuizPct = pct;
        persistedStats.bestQuizLabel = `${state.quizScore}/${data.length} (${pct}%)`;
        savePersistedStats();
      }
      const verdict = pct >= 85 ? "Блестяще! Уровень твёрдой «5»!" : pct >= 65 ? "Хорошо, но стоит повторить даты и блок ВКС." : "Пройдите хронику и схемы ещё раз — и всё встанет на места!";
      stage.innerHTML = `
        <div class="quiz-feedback">
          <strong>Блиц завершён!</strong> Ваш результат: ${state.quizScore} из ${data.length} (${pct}%).<br/>
          ${verdict}
        </div>
        <button class="btn-primary" id="quiz-restart">Пройти блиц заново</button>
      `;
      document.getElementById("quiz-restart").addEventListener("click", () => {
        state.quizIdx = 0; state.quizScore = 0; state.quizAnswered = 0; state.quizLocked = false;
        renderQuiz();
      });
      return;
    }

    const item = data[state.quizIdx];
    stage.innerHTML = `
      <div style="font-size:12px; color:var(--ink-muted); margin-bottom:6px;">Вопрос ${state.quizIdx + 1} из ${data.length}</div>
      <div class="quiz-question">${item.q}</div>
      <div class="quiz-options">
        ${item.opts.map((o, i) => `<button class="quiz-opt" data-opt="${i}">${o}</button>`).join("")}
      </div>
      <div id="quiz-exp"></div>
    `;

    state.quizLocked = false;
    stage.querySelectorAll(".quiz-opt").forEach(btn => {
      btn.addEventListener("click", () => {
        if (state.quizLocked) return;
        state.quizLocked = true;
        const chosen = parseInt(btn.dataset.opt, 10);
        state.quizAnswered++;
        const opts = stage.querySelectorAll(".quiz-opt");
        opts.forEach(o => o.disabled = true);
        if (chosen === item.ans) {
          btn.classList.add("correct");
          state.quizScore++;
        } else {
          btn.classList.add("wrong");
          opts[item.ans].classList.add("correct");
        }
        document.getElementById("quiz-score").textContent = `Счёт: ${state.quizScore} / ${state.quizAnswered}`;
        document.getElementById("quiz-exp").innerHTML = `
          <div class="quiz-feedback"><strong>Пояснение:</strong> ${item.exp}</div>
          <button class="btn-primary" id="quiz-next">${state.quizIdx + 1 < data.length ? "Следующий вопрос →" : "Показать итог"}</button>
        `;
        document.getElementById("quiz-next").addEventListener("click", () => {
          state.quizIdx++;
          renderQuiz();
        });
      });
    });
  }

  /* =====================================================================
     BATTLE MEMORY TRAINER: FLASHCARDS, DUEL (WITH BLIND MAPS) & CHEAT TABLE
     ===================================================================== */
  function jumpToBattleInAtlas(battleId) {
    switchView("battles");
    setTimeout(() => {
      const el = document.getElementById("jump-gal_" + battleId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  function renderTrainer() {
    document.querySelectorAll(".trainer-tab").forEach(t => {
      t.classList.toggle("active", t.dataset.tmode === state.trainerMode);
    });
    if (state.trainerMode === "flashcards") renderFlashcards();
    else if (state.trainerMode === "duel") renderDuel();
    else renderCheatTable();
  }

  function getFlashcardDeck() {
    if (!state.fcOnlyUnlearned) return ALL_BATTLES;
    const rem = ALL_BATTLES.filter(b => !knownBattlesSet.has(b.id));
    return rem.length > 0 ? rem : ALL_BATTLES;
  }

  function renderFlashcards() {
    const stage = document.getElementById("trainer-stage");
    const deck = getFlashcardDeck();
    if (state.fcIdx >= deck.length) state.fcIdx = 0;
    const b = deck[state.fcIdx];
    const isKnown = knownBattlesSet.has(b.id);
    const knownCount = knownBattlesSet.size;

    const frontHtml = `
      <div class="fc-prompt-box">
        <div style="font-size:13px; color:var(--ink-muted); font-weight:700; margin-bottom:6px;">
          Вспомните вслух: <strong>Год • Кто против кого • Полководцы • Причина битвы • Цель схемы</strong>
        </div>
        <div class="fc-mini-map">
          ${b.renderSvg(0, { blind: true })}
        </div>
        <div style="margin-top:12px;">
          <button class="btn-primary" id="fc-flip-btn">🔄 Перевернуть карточку и проверить себя</button>
        </div>
      </div>
    `;

    const hs = b.historySteps || { why: b.context, how: b.goalTitle, result: b.outcome };
    const backHtml = `
      <div class="fc-answer-panel">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <span class="badge date">⏳ ${b.date}</span>
          <span class="badge battle-tag">${b.eraLabel || ""}</span>
          ${b.video ? `<a class="yt-link-btn" href="${b.video.url}" target="_blank" rel="noopener noreferrer">▶ YouTube</a>` : ""}
        </div>

        <div class="vs-grid">
          <div class="vs-card" style="border-top-color:${b.sideA.color}">
            <div class="vs-card-head">
              <div class="vs-icon" style="background:${b.sideA.color}">${b.sideA.icon || "⚔"}</div>
              <div class="vs-state">${b.sideA.state || b.sideA.name}</div>
            </div>
            <div class="vs-cmdr">Полководец: <strong>${b.sideA.commander}</strong></div>
            <div class="vs-forces">${b.sideA.forces}</div>
          </div>
          <div class="vs-center"><div class="vs-badge">VS</div></div>
          <div class="vs-card side-b-card" style="border-top-color:${b.sideB.color}">
            <div class="vs-card-head">
              <div class="vs-icon" style="background:${b.sideB.color}">${b.sideB.icon || "🛡"}</div>
              <div class="vs-state">${b.sideB.state || b.sideB.name}</div>
            </div>
            <div class="vs-cmdr">Полководец: <strong>${b.sideB.commander}</strong></div>
            <div class="vs-forces">${b.sideB.forces}</div>
          </div>
        </div>

        <div class="history-3steps">
          <div class="h-step"><div class="h-step-label">1. Завязка</div><div>${hs.why}</div></div>
          <div class="h-step"><div class="h-step-label">2. Суть манёвра</div><div>${hs.how}</div></div>
          <div class="h-step"><div class="h-step-label">3. Итог</div><div>${hs.result}</div></div>
        </div>

        <div class="mnemonic-bar"><strong>🧠 Мнемоника:</strong> ${b.mnemonic}</div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
          <button class="btn-primary" id="fc-mark-known" style="background:var(--olive);">✓ Знаю твёрдо — дальше</button>
          <button class="btn-secondary" id="fc-mark-repeat">🔁 Повторить позже — дальше</button>
          <button class="btn-secondary" id="fc-open-atlas">🗺 Открыть полную схему</button>
        </div>
      </div>
    `;

    stage.innerHTML = `
      <div class="trainer-toolbar">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="trainer-stat-pill">Запомнено битв: ${knownCount} / ${ALL_BATTLES.length}</span>
          <label class="mask-toggle-label">
            <input type="checkbox" id="fc-filter-unlearned" ${state.fcOnlyUnlearned ? "checked" : ""}/>
            Только невыученные (${ALL_BATTLES.length - knownCount})
          </label>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-secondary" id="fc-shuffle">🔀 Случайная битва</button>
          <button class="btn-secondary" id="fc-reset-known">Сбросить отметки</button>
        </div>
      </div>

      <div class="flashcard-wrap">
        <div class="flashcard ${isKnown ? "known" : ""}">
          <div class="fc-meta-row">
            <span>Карточка ${state.fcIdx + 1} из ${deck.length} • ${b.eraLabel || ""}</span>
            <span>${isKnown ? "✅ В списке выученных" : "📌 На изучении"}</span>
          </div>
          <h3 class="fc-title">⚔ ${b.title}</h3>
          ${state.fcFlipped ? backHtml : frontHtml}
          <div class="fc-actions">
            <button class="btn-secondary" id="fc-prev">← Предыдущая</button>
            <button class="btn-secondary" id="fc-toggle-flip">${state.fcFlipped ? "Скрыть ответ" : "Показать ответ"}</button>
            <button class="btn-secondary" id="fc-next">Следующая →</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("fc-filter-unlearned").addEventListener("change", (e) => {
      state.fcOnlyUnlearned = e.target.checked;
      state.fcIdx = 0;
      state.fcFlipped = false;
      renderFlashcards();
    });
    document.getElementById("fc-shuffle").addEventListener("click", () => {
      const d = getFlashcardDeck();
      state.fcIdx = Math.floor(Math.random() * d.length);
      state.fcFlipped = false;
      renderFlashcards();
    });
    document.getElementById("fc-reset-known").addEventListener("click", () => {
      knownBattlesSet.clear();
      saveKnownBattles();
      state.fcOnlyUnlearned = false;
      renderFlashcards();
    });
    document.getElementById("fc-prev").addEventListener("click", () => {
      const d = getFlashcardDeck();
      state.fcIdx = (state.fcIdx - 1 + d.length) % d.length;
      state.fcFlipped = false;
      renderFlashcards();
    });
    document.getElementById("fc-next").addEventListener("click", () => {
      const d = getFlashcardDeck();
      state.fcIdx = (state.fcIdx + 1) % d.length;
      state.fcFlipped = false;
      renderFlashcards();
    });
    document.getElementById("fc-toggle-flip").addEventListener("click", () => {
      state.fcFlipped = !state.fcFlipped;
      renderFlashcards();
    });
    const flipBtn = document.getElementById("fc-flip-btn");
    if (flipBtn) flipBtn.addEventListener("click", () => { state.fcFlipped = true; renderFlashcards(); });

    const markKnown = document.getElementById("fc-mark-known");
    if (markKnown) markKnown.addEventListener("click", () => {
      knownBattlesSet.add(b.id);
      saveKnownBattles();
      const d = getFlashcardDeck();
      state.fcIdx = (state.fcIdx + 1) % d.length;
      state.fcFlipped = false;
      renderFlashcards();
    });
    const markRep = document.getElementById("fc-mark-repeat");
    if (markRep) markRep.addEventListener("click", () => {
      knownBattlesSet.delete(b.id);
      saveKnownBattles();
      const d = getFlashcardDeck();
      state.fcIdx = (state.fcIdx + 1) % d.length;
      state.fcFlipped = false;
      renderFlashcards();
    });
    const openAtlas = document.getElementById("fc-open-atlas");
    if (openAtlas) openAtlas.addEventListener("click", () => jumpToBattleInAtlas(b.id));
  }

  function pickRandomDistinct(arr, excludeId, count) {
    const pool = arr.filter(x => x.id !== excludeId);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  function buildDuelQuestion() {
    const b = ALL_BATTLES[Math.floor(Math.random() * ALL_BATTLES.length)];
    const types = state.duelFocus === "all"
      ? ["sides", "commanders", "context", "map"]
      : [state.duelFocus];
    const type = types[Math.floor(Math.random() * types.length)];
    const distractors = pickRandomDistinct(ALL_BATTLES, b.id, 3);

    let prompt = "";
    let showBlindMap = false;
    let mapPhase = 1;
    let formatOpt = (x) => x.title;

    if (type === "sides") {
      prompt = `Какие противоборствующие стороны сошлись в сражении «${b.title}» (${b.shortDate})?`;
      formatOpt = (x) => `${x.sideA.state}  VS  ${x.sideB.state}`;
    } else if (type === "commanders") {
      prompt = `Какие полководцы командовали армиями в сражении «${b.title}» (${b.shortDate})?`;
      formatOpt = (x) => `${x.sideA.commander}  ↔  ${x.sideB.commander}`;
    } else if (type === "context") {
      prompt = `Выберите верную историческую завязку сражения «${b.title}» (${b.shortDate}):`;
      formatOpt = (x) => (x.historySteps ? x.historySteps.why : x.context);
    } else {
      prompt = `Угадайте сражение по его тактической план-схеме (без подписей!):`;
      showBlindMap = true;
      mapPhase = Math.floor(Math.random() * 2); // phase 0 or 1
      formatOpt = (x) => `${x.title} (${x.shortDate}) — ${x.sideA.state} vs ${x.sideB.state}`;
    }

    const optsRaw = [b, ...distractors].map(x => ({ id: x.id, label: formatOpt(x), isCorrect: x.id === b.id }));
    for (let i = optsRaw.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [optsRaw[i], optsRaw[j]] = [optsRaw[j], optsRaw[i]];
    }

    return { battle: b, type, prompt, showBlindMap, mapPhase, options: optsRaw };
  }

  function renderDuel() {
    const stage = document.getElementById("trainer-stage");
    if (!state.duelCurrent) state.duelCurrent = buildDuelQuestion();
    const q = state.duelCurrent;
    const b = q.battle;

    const focusChips = [
      { id: "all", lbl: "🎲 Все типы" },
      { id: "sides", lbl: "⚔ Кто против кого" },
      { id: "commanders", lbl: "⭐ Полководцы" },
      { id: "context", lbl: "📜 Завязка / справка" },
      { id: "map", lbl: "🗺 Слепая схема!" }
    ];

    stage.innerHTML = `
      <div class="trainer-toolbar">
        <div class="duel-mode-chips">
          ${focusChips.map(c => `<button class="chip ${state.duelFocus === c.id ? "active" : ""}" data-dfocus="${c.id}">${c.lbl}</button>`).join("")}
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <span class="trainer-stat-pill">Счёт: ${state.duelScore} / ${state.duelTotal}</span>
          <span class="badge date">🔥 Серия: ${state.duelStreak}</span>
        </div>
      </div>

      <div class="duel-box">
        <div class="quiz-question">${q.prompt}</div>
        ${q.showBlindMap ? `<div class="duel-map-wrap">${b.renderSvg(q.mapPhase, { blind: true })}</div>` : ""}
        <div class="quiz-options">
          ${q.options.map((o, i) => `<button class="quiz-opt" data-dopt="${i}">${o.label}</button>`).join("")}
        </div>
        <div id="duel-feedback"></div>
      </div>
    `;

    state.duelLocked = false;
    stage.querySelectorAll("[data-dfocus]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.duelFocus = btn.dataset.dfocus;
        state.duelCurrent = buildDuelQuestion();
        renderDuel();
      });
    });

    stage.querySelectorAll("[data-dopt]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (state.duelLocked) return;
        state.duelLocked = true;
        const idx = parseInt(btn.dataset.dopt, 10);
        const chosen = q.options[idx];
        state.duelTotal++;
        const allBtns = stage.querySelectorAll("[data-dopt]");
        allBtns.forEach((ob, oi) => {
          ob.disabled = true;
          if (q.options[oi].isCorrect) ob.classList.add("correct");
        });
        if (chosen.isCorrect) {
          state.duelScore++;
          state.duelStreak++;
          persistedStats.duelWins++;
          savePersistedStats();
        } else {
          btn.classList.add("wrong");
          state.duelStreak = 0;
        }
        document.getElementById("duel-feedback").innerHTML = `
          <div class="mnemonic-bar" style="margin-bottom:10px;">
            <strong>${chosen.isCorrect ? "✅ Верно!" : "❌ Не совсем."}</strong> ${b.mnemonic}<br/>
            <span style="font-size:12.5px; color:var(--ink-muted);"><strong>Цель схемы:</strong> ${b.goalTitle}</span>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn-primary" id="duel-next-btn">Следующий вопрос →</button>
            <button class="btn-secondary" id="duel-open-map">🗺 Открыть схему «${b.shortName}»</button>
          </div>
        `;
        document.getElementById("duel-next-btn").addEventListener("click", () => {
          state.duelCurrent = buildDuelQuestion();
          renderDuel();
        });
        document.getElementById("duel-open-map").addEventListener("click", () => jumpToBattleInAtlas(b.id));
      });
    });
  }

  function renderCheatTable() {
    const stage = document.getElementById("trainer-stage");
    const m = state.tableMask;

    const rows = ALL_BATTLES.map((b, i) => {
      const hs = b.historySteps || { why: b.context, result: b.outcome };
      return `
        <tr>
          <td style="font-weight:800; color:var(--ink-muted);">${i + 1}</td>
          <td class="cheat-mask-cell ${m.date ? "blurred" : ""}" style="white-space:nowrap; font-weight:800; color:var(--gold);">${b.shortDate}</td>
          <td>
            <div style="font-weight:800; margin-bottom:4px;">${b.shortName}</div>
            <button class="link-btn" data-jumpbattle="${b.id}" style="font-size:11.5px; padding:0;">Открыть схему →</button>
          </td>
          <td class="cheat-mask-cell ${m.sides ? "blurred" : ""}">
            <div style="color:${b.sideA.color}; font-weight:700;">${b.sideA.state}</div>
            <div style="font-size:12px; color:var(--ink-muted); margin-bottom:4px;">${b.sideA.commander}</div>
            <div style="color:${b.sideB.color}; font-weight:700;">VS ${b.sideB.state}</div>
            <div style="font-size:12px; color:var(--ink-muted);">${b.sideB.commander}</div>
          </td>
          <td class="cheat-mask-cell ${m.history ? "blurred" : ""}">
            <div><strong>Завязка:</strong> ${hs.why}</div>
            <div style="margin-top:3px; color:var(--olive);"><strong>Итог:</strong> ${hs.result}</div>
          </td>
          <td class="cheat-mask-cell ${m.goal ? "blurred" : ""}">
            <div>${b.goalTitle}</div>
            <div style="margin-top:4px; font-size:12px; color:var(--gold);"><strong>🧠</strong> ${b.mnemonic}</div>
          </td>
          <td>
            ${b.video ? `<a class="yt-link-btn" href="${b.video.url}" target="_blank" rel="noopener noreferrer" style="padding:4px 9px; font-size:11px;">▶ YouTube</a>` : ""}
          </td>
        </tr>
      `;
    }).join("");

    stage.innerHTML = `
      <div class="trainer-toolbar">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <span style="font-size:12.5px; font-weight:800; color:var(--navy);">🙈 Скрыть колонки (клик по ячейке открывает):</span>
          <label class="mask-toggle-label"><input type="checkbox" data-tmask="date" ${m.date ? "checked" : ""}/> Год</label>
          <label class="mask-toggle-label"><input type="checkbox" data-tmask="sides" ${m.sides ? "checked" : ""}/> Стороны и полководцы</label>
          <label class="mask-toggle-label"><input type="checkbox" data-tmask="history" ${m.history ? "checked" : ""}/> Справка</label>
          <label class="mask-toggle-label"><input type="checkbox" data-tmask="goal" ${m.goal ? "checked" : ""}/> Цель и мнемоника</label>
        </div>
      </div>

      <div class="cheat-table-wrap">
        <table class="cheat-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Год</th>
              <th>Сражение</th>
              <th>Противоборствующие стороны и полководцы</th>
              <th>Краткая историческая справка</th>
              <th>Цель схемы и мнемоника</th>
              <th>Видео</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    stage.querySelectorAll("[data-tmask]").forEach(cb => {
      cb.addEventListener("change", () => {
        state.tableMask[cb.dataset.tmask] = cb.checked;
        renderCheatTable();
      });
    });
    stage.querySelectorAll(".cheat-mask-cell").forEach(cell => {
      cell.addEventListener("click", () => {
        if (cell.classList.contains("blurred")) cell.classList.toggle("peeked");
      });
    });
    stage.querySelectorAll("[data-jumpbattle]").forEach(btn => {
      btn.addEventListener("click", () => jumpToBattleInAtlas(btn.dataset.jumpbattle));
    });
  }

  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.getElementById("view-" + viewName).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.view === viewName));
    if (viewName === "battles" && !document.getElementById("battles-gallery").innerHTML.trim()) {
      renderBattlesGallery();
    }
    if (viewName === "trainer") renderTrainer();
    if (viewName === "plan") renderPlan();
    if (viewName === "leaderboard" && typeof window.updateLeaderboardSelf === "function") {
      window.updateLeaderboardSelf();
    }
    if (viewName === "exam" && !document.getElementById("ticket-stage").innerHTML.trim()) {
      drawTicket();
      renderQuiz();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initControls() {
    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
    document.querySelectorAll(".trainer-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        state.trainerMode = tab.dataset.tmode;
        renderTrainer();
      });
    });
    document.getElementById("search-input").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderChronicle();
    });
    document.querySelectorAll(".chip").forEach(ch => {
      ch.addEventListener("click", () => {
        document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
        ch.classList.add("active");
        state.chipFilter = ch.dataset.filter;
        if (state.chipFilter === "vks") state.eraFilter = "all";
        renderEraRibbon();
        renderChronicle();
      });
    });
    document.getElementById("day-filter").addEventListener("change", (e) => {
      state.dayFilter = e.target.value;
      if (state.dayFilter !== "all") state.eraFilter = "all";
      renderEraRibbon();
      renderChronicle();
    });
    document.getElementById("draw-ticket-btn").addEventListener("click", drawTicket);
    document.getElementById("reset-progress-btn").addEventListener("click", () => {
      if (confirm("Сбросить отметки о выученных вопросах?")) {
        learnedSet.clear();
        saveLearned();
        renderChronicle();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initModal();
    initControls();
    updateProgressUI();
    renderChronicle();
    if (location.hash === "#leaderboard") switchView("leaderboard");
    window.addEventListener("hashchange", () => {
      if (location.hash === "#leaderboard") switchView("leaderboard");
    });
  });
})();

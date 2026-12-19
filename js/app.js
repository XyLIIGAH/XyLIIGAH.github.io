const COURSE_FALLBACK = [
  { id: "radiomaterials", title: "Радиоматериалы", subtitle: "Материалы и компоненты" },
  { id: "electronics", title: "Электроника", subtitle: "Приборы и схемы" },
  { id: "otc", title: "ОТЦ", subtitle: "Основы теории цепей" }
];

const LINK_FALLBACK = [
  {
    id: "electronics-book",
    title: "Книга по электронике",
    subtitle: "Учебное пособие А.А. Дурнакова",
    href: "https://XyLIIGAH.github.io/lectures/electronics/0/1.pdf",
    icon: "pdf"
  },
  {
    id: "mathkniga",
    title: "Книга по СГМ",
    subtitle: "Содержит несколько полезных тем из ДГМ",
    href: "https://XyLIIGAH.github.io/lectures/electronics/0/2.pdf",
    icon: "pdf"
  },
  {
    id: "resheb",
    title: "Задачник по ДГМ",
    subtitle: "Оттуда берёт задачи на практику И.А. Шестакова",
    href: "https://XyLIIGAH.github.io/lectures/electronics/0/3.pdf",
    icon: "pdf"
  },
  {
    id: "linux",
    title: "Книга 'Внутреннее устройство Linux'",
    subtitle: "Книга Д.В. Кетова, по ней составляет презентации препод по Linux (файл весом >100 МБ на сайт нельзя загрузить)",
    href: "https://vk.ru/wall-159224823_101056",
    icon: "link"
  },
  {
    id: "otc",
    title: "ГИПЕРМЕТОД",
    subtitle: "Содержит все материалы по ОТЦ",
    href: "https://learn.urfu.ru/subject/lessons/index/subject_id/2585",
    icon: "link"
  }
];

const app = document.getElementById("app");
let catalog = {
  courses: COURSE_FALLBACK.map((c) => ({ ...c, lectures: [] })),
  links: LINK_FALLBACK
};
let leaderboardTop = [];
let lightboxKeys = null;

/* ---------- Иконки ---------- */
const ICONS = {
  book: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v16H6.5A2.5 2.5 0 0 0 4 20.5V4.5z"/>
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/>
      <line x1="9" y1="7" x2="16" y2="7"/>
      <line x1="9" y1="11" x2="16" y2="11"/>
    </svg>`,
  pdf: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/>
      <polyline points="14 2 14 7 19 7"/>
      <line x1="9" y1="13" x2="15" y2="13"/>
      <line x1="9" y1="17" x2="15" y2="17"/>
    </svg>`,
  link: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/>
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/>
    </svg>`,
  arrow: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round">
      <line x1="5" y1="12" x2="19" y2="12"/>
      <polyline points="12 5 19 12 12 19"/>
    </svg>`,
  prep: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
      <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/>
    </svg>`,
  trophy: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
      <path d="M4 22h16"/>
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
    </svg>`
};

function siteTabsNav(active = "lectures") {
  return `
    <nav class="site-tabs" aria-label="Разделы сайта">
      <a class="site-tab${active === "lectures" ? " active" : ""}" href="#/">
        <span class="site-tab-icon" aria-hidden="true">${ICONS.book}</span>
        <span>Конспекты лекций</span>
      </a>
      <a class="site-tab${active === "prep" ? " active" : ""}" href="radiomaterials-prep/">
        <span class="site-tab-icon" aria-hidden="true">${ICONS.prep}</span>
        <span>Подготовка к зачёту по радиоматериалам</span>
      </a>
    </nav>
  `;
}

function prepFeatureCard() {
  return `
    <a class="link-card link-card-featured" href="radiomaterials-prep/">
      <div class="link-icon" aria-hidden="true">${ICONS.prep}</div>
      <div class="link-text">
        <h3>Подготовка к зачёту по радиоматериалам</h3>
        <p>Интерактивная база (108 вопросов), калькуляторы маркировки, схемы по ГОСТ, величины и симулятор зачёта</p>
      </div>
      <div class="link-arrow" aria-hidden="true">${ICONS.arrow}</div>
    </a>
  `;
}

function leaderboardPreviewCard() {
  const medals = ["🥇", "🥈", "🥉"];
  const topHtml = leaderboardTop.length
    ? `<div class="lb-mini-list">${leaderboardTop.slice(0, 3).map((p, i) => `
        <span class="lb-mini-pill">
          <span>${medals[i]}</span>
          <strong>${escapeHtml(p.name)}</strong>
          <span class="lb-mini-pts">${p.score} б.</span>
        </span>
      `).join("")}</div>`
    : `<p>Таблица лидеров на GitHub — отмечай вопросы, проходи тест и отправь свой результат первым!</p>`;

  return `
    <a class="link-card link-card-trophy" href="radiomaterials-prep/#leaderboard">
      <div class="link-icon" aria-hidden="true">${ICONS.trophy}</div>
      <div class="link-text">
        <h3>Рейтинг лучших по подготовке</h3>
        ${topHtml}
      </div>
      <div class="link-arrow" aria-hidden="true">${ICONS.arrow}</div>
    </a>
  `;
}

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  return {
    courseId: parts[0] || null,
    lectureId: parts[1] || null,
    slide: parts[2] ? Number(parts[2]) : null
  };
}

function findCourse(id) {
  return catalog.courses.find((c) => c.id === id);
}

function findLecture(course, id) {
  return course?.lectures.find((l) => String(l.id) === String(id));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function render() {
  if (lightboxKeys) {
    window.removeEventListener("keydown", lightboxKeys);
    lightboxKeys = null;
  }
  const { courseId, lectureId, slide } = parseHash();
  const course = findCourse(courseId);
  const lecture = findLecture(course, lectureId);

  if (course && lecture) {
    app.innerHTML = lectureView(course, lecture);
    bindLightbox(course, lecture, Number.isFinite(slide) ? slide : 0);
    return;
  }
  if (course) {
    app.innerHTML = courseView(course);
    return;
  }
  app.innerHTML = homeView();
}

function homeView() {
  const links = catalog.links || [];
  return `
    <div class="wrap">
      <header class="topbar">
        <div class="brand">
          <small>Конспект лекций</small>
          <strong>Радиотехнические дисциплины</strong>
        </div>
        ${siteTabsNav("lectures")}
      </header>
      <section class="hero">
        <h1>Выберите предмет</h1>
        <p class="lead">
          Откройте курс, найдите нужную лекцию и листайте слайды.
          Нажмите на картинку, чтобы увеличить её на весь экран.
        </p>
      </section>

      <h2 class="section-title">
        <span class="section-icon">${ICONS.book}</span>
        Конспекты лекций
      </h2>
      <div class="grid">
        ${catalog.courses.map((course, i) => `
          <a class="card" href="#/${escapeHtml(course.id)}">
            <div class="kicker">Курс ${i + 1}</div>
            <h3>${escapeHtml(course.title)}</h3>
            <p>${escapeHtml(course.subtitle || "")}</p>
            <p class="meta" style="margin-top:14px">
              ${course.lectures.length} ${plural(course.lectures.length, "лекция", "лекции", "лекций")}
            </p>
          </a>
        `).join("")}
      </div>

      <h2 class="section-title">
        <span class="section-icon">${ICONS.prep}</span>
        Подготовка к зачёту
      </h2>
      <div class="links">
        ${prepFeatureCard()}
        ${leaderboardPreviewCard()}
      </div>

      ${links.length ? `
        <h2 class="section-title">
          <span class="section-icon">${ICONS.link}</span>
          Полезные ссылки
        </h2>
        <div class="links">
          ${links.map((link) => linkCard(link)).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function linkCard(link) {
  const iconKey = link.icon && ICONS[link.icon] ? link.icon : "link";
  return `
    <a class="link-card" href="${escapeHtml(link.href)}"
       target="_blank" rel="noopener">
      <div class="link-icon" aria-hidden="true">${ICONS[iconKey]}</div>
      <div class="link-text">
        <h3>${escapeHtml(link.title)}</h3>
        <p>${escapeHtml(link.subtitle || "")}</p>
      </div>
      <div class="link-arrow" aria-hidden="true">${ICONS.arrow}</div>
    </a>
  `;
}

function courseView(course) {
  const lectures = [...course.lectures].sort((a, b) => Number(a.id) - Number(b.id));
  return `
    <div class="wrap">
      <header class="topbar">
        <div class="brand">
          <small>${escapeHtml(course.subtitle || "Курс")}</small>
          <strong>${escapeHtml(course.title)}</strong>
        </div>
        <div class="topbar-nav">
          ${siteTabsNav("lectures")}
          <a class="crumb" href="#/">Все предметы</a>
        </div>
      </header>
      ${course.id === "radiomaterials" ? `
        <div class="links" style="margin-bottom:28px">
          ${prepFeatureCard()}
        </div>
      ` : ""}
      <section class="page-head">
        <h1>Лекции</h1>
        <p class="lead">Папки с картинками внутри курса автоматически становятся лекциями.</p>
      </section>
      ${lectures.length ? `
        <div class="lectures">
          ${lectures.map((lecture) => `
            <a class="card lecture-card" href="#/${escapeHtml(course.id)}/${escapeHtml(lecture.id)}">
              <div class="num">${escapeHtml(lecture.id)}</div>
              <h2 style="margin:0;font-size:20px">${escapeHtml(lecture.title)}</h2>
              <p>${lecture.images.length} ${plural(lecture.images.length, "слайд", "слайда", "слайдов")}</p>
            </a>
          `).join("")}
        </div>
      ` : `
        <div class="empty">Пока нет лекций. Добавьте папки с картинками в <code>lectures/${escapeHtml(course.id)}/</code> и обновите индекс.</div>
      `}
    </div>
  `;
}

function lectureView(course, lecture) {
  return `
    <div class="wrap">
      <header class="topbar">
        <div class="brand">
          <small>${escapeHtml(course.title)}</small>
          <strong>${escapeHtml(lecture.title)}</strong>
        </div>
        <a class="crumb" href="#/${escapeHtml(course.id)}">К списку лекций</a>
      </header>
      <div class="viewer-head">
        <p class="lead" style="margin:0">
          ${lecture.images.length} ${plural(lecture.images.length, "картинка", "картинки", "картинок")}.
          Листайте вниз или откройте на весь экран и переключайте стрелками.
        </p>
      </div>
      <div class="slides">
        ${lecture.images.map((src, index) => `
          <figure class="slide">
            <button type="button" data-open="${index}" aria-label="Открыть слайд ${index + 1}">
              <img src="${escapeHtml(src)}" alt="${escapeHtml(lecture.title)} — слайд ${index + 1}" loading="lazy">
            </button>
            <figcaption>
              <span>Слайд ${index + 1}</span>
              <span>Нажмите, чтобы увеличить</span>
            </figcaption>
          </figure>
        `).join("")}
      </div>
    </div>
    <div class="lightbox" hidden>
      <div class="lb-top">
        <span id="lb-title"></span>
        <button class="icon-btn" type="button" data-close>Закрыть</button>
      </div>
      <div class="lb-stage">
        <img id="lb-image" alt="">
      </div>
      <div class="lb-bottom">
        <button class="icon-btn" type="button" data-prev>←</button>
        <span class="hint" id="lb-counter"></span>
        <button class="icon-btn" type="button" data-next>→</button>
      </div>
    </div>
  `;
}

function bindLightbox(course, lecture, startIndex) {
  const box = app.querySelector(".lightbox");
  const image = app.querySelector("#lb-image");
  const title = app.querySelector("#lb-title");
  const counter = app.querySelector("#lb-counter");
  let index = 0;
  let startX = 0;

  const show = (nextIndex) => {
    index = (nextIndex + lecture.images.length) % lecture.images.length;
    image.src = lecture.images[index];
    image.alt = `${lecture.title} — слайд ${index + 1}`;
    title.textContent = `${lecture.title} · слайд ${index + 1}`;
    counter.textContent = `${index + 1} / ${lecture.images.length}`;
    history.replaceState(null, "", `#/${course.id}/${lecture.id}/${index + 1}`);
  };

  const open = (nextIndex) => {
    box.hidden = false;
    show(nextIndex);
  };

  const close = () => {
    box.hidden = true;
    history.replaceState(null, "", `#/${course.id}/${lecture.id}`);
  };

  app.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => open(Number(btn.dataset.open)));
  });
  box.querySelector("[data-close]").addEventListener("click", close);
  box.querySelector("[data-prev]").addEventListener("click", () => show(index - 1));
  box.querySelector("[data-next]").addEventListener("click", () => show(index + 1));
  box.addEventListener("click", (event) => {
    if (event.target === box || event.target.classList.contains("lb-stage")) close();
  });

  function onKey(event) {
    if (box.hidden) return;
    if (event.key === "Escape") close();
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  }
  lightboxKeys = onKey;
  window.addEventListener("keydown", onKey);

  image.addEventListener("pointerdown", (event) => {
    startX = event.clientX;
  });
  image.addEventListener("pointerup", (event) => {
    const dx = event.clientX - startX;
    if (dx > 50) show(index - 1);
    if (dx < -50) show(index + 1);
  });

  if (startIndex > 0 && startIndex <= lecture.images.length) {
    open(startIndex - 1);
  }
}

function plural(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

async function loadLeaderboardPreview() {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
  const scoreOf = (l, m, f, d) => l * 5 + m * 4 + Math.min(f, 30) * 8 + Math.min(d, 60) * 3;
  const byKey = new Map();
  const add = (p) => {
    if (!p || !p.name) return;
    const key = p.github ? `gh:${String(p.github).toLowerCase()}` : `name:${String(p.name).toLowerCase()}`;
    const l = clamp(p.learned, 0, 108);
    const m = clamp(p.mcqPct, 0, 100);
    const f = clamp(p.freeDone, 0, 500);
    const d = clamp(p.drills, 0, 1000);
    const score = scoreOf(l, m, f, d);
    const prev = byKey.get(key);
    if (!prev || score > prev.score) byKey.set(key, { name: String(p.name).slice(0, 28), score });
  };
  try {
    const r = await fetch("leaderboard.json", { cache: "no-store" });
    if (r.ok) {
      const data = await r.json();
      (data.players || []).forEach(add);
    }
  } catch {}
  try {
    const r = await fetch("https://api.github.com/repos/XyLIIGAH/XyLIIGAH.github.io/issues?state=all&per_page=50", {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (r.ok) {
      const issues = await r.json();
      (Array.isArray(issues) ? issues : []).forEach((issue) => {
        if (issue.pull_request) return;
        const body = String(issue.body || "");
        const m = body.match(/<!--\s*LEADERBOARD_JSON\s*(\{[\s\S]*?\})\s*-->/);
        if (!m) return;
        try {
          const raw = JSON.parse(m[1]);
          add({ ...raw, github: issue.user?.login || "" });
        } catch {}
      });
    }
  } catch {}
  leaderboardTop = Array.from(byKey.values()).sort((a, b) => b.score - a.score);
  if (!parseHash().courseId) render();
}

async function boot() {
  try {
    const res = await fetch("lectures.json", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      catalog = {
        courses: data.courses || [],
        links: data.links || []
      };
    }
  } catch {
    // file:// или отсутствующий index — оставляем fallback
  }
  render();
  addEventListener("hashchange", render);
  loadLeaderboardPreview();
}

boot();
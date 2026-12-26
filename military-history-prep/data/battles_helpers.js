/* Shared YouTube-style tactical SVG rendering engine for all 16 battles
   Inspired by «Поля сражений» (Kings & Generals), SPQR, Живая карта & The Operations Room */
(function () {
  let uidCounter = 0;

  const THEMES = {
    "dark-olive": {
      bg1: "#181d14",
      bg2: "#22291c",
      grid: "rgba(218, 205, 165, 0.06)",
      contour: "rgba(180, 175, 130, 0.12)",
      text: "#f2ecd9",
      muted: "#b7b29c",
      hudBg: "rgba(12, 15, 10, 0.86)",
      hudStroke: "rgba(224, 198, 128, 0.32)",
      legendBg: "rgba(12, 15, 10, 0.84)",
      isDark: true
    },
    "topo-green": {
      bg1: "#2a3520",
      bg2: "#3b472b",
      grid: "rgba(255, 250, 220, 0.07)",
      contour: "rgba(220, 210, 155, 0.16)",
      text: "#f6f2e2",
      muted: "#d2cca9",
      hudBg: "rgba(16, 22, 13, 0.86)",
      hudStroke: "rgba(232, 206, 136, 0.36)",
      legendBg: "rgba(16, 22, 13, 0.84)",
      isDark: true
    },
    "parchment": {
      bg1: "#eadfc5",
      bg2: "#dccca8",
      grid: "rgba(110, 88, 52, 0.10)",
      contour: "rgba(125, 98, 56, 0.18)",
      text: "#221c14",
      muted: "#5c4d38",
      hudBg: "rgba(28, 24, 18, 0.90)",
      hudStroke: "rgba(212, 177, 106, 0.55)",
      legendBg: "rgba(252, 247, 234, 0.92)",
      isDark: false
    },
    "staff-ww2": {
      bg1: "#efe8d4",
      bg2: "#e3d9be",
      grid: "rgba(80, 95, 115, 0.11)",
      contour: "rgba(130, 112, 78, 0.20)",
      text: "#1b2330",
      muted: "#4f5c70",
      hudBg: "rgba(22, 30, 44, 0.92)",
      hudStroke: "rgba(228, 192, 108, 0.5)",
      legendBg: "rgba(253, 250, 241, 0.93)",
      isDark: false
    },
    "radar-dark": {
      bg1: "#0a1321",
      bg2: "#101e33",
      grid: "rgba(86, 194, 255, 0.08)",
      contour: "rgba(86, 224, 170, 0.15)",
      text: "#e6f2ff",
      muted: "#8fb1d4",
      hudBg: "rgba(7, 13, 24, 0.92)",
      hudStroke: "rgba(92, 196, 255, 0.42)",
      legendBg: "rgba(7, 13, 24, 0.90)",
      isDark: true
    }
  };

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function mapFrame(cfg) {
    const u = ++uidCounter;
    const t = THEMES[cfg.theme || "dark-olive"] || THEMES["dark-olive"];
    const blind = !!(cfg.opts && cfg.opts.blind);
    const colA = cfg.colorA || "#2e8b9e";
    const colB = cfg.colorB || "#c9382e";
    const ratio = Math.max(12, Math.min(88, cfg.ratioPct || 50));

    const labelA = blind ? "СТОРОНА А" : (cfg.hudA || "Сторона А");
    const labelB = blind ? "СТОРОНА Б" : (cfg.hudB || "Сторона Б");
    const numA = blind ? "?" : (cfg.numA || "");
    const numB = blind ? "?" : (cfg.numB || "");
    const phaseTag = blind ? "УГАДАЙ СРАЖЕНИЕ ПО СХЕМЕ" : (cfg.phaseTag || "");

    const processed = (cfg.inner || "")
      .replace(/url\(#arrA\)/g, `url(#arrA_${u})`)
      .replace(/url\(#arrB\)/g, `url(#arrB_${u})`)
      .replace(/url\(#arrGold\)/g, `url(#arrGold_${u})`)
      .replace(/url\(#arrGreen\)/g, `url(#arrGreen_${u})`)
      .replace(/url\(#arrCyan\)/g, `url(#arrCyan_${u})`)
      .replace(/url\(#arrWhite\)/g, `url(#arrWhite_${u})`);

    const legendItems = blind
      ? [
          { sym: "inf", color: colA, label: "Силы стороны А" },
          { sym: "cav", color: colA, label: "Фланги / манёвр" },
          { sym: "inf", color: colB, label: "Силы стороны Б" },
          { sym: "arr", color: "#e5b84b", label: "Решающий удар" }
        ]
      : (cfg.legend || [
          { sym: "inf", color: colA, label: cfg.legendInfA || "Пехота А" },
          { sym: "cav", color: colA, label: "Конница" },
          { sym: "inf", color: colB, label: cfg.legendInfB || "Противник" },
          { sym: "arr", color: "#e5b84b", label: "Главный удар" }
        ]);

    const legendSvg = legendItems.map((it, idx) => {
      const lx = 12 + idx * 200;
      let icon = "";
      if (it.sym === "inf") {
        icon = `<rect x="${lx}" y="6" width="15" height="10.5" rx="1.5" fill="${it.color}" stroke="#fff" stroke-width="1"/>
                <line x1="${lx}" y1="6" x2="${lx + 15}" y2="16.5" stroke="rgba(255,255,255,0.75)" stroke-width="1"/>
                <line x1="${lx + 15}" y1="6" x2="${lx}" y2="16.5" stroke="rgba(255,255,255,0.75)" stroke-width="1"/>`;
      } else if (it.sym === "cav") {
        icon = `<rect x="${lx}" y="6" width="15" height="10.5" rx="1.5" fill="#f7f4eb" stroke="${it.color}" stroke-width="1.2"/>
                <polygon points="${lx},16.5 ${lx + 15},6 ${lx + 15},16.5" fill="${it.color}"/>`;
      } else if (it.sym === "dots") {
        icon = `<circle cx="${lx + 2.5}" cy="11.5" r="2" fill="${it.color}"/>
                <circle cx="${lx + 8}" cy="11.5" r="2" fill="${it.color}"/>
                <circle cx="${lx + 13.5}" cy="11.5" r="2" fill="${it.color}"/>`;
      } else if (it.sym === "fort") {
        icon = `<rect x="${lx + 3.5}" y="7" width="8.5" height="8.5" transform="rotate(45 ${lx + 7.75} 11.25)" fill="${it.color}" stroke="#fff" stroke-width="1"/>`;
      } else if (it.sym === "arr") {
        icon = `<line x1="${lx}" y1="11.5" x2="${lx + 13}" y2="11.5" stroke="${it.color}" stroke-width="2.4"/>
                <polygon points="${lx + 11},7.5 ${lx + 17},11.5 ${lx + 11},15.5" fill="${it.color}"/>`;
      } else {
        icon = `<rect x="${lx}" y="6" width="15" height="10.5" rx="2" fill="${it.color}" stroke="#fff" stroke-width="1"/>`;
      }
      const txt = it.label.length > 26 ? it.label.slice(0, 25) + "…" : it.label;
      return `${icon}<text x="${lx + 21}" y="14.8" font-size="9.8" font-weight="700" fill="${t.isDark ? "#e6e2d0" : "#221d15"}">${esc(txt)}</text>`;
    }).join("");

    const barW = 330;
    const barX = 255;
    const splitX = barX + Math.round((barW * ratio) / 100);

    return `
      <svg viewBox="0 0 840 440" xmlns="http://www.w3.org/2000/svg" role="img" class="tactical-svg">
        <defs>
          <radialGradient id="bgGrad_${u}" cx="50%" cy="48%" r="68%">
            <stop offset="0%" stop-color="${t.bg2}"/>
            <stop offset="100%" stop-color="${t.bg1}"/>
          </radialGradient>
          <pattern id="grid_${u}" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${t.grid}" stroke-width="1"/>
          </pattern>
          <filter id="glow_${u}" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2.2" flood-color="#000" flood-opacity="0.48"/>
          </filter>
          <marker id="arrA_${u}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="${colA}"/>
          </marker>
          <marker id="arrB_${u}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="${colB}"/>
          </marker>
          <marker id="arrGold_${u}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ebb948"/>
          </marker>
          <marker id="arrGreen_${u}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#42b874"/>
          </marker>
          <marker id="arrCyan_${u}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#4cc9ff"/>
          </marker>
          <marker id="arrWhite_${u}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ffffff"/>
          </marker>
        </defs>

        <!-- Atmospheric battlefield surface -->
        <rect width="840" height="440" fill="url(#bgGrad_${u})"/>
        <rect width="840" height="440" fill="url(#grid_${u})"/>

        <!-- Subtle map contours -->
        <g fill="none" stroke="${t.contour}" stroke-width="1.2">
          <path d="M -20 120 Q 160 85 320 135 T 700 105 T 870 155"/>
          <path d="M -20 330 Q 210 290 420 338 T 870 310"/>
        </g>

        <!-- Battle Content -->
        <g filter="url(#glow_${u})">
          ${processed}
        </g>

        <!-- Top Force-Ratio HUD (Leuctra / Kings & Generals style) -->
        <g transform="translate(16, 10)">
          <rect x="0" y="0" width="808" height="40" rx="9" fill="${t.hudBg}" stroke="${t.hudStroke}" stroke-width="1.2"/>
          <!-- Side A emblem & label -->
          <circle cx="20" cy="20" r="12" fill="${colA}" stroke="#fff" stroke-width="1.4"/>
          <text x="20" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${blind ? "A" : esc(cfg.iconA || "⚔")}</text>
          <text x="38" y="17" font-size="11" font-weight="800" fill="#f7f2e4">${esc(labelA)}</text>
          <text x="38" y="31" font-size="10.5" font-weight="700" fill="#d9cca8">${esc(numA)}</text>

          <!-- Center proportional force bar -->
          <rect x="${barX}" y="14" width="${barW}" height="10" rx="5" fill="${colB}"/>
          <rect x="${barX}" y="14" width="${splitX - barX}" height="10" rx="5" fill="${colA}"/>
          <line x1="${splitX}" y1="10" x2="${splitX}" y2="28" stroke="#f7e3a1" stroke-width="2"/>
          <text x="${barX + barW / 2}" y="35" text-anchor="middle" font-size="9.5" font-weight="800" letter-spacing="0.7" fill="#f3d47c">${esc(phaseTag)}</text>

          <!-- Side B emblem & label -->
          <circle cx="788" cy="20" r="12" fill="${colB}" stroke="#fff" stroke-width="1.4"/>
          <text x="788" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${blind ? "Б" : esc(cfg.iconB || "🛡")}</text>
          <text x="770" y="17" text-anchor="end" font-size="11" font-weight="800" fill="#f7f2e4">${esc(labelB)}</text>
          <text x="770" y="31" text-anchor="end" font-size="10.5" font-weight="700" fill="#d9cca8">${esc(numB)}</text>
        </g>

        <!-- Bottom Tactical Symbol Legend -->
        <g transform="translate(16, 408)">
          <rect x="0" y="0" width="808" height="23" rx="6" fill="${t.legendBg}" stroke="${t.hudStroke}" stroke-width="1"/>
          ${legendSvg}
        </g>
      </svg>
    `;
  }

  /* NATO Infantry counter [X] */
  function infBox(x, y, w, h, color, opts) {
    const o = opts || {};
    const rot = o.rot ? ` transform="rotate(${o.rot} ${x + w / 2} ${y + h / 2})"` : "";
    const stroke = o.elite ? "#f5d36c" : "#ffffff";
    const sw = o.elite ? 1.8 : 1.1;
    const xLine = o.solid ? "" : `
      <line x1="${x + 1}" y1="${y + 1}" x2="${x + w - 1}" y2="${y + h - 1}" stroke="rgba(255,255,255,0.62)" stroke-width="1"/>
      <line x1="${x + w - 1}" y1="${y + 1}" x2="${x + 1}" y2="${y + h - 1}" stroke="rgba(255,255,255,0.62)" stroke-width="1"/>
    `;
    const star = o.elite ? `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="2.2" fill="#f5d36c"/>` : "";
    const lbl = o.label ? `<text x="${x + w / 2}" y="${y + h / 2 + 3.5}" text-anchor="middle" font-size="${o.fs || 10}" font-weight="800" fill="#fff">${esc(o.label)}</text>` : "";
    return `<g${rot}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${color}" stroke="${stroke}" stroke-width="${sw}" opacity="${o.opacity || 1}"/>${xLine}${star}${lbl}</g>`;
  }

  /* Row of NATO Infantry counters along an angle */
  function infRow(cx, cy, count, w, h, gap, color, rot, opts) {
    const totalW = count * w + (count - 1) * gap;
    let items = "";
    for (let i = 0; i < count; i++) {
      const ix = -totalW / 2 + i * (w + gap);
      items += infBox(ix, -h / 2, w, h, color, opts);
    }
    return `<g transform="translate(${cx},${cy}) rotate(${rot || 0})">${items}</g>`;
  }

  /* Diagonal half-filled Cavalry counter (SPQR / Kings & Generals style) */
  function cavBox(x, y, w, h, color, rot) {
    const r = rot ? ` transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"` : "";
    return `<g${r}>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#f8f5ec" stroke="#1e242c" stroke-width="1"/>
      <polygon points="${x},${y + h} ${x + w},${y} ${x + w},${y + h}" fill="${color}"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="none" stroke="#ffffff" stroke-width="1"/>
    </g>`;
  }

  /* Row of Cavalry counters */
  function cavRow(cx, cy, count, w, h, gap, color, rot) {
    const totalW = count * w + (count - 1) * gap;
    let items = "";
    for (let i = 0; i < count; i++) {
      const ix = -totalW / 2 + i * (w + gap);
      items += cavBox(ix, -h / 2, w, h, color, 0);
    }
    return `<g transform="translate(${cx},${cy}) rotate(${rot || 0})">${items}</g>`;
  }

  /* Dense Phalanx vertical bars (Leuctra Screenshot 5 style!) */
  function phalanxBars(x, y, w, h, bars, color, goldTip) {
    const step = w / bars;
    const bw = Math.max(1.8, step * 0.62);
    let out = "";
    for (let i = 0; i < bars; i++) {
      const bx = x + i * step;
      out += `<rect x="${bx.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${h}" fill="${color}" rx="0.6"/>`;
      if (goldTip) {
        out += `<rect x="${bx.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="5.5" fill="#f2cf66" rx="0.5"/>`;
      }
    }
    return `<g>${out}</g>`;
  }

  /* Roman 3-line Cohort dashes (Pharsalus Screenshots 1 & 2 style!) */
  function cohortArray(x, y, groups, colsPerGroup, lines, dashW, dashH, color, rot) {
    let out = "";
    const gxStep = colsPerGroup * (dashW + 4) + 12;
    const gyStep = dashH + 6;
    for (let l = 0; l < lines; l++) {
      for (let g = 0; g < groups; g++) {
        for (let c = 0; c < colsPerGroup; c++) {
          const dx = g * gxStep + c * (dashW + 4);
          const dy = l * gyStep;
          out += `<rect x="${dx}" y="${dy}" width="${dashW}" height="${dashH}" rx="1" fill="${color}" stroke="rgba(255,255,255,0.45)" stroke-width="0.6"/>`;
        }
      }
    }
    return `<g transform="translate(${x},${y}) rotate(${rot || 0})">${out}</g>`;
  }

  /* Dotted skirmisher / archer screen */
  function skirmishDots(x1, y1, x2, y2, count, color, r) {
    let out = "";
    const rad = r || 3.4;
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0.5 : i / (count - 1);
      const cx = x1 + (x2 - x1) * f;
      const cy = y1 + (y2 - y1) * f;
      out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad}" fill="${color}" stroke="#fff" stroke-width="0.8"/>`;
    }
    return `<g>${out}</g>`;
  }

  /* Hollow Divisional Square (Каре — Kagul 1770) */
  function kareSquare(cx, cy, w, h, color, label) {
    const x = cx - w / 2, y = cy - h / 2;
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="rgba(30,86,160,0.28)" stroke="${color}" stroke-width="5"/>
      <rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" rx="4" fill="none" stroke="#fff" stroke-width="1" opacity="0.8"/>
      <circle cx="${x}" cy="${y}" r="3.2" fill="#f3c95b" stroke="#1b2430" stroke-width="0.8"/>
      <circle cx="${x + w}" cy="${y}" r="3.2" fill="#f3c95b" stroke="#1b2430" stroke-width="0.8"/>
      <circle cx="${x}" cy="${y + h}" r="3.2" fill="#f3c95b" stroke="#1b2430" stroke-width="0.8"/>
      <circle cx="${x + w}" cy="${y + h}" r="3.2" fill="#f3c95b" stroke="#1b2430" stroke-width="0.8"/>
      <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#ffffff">${esc(label)}</text>
    </g>`;
  }

  /* Scythed Chariot icon (Gaugamela Screenshot 4 style!) */
  function chariotIcon(cx, cy) {
    return `<g transform="translate(${cx},${cy})">
      <rect x="-8" y="-7" width="16" height="14" rx="2" fill="#232524" stroke="#e8d288" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="4.5" fill="none" stroke="#f5e6b3" stroke-width="1.2"/>
      <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#f5e6b3" stroke-width="0.9"/>
      <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="#f5e6b3" stroke-width="0.9"/>
    </g>`;
  }

  /* Camp tents cluster (Gaugamela Screenshot 4 style!) */
  function campTents(x, y, count, color) {
    let out = "";
    for (let i = 0; i < count; i++) {
      const tx = x + (i % 3) * 16 + (Math.floor(i / 3) % 2) * 7;
      const ty = y + Math.floor(i / 3) * 14;
      out += `<polygon points="${tx},${ty - 6} ${tx - 6},${ty + 5} ${tx + 6},${ty + 5}" fill="${color || "#e8dfca"}" stroke="#332c20" stroke-width="1"/>`;
    }
    return `<g>${out}</g>`;
  }

  /* Commander callout pill (Kings & Generals / SPQR style) */
  function commander(x, y, name, role, color, opts) {
    if (opts && opts.blind) return "";
    const w = Math.max(106, Math.max(name.length * 6.8, (role || "").length * 5.6) + 28);
    const h = role ? 30 : 21;
    return `<g transform="translate(${x - w / 2},${y - h / 2})">
      <rect x="0" y="0" width="${w}" height="${h}" rx="15" fill="rgba(18, 22, 28, 0.88)" stroke="${color}" stroke-width="1.8"/>
      <circle cx="13" cy="${h / 2}" r="7.5" fill="${color}"/>
      <text x="13" y="${h / 2 + 3.5}" text-anchor="middle" font-size="9.5" fill="#fff">★</text>
      <text x="26" y="${role ? 12.5 : 14}" font-size="10.5" font-weight="800" fill="#ffffff">${esc(name)}</text>
      ${role ? `<text x="26" y="24" font-size="8.8" font-weight="600" fill="#d9cfa8">${esc(role)}</text>` : ""}
    </g>`;
  }

  /* Glowing spotlight ring (like Alexander's white circle in Gaugamela Screenshot 4) */
  function spotlight(cx, cy, r, label, color) {
    const col = color || "#ffffff";
    return `<g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="6,4" opacity="0.92"/>
      ${label ? `<rect x="${cx - 64}" y="${cy + r + 5}" width="128" height="18" rx="9" fill="rgba(16,20,26,0.86)" stroke="${col}" stroke-width="1"/>
      <text x="${cx}" y="${cy + r + 17.5}" text-anchor="middle" font-size="9.8" font-weight="800" fill="${col}">${esc(label)}</text>` : ""}
    </g>`;
  }

  /* Clean text pill on map */
  function mapLabel(x, y, text, opts) {
    const o = opts || {};
    const fs = o.fs || 10.5;
    const padX = o.padX || 10;
    const w = text.length * (fs * 0.61) + padX * 2;
    const bg = o.bg || "rgba(18, 22, 26, 0.78)";
    const fg = o.fg || "#f7f3e4";
    const border = o.border || "rgba(255,255,255,0.22)";
    return `<g transform="translate(${x - w / 2},${y - 10})">
      <rect x="0" y="0" width="${w.toFixed(0)}" height="20" rx="6" fill="${bg}" stroke="${border}" stroke-width="1"/>
      <text x="${(w / 2).toFixed(0)}" y="13.8" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${fg}">${esc(text)}</text>
    </g>`;
  }

  /* Earthwork diamond redoubt (Poltava, Borodino) */
  function redoubt(cx, cy, size, fill) {
    const s = size || 13;
    return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" transform="rotate(45 ${cx} ${cy})" fill="${fill || "#d99b26"}" stroke="#fff" stroke-width="1.3"/>`;
  }

  /* Aircraft / jet silhouette (for 1st MARU) */
  function jet(cx, cy, color, rot, scale) {
    const sc = scale || 1;
    return `<g transform="translate(${cx},${cy}) rotate(${rot || 0}) scale(${sc})">
      <path d="M 12 0 L -4 -3 L -10 -11 L -12 -11 L -8 -2 L -14 -4 L -15 0 L -14 4 L -8 2 L -12 11 L -10 11 L -4 3 Z" fill="${color}" stroke="#fff" stroke-width="0.7"/>
    </g>`;
  }

  /* Stealth F-117 / B-2 delta wedge */
  function stealthJet(cx, cy, color, rot) {
    return `<g transform="translate(${cx},${cy}) rotate(${rot || 0})">
      <polygon points="13,0 -9,-11 -5,0 -9,11" fill="${color}" stroke="#7ef0ff" stroke-width="1.1"/>
    </g>`;
  }

  /* Maneuver Arrow */
  function arrow(d, marker, color, width, dashed) {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width || 4}" stroke-linecap="round" ${dashed ? 'stroke-dasharray="7,5"' : ""} marker-end="url(#${marker})"/>`;
  }

  window.TACTICAL_SVG = {
    mapFrame,
    infBox,
    infRow,
    cavBox,
    cavRow,
    phalanxBars,
    cohortArray,
    skirmishDots,
    kareSquare,
    chariotIcon,
    campTents,
    commander,
    spotlight,
    mapLabel,
    redoubt,
    jet,
    stealthJet,
    arrow,
    esc
  };
})();

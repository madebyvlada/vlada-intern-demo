(() => {
  "use strict";

  const data = window.DEMO_DATA_V4;
  if (!data) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const app = $("#app");
  const stage = $("#stage");
  const heroImg = $("#hero-img");
  const palmZone = $("#palm-zone");
  const hoverTip = $("#hover-tip");
  const hintPill = $("#hint-pill");
  const progressPill = $("#progress-pill");
  const sheet = $("#sheet");
  const resetBtn = $("#reset-btn");
  const fullBtn = $("#full-btn");

  const state = {
    seen: new Set(),
    openId: null,
    dragging: null,
    lastFocus: null,
  };

  $("#brand-name").textContent = data.meta.brand;
  $("#brand-sub").textContent = data.meta.subtitle;
  heroImg.src = data.meta.avatar;
  palmZone.style.left = `${data.meta.palmAnchor.x * 100}%`;
  palmZone.style.top = `${data.meta.palmAnchor.y * 100}%`;

  const nodeMap = new Map();

  data.items.forEach((item) => {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "object-node is-floating";
    node.dataset.id = item.id;
    node.style.setProperty("--x", `${item.slot.x}%`);
    node.style.setProperty("--y", `${item.slot.y}%`);
    node.style.setProperty("--size", `${item.slot.size}px`);
    node.style.setProperty("--rot", `${item.slot.rot}deg`);
    node.style.setProperty("--float-y", `${item.slot.floatY}px`);
    node.style.setProperty("--sway", `${item.slot.sway}deg`);
    node.style.setProperty("--dur", `${item.slot.duration}s`);
    node.style.setProperty("--delay", `${item.slot.delay}s`);
    node.setAttribute("aria-label", `${item.order}. ${item.shortLabel}. ${item.hover || item.question}`);

    node.innerHTML = `
      <span class="object-visual">
        <img class="object-img" src="${item.image}" alt="${esc(item.imageAlt)}" draggable="false" decoding="sync" />
      </span>
      <span class="object-label">
        <span class="object-idx">${item.order}</span>
        <span>${esc(item.shortLabel)}</span>
      </span>
    `;

    stage.appendChild(node);
    nodeMap.set(item.id, { node, item });

    // Hover & focus question bubble
    node.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse" && !state.dragging && !state.openId) {
        showTip(node, item);
      }
    });
    node.addEventListener("pointerleave", () => {
      if (!node.matches(":focus-visible")) hideTip();
    });
    node.addEventListener("focus", () => {
      if (node.matches(":focus-visible") && !state.dragging && !state.openId) {
        showTip(node, item);
      }
    });
    node.addEventListener("blur", hideTip);

    // Drag & drop targeting Vlada's real open palm
    node.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || state.dragging || state.openId) return;
      hideTip();
      node.setPointerCapture(e.pointerId);
      state.dragging = {
        id: item.id,
        node,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
      };
      node.classList.remove("is-floating", "is-returning");
      node.classList.add("is-dragging");
      app.classList.add("is-dragging");
      setHint("Отпусти предмет в ладонь Влады", true);
    });

    node.addEventListener("pointermove", (e) => {
      const d = state.dragging;
      if (!d || d.node !== node || d.pointerId !== e.pointerId) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) < 6) return;
      d.moved = true;

      const palm = getPalmCenter();
      const hot = Math.hypot(e.clientX - palm.x, e.clientY - palm.y) < 120;
      let tx = dx;
      let ty = dy;
      if (hot) {
        tx = dx + (palm.x - e.clientX) * 0.44;
        ty = dy + (palm.y - e.clientY) * 0.44;
      }
      node.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`;
      app.classList.toggle("is-palm-hot", hot);
      setHint(hot ? "Отпусти — открою историю" : "Перенеси в подсвеченную ладонь", true);
    });

    const endDrag = (e) => {
      const d = state.dragging;
      if (!d || d.node !== node || d.pointerId !== e.pointerId) return;
      const palm = getPalmCenter();
      const hot = e.type === "pointerup" && Math.hypot(e.clientX - palm.x, e.clientY - palm.y) < 120;
      const isClick = e.type === "pointerup" && !d.moved;

      state.dragging = null;
      node.classList.remove("is-dragging");
      app.classList.remove("is-dragging", "is-palm-hot");

      if (hot || isClick) {
        node.style.transform = "";
        openItem(item.id, node);
      } else {
        node.classList.add("is-returning");
        node.style.transform = "";
        setHint("Предмет плавно вернулся обратно", false);
        window.setTimeout(() => {
          node.classList.remove("is-returning");
          if (!state.openId && !state.dragging) {
            node.classList.add("is-floating");
            updateUI();
          }
        }, 560);
      }
    };

    node.addEventListener("pointerup", endDrag);
    node.addEventListener("pointercancel", endDrag);
    node.addEventListener("lostpointercapture", endDrag);

    node.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !state.openId) {
        e.preventDefault();
        openItem(item.id, node);
      }
    });
  });

  // Gentle cursor parallax depth ONLY for floating objects (Vlada stays grounded!)
  window.addEventListener("pointermove", (e) => {
    if (state.dragging || state.openId || e.pointerType !== "mouse") return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    nodeMap.forEach(({ node, item }) => {
      const px = (nx * 10 * item.slot.depth).toFixed(1);
      const py = (ny * 8 * item.slot.depth).toFixed(1);
      node.style.setProperty("--px", `${px}px`);
      node.style.setProperty("--py", `${py}px`);
    });
  });

  updateUI();

  function getPalmCenter() {
    const r = palmZone.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function showTip(node, item) {
    $("#hover-tip-meta").textContent = item.category
      ? `${item.order} · ${item.category}`
      : item.order;
    $("#hover-tip-text").textContent = item.hover || item.question;
    hoverTip.classList.add("is-visible");
    hoverTip.setAttribute("aria-hidden", "false");

    const r = node.getBoundingClientRect();
    const w = hoverTip.offsetWidth || 300;
    const h = hoverTip.offsetHeight || 100;
    const isTopLeft = item.slot.x < 35 && item.slot.y < 40;
    const isTopRight = item.slot.x > 65 && item.slot.y < 40;
    let left, top;
    if (isTopLeft) {
      left = Math.min(window.innerWidth - w - 24, r.right + 16);
      top = Math.max(76, r.top + 10);
    } else if (isTopRight) {
      left = Math.max(24, r.left - w - 16);
      top = Math.max(76, r.top + 10);
    } else {
      left = Math.max(18, Math.min(window.innerWidth - w - 18, r.left + r.width / 2 - w / 2));
      top = r.bottom + h + 18 > window.innerHeight ? Math.max(76, r.top - h - 12) : r.bottom + 12;
    }
    hoverTip.style.left = `${left}px`;
    hoverTip.style.top = `${top}px`;
  }

  function hideTip() {
    hoverTip.classList.remove("is-visible");
    hoverTip.setAttribute("aria-hidden", "true");
  }

  function setHint(text, active) {
    hintPill.textContent = text;
    hintPill.classList.toggle("is-active", Boolean(active));
  }

  function updateUI() {
    progressPill.textContent = `${state.seen.size} / ${data.items.length}`;
    nodeMap.forEach(({ node }, id) => {
      node.classList.toggle("is-seen", state.seen.has(id));
    });
    if (!state.dragging && !state.openId) {
      setHint(
        state.seen.size === data.items.length
          ? "Все 8 объектов просмотрены — можно открыть любой снова"
          : "Перетащи любой предмет в ладонь Влады или просто нажми",
        false
      );
    }
  }

  function moveToPalm(node) {
    const sr = stage.getBoundingClientRect();
    const palm = getPalmCenter();
    node.style.left = `${((palm.x - sr.left) / sr.width) * 100}%`;
    node.style.top = `${((palm.y - sr.top) / sr.height) * 100}%`;
    node.style.setProperty("--px", "0px");
    node.style.setProperty("--py", "0px");
    node.style.transform = "translate(-50%, -50%)";
  }

  function openItem(id, trigger) {
    if (state.openId) return;
    const entry = nodeMap.get(id);
    if (!entry) return;
    const { node, item } = entry;

    hideTip();
    state.lastFocus = trigger || node;
    state.openId = id;
    state.seen.add(id);

    node.classList.remove("is-floating", "is-returning");
    node.classList.add("is-held");
    moveToPalm(node);

    const nextIdx = (data.items.findIndex((x) => x.id === id) + 1) % data.items.length;
    const nextItem = data.items[nextIdx];

    const hasGallery = Array.isArray(item.gallery) && item.gallery.length > 0;
    const hasSplit = Boolean(item.researchSplit);
    const hasShots = Boolean(item.shotsDemo);
    const hasStickers = Array.isArray(item.stickers) && item.stickers.length > 0;
    const hasPF = Boolean(item.planFactDemo);
    const hasSchedule = Boolean(item.scheduleDemo);
    const hasQR = Boolean(item.qrDemo);
    const hasRepeatSplit = Boolean(item.researchRepeat);
    const isTall = hasGallery || hasSplit || hasStickers || hasRepeatSplit;
    const isHug = hasPF || hasSchedule || hasQR || hasShots;
    const isWide = isTall || isHug;
    const metaLabel = item.category
      ? `${item.order} / 0${data.items.length} · ${esc(item.category)}`
      : `${item.order} / 0${data.items.length}`;

    const renderRing = (m) => {
      const r = 40;
      const c = 2 * Math.PI * r;
      const offset = c * (1 - m.pct / 100);
      return `
        <div class="res-metric${m.accent ? " is-accent" : ""}">
          <svg class="res-ring" viewBox="0 0 104 104" aria-label="${m.pct}%">
            <circle class="res-ring-track" cx="52" cy="52" r="${r}" />
            <circle class="res-ring-fill" cx="52" cy="52" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
            <text class="res-ring-num" x="52" y="60" text-anchor="middle">${m.pct}%</text>
          </svg>
          <div>
            <div class="res-metric-label">${esc(m.label)}</div>
            <div class="res-metric-sub">${esc(m.sub)}</div>
          </div>
        </div>
      `;
    };

    const bodyHtml = hasGallery
      ? `
      <div class="sheet-gallery" data-accordion="true">
        ${item.gallery
          .map(
            (g, idx) => `
          <figure class="sheet-photo${idx === 0 ? " is-active" : ""}" tabindex="0" role="button" aria-label="${esc(g.alt)}">
            <img src="${g.src}" alt="${esc(g.alt)}" decoding="async" />
          </figure>
        `
          )
          .join("")}
      </div>`
      : hasSplit
        ? `
      <div class="res-split">
        <div class="res-art">
          <img src="${item.researchSplit.illustration}" alt="${esc(item.researchSplit.illustrationAlt)}" decoding="async" />
        </div>
        <div class="res-side">
          <div class="res-metrics-group">
            ${item.researchSplit.metrics.map(renderRing).join("")}
          </div>
          <div class="res-conclusion-group">
            <div class="res-exc-line">
              <span class="res-exc-count">${esc(item.researchSplit.exception.count)}</span>
              <span class="res-exc-text">${esc(item.researchSplit.exception.text)}</span>
            </div>
            <p class="res-takeaway">${esc(item.researchSplit.takeaway)}</p>
          </div>
        </div>
      </div>`
      : hasShots
        ? `
      <div class="shots-stage">
        <div class="shots-tablet">
          <div class="shots-toast-slot">
            <div id="shots-toast" class="shots-toast is-idle">
              <span id="shots-toast-text">Нажми на Эспрессо или Декаф ниже</span>
              <button id="shots-undo-btn" class="shots-undo-btn" type="button" hidden>Отменить</button>
              <div id="shots-toast-bar" class="shots-toast-bar" hidden></div>
            </div>
          </div>
          <div class="shots-search">Что вы хотите списать?</div>
          <div class="shots-chips">
            <span class="shots-chip is-active">Все</span>
            <span class="shots-chip">Пицца</span>
            <span class="shots-chip">Напитки</span>
            <span class="shots-chip">Закуски</span>
            <span class="shots-chip">Соусы</span>
            <span class="shots-chip">Товары</span>
            <span class="shots-chip">Десерты</span>
          </div>
          <div class="shots-section-label">Быстрое списание</div>
          <div class="shots-buttons">
            ${item.shotsDemo.items
              .map(
                (s) => `
              <button class="shots-card-btn" type="button" data-shot-id="${s.id}">
                <span class="shots-card-name">${esc(s.name)}</span>
                <span class="shots-card-sub">${esc(s.sub)}</span>
              </button>
            `
              )
              .join("")}
          </div>
        </div>
        <p class="shots-note">${esc(item.shotsDemo.note)}</p>
      </div>`
      : hasPF
        ? `
      <div class="demo-stage pf-stage">
        <div class="demo-switch is-after" id="pf-switch" role="group" aria-label="Сравнение">
          <span class="demo-switch-thumb" aria-hidden="true"></span>
          <button class="demo-seg" type="button" data-pf="before">Было</button>
          <button class="demo-seg is-active" type="button" data-pf="after">Стало</button>
        </div>
        <div class="pf-box">
          <div class="pf-date">${esc(item.planFactDemo.date)}</div>
          <div id="pf-label" class="pf-label">Фактическое время</div>
          <div class="pf-actual">${esc(item.planFactDemo.actual)}</div>
          <div class="pf-tags">
            <div id="pf-plan-wrap" class="pf-plan-wrap">
              <div class="pf-plan-inner">
                <span class="pf-tag pf-tag-plan">${esc(item.planFactDemo.planTag)}</span>
              </div>
            </div>
            <span id="pf-wish-tag" class="pf-tag pf-tag-wish">${esc(item.planFactDemo.wishTag)}</span>
          </div>
        </div>
        <p id="pf-note" class="demo-caption">${esc(item.planFactDemo.afterNote)}</p>
      </div>`
      : hasSchedule
        ? `
      <div class="demo-stage sch-stage">
        <div class="sch-box">
          <div id="sch-hours" class="sch-hours"></div>
          <div id="sch-lane" class="sch-lane">
            <div id="sch-extra-left" class="sch-extra sch-extra-left"></div>
            <div id="sch-extra-right" class="sch-extra sch-extra-right"></div>
            <div id="sch-shift" class="sch-shift">
              <button id="sch-handle-left" class="sch-handle sch-handle-left" type="button" aria-label="Потянуть начало смены"></button>
              <span id="sch-start">09:00</span>
              <span id="sch-end">15:00</span>
              <button id="sch-handle-right" class="sch-handle sch-handle-right" type="button" aria-label="Потянуть конец смены"></button>
            </div>
            <div id="sch-tip" class="sch-tip"></div>
          </div>
        </div>
        <div class="sch-meta-row">
          <p class="demo-caption">${esc(item.scheduleDemo.note)}</p>
          <button id="sch-reset" class="sch-reset-btn" type="button">Сбросить</button>
        </div>
      </div>`
      : hasQR
        ? `
      <div class="demo-stage qr-stage">
        <div class="demo-switch" role="group" aria-label="Состояние сканера">
          <button class="demo-seg is-active" type="button" data-qr="ok">${esc(item.qrDemo.states.ok.label)}</button>
          <button class="demo-seg" type="button" data-qr="miss">${esc(item.qrDemo.states.miss.label)}</button>
          <button class="demo-seg" type="button" data-qr="dup">${esc(item.qrDemo.states.dup.label)}</button>
        </div>
        <div id="qr-phone" class="qr-phone is-ok">
          <div class="qr-viewfinder">
            <div class="qr-label-card" aria-hidden="true">
              <div class="qr-label-lines">
                <span></span>
                <span></span>
              </div>
              <div class="qr-code-mock"></div>
            </div>
            <div class="qr-reticle" aria-hidden="true">
              <span class="qr-c tl"></span>
              <span class="qr-c tr"></span>
              <span class="qr-c bl"></span>
              <span class="qr-c br"></span>
            </div>
            <div id="qr-pill" class="qr-pill">
              <span id="qr-pill-icon" class="qr-pill-icon" aria-hidden="true"></span>
              <span id="qr-pill-text">${esc(item.qrDemo.states.ok.pill)}</span>
            </div>
          </div>
          <div class="qr-sheet">
            <div class="qr-orders">
              <span class="qr-order-chip">245–7</span>
              <span class="qr-order-chip is-active">${esc(item.qrDemo.orderId)}</span>
              <span class="qr-order-chip">248–1</span>
            </div>
            <div class="qr-sheet-title">Упаковать в коробочку</div>
            <div class="qr-list">
              <div id="qr-row-0" class="qr-row is-checked">
                <span class="qr-check" aria-hidden="true"></span>
                <span>${esc(item.qrDemo.items[0])}</span>
              </div>
              <div id="qr-row-1" class="qr-row">
                <span class="qr-check" aria-hidden="true"></span>
                <span>${esc(item.qrDemo.items[1])}</span>
              </div>
            </div>
          </div>
        </div>
        <p id="qr-note" class="demo-caption">${esc(item.qrDemo.states.ok.note)}</p>
      </div>`
      : hasRepeatSplit
        ? `
      <div class="res-split">
        <div class="res-art">
          <img src="${item.researchRepeat.illustration}" alt="${esc(item.researchRepeat.illustrationAlt)}" decoding="async" />
        </div>
        <div class="res-side">
          <div class="rep-meter-block">
            <div class="rep-meter-num">${item.researchRepeat.count}<span> / ${item.researchRepeat.count}</span></div>
            <div class="rep-dots" aria-label="${item.researchRepeat.count} из ${item.researchRepeat.count}">
              ${Array.from({ length: item.researchRepeat.count }, () => `<span class="rep-dot"></span>`).join("")}
            </div>
            <div class="res-metric-label">${esc(item.researchRepeat.headline)}</div>
            <div class="res-metric-sub">${esc(item.researchRepeat.sub)}</div>
          </div>
          <div class="res-conclusion-group">
            <button id="rep-pill-btn" class="rep-pill-action" type="button">
              <span class="rep-pill-dot" aria-hidden="true"></span>
              <span>${esc(item.researchRepeat.tag)}</span>
            </button>
            <p class="res-takeaway">${esc(item.researchRepeat.takeaway)}</p>
          </div>
        </div>
      </div>`
      : hasStickers
        ? `
      <div class="sticker-board" data-accordion="true">
        ${item.stickers
          .map(
            (st, idx) => `
          <div class="sticker-tile${idx === 0 ? " is-active" : ""}" tabindex="0" role="button" aria-label="${esc(st.alt)}">
            <img src="${st.src}" alt="${esc(st.alt)}" decoding="async" />
          </div>
        `
          )
          .join("")}
      </div>`
        : `
      <div class="sheet-grid">
        <div class="sheet-block">
          <div class="sheet-label">Ход</div>
          <p class="sheet-text">${esc(item.move)}</p>
        </div>
        <div class="sheet-block">
          <div class="sheet-label">Итог</div>
          <p class="sheet-text">${esc(item.result)}</p>
        </div>
      </div>`;

    const questionHtml = item.question
      ? `<p class="sheet-question">${esc(item.question)}</p>`
      : "";

    const statusHtml = item.status
      ? `<div class="sheet-status">${esc(item.status)}</div>`
      : "";

    sheet.classList.toggle("is-wide", isWide);
    sheet.classList.toggle("is-hug", isHug);
    app.classList.toggle("has-wide-case", isWide);

    sheet.innerHTML = `
      <div class="sheet-head">
        <span class="sheet-meta">${metaLabel}</span>
      </div>
      <h2 class="sheet-title">${esc(item.title)}</h2>
      ${questionHtml}
      ${bodyHtml}
      ${statusHtml}
      <div class="sheet-actions">
        <button id="sheet-back" class="primary-pill-btn" type="button">Вернуть предмет</button>
        <button id="sheet-next" class="round-btn" type="button">Далее: ${esc(nextItem.shortLabel)}</button>
      </div>
    `;

    app.classList.add("has-open-case");
    sheet.setAttribute("aria-hidden", "false");
    updateUI();

    window.setTimeout(() => {
      if (state.openId === id) moveToPalm(node);
      const backBtn = $("#sheet-back");
      if (backBtn) backBtn.focus();
    }, 380);

    $("#sheet-back").addEventListener("click", closeItem);
    $("#sheet-next").addEventListener("click", () => {
      const nextId = nextItem.id;
      closeItem();
      window.setTimeout(() => openItem(nextId, nodeMap.get(nextId)?.node), 280);
    });

    if (hasShots) initShotsDemo(item.shotsDemo);
    if (hasPF) initPFDemo(item.planFactDemo);
    if (hasSchedule) initScheduleDemo();
    if (hasQR) initQRDemo(item.qrDemo);
    if (hasRepeatSplit) {
      const repBtn = $("#rep-pill-btn");
      if (repBtn) {
        repBtn.addEventListener("click", () => {
          const on = repBtn.classList.toggle("is-checked");
          repBtn.querySelector("span:last-child").textContent = on
            ? "Вынесли в отдельную задачу"
            : item.researchRepeat.tag;
        });
      }
    }
    sheet.querySelectorAll("[data-accordion]").forEach((group) => {
      const panels = Array.from(group.children);
      const activate = (el) => {
        panels.forEach((p) => p.classList.toggle("is-active", p === el));
      };
      panels.forEach((panel) => {
        panel.addEventListener("pointerenter", () => activate(panel));
        panel.addEventListener("click", () => activate(panel));
        panel.addEventListener("focus", () => activate(panel));
      });
    });
  }

  function initShotsDemo(cfg) {
    const toast = $("#shots-toast");
    const toastText = $("#shots-toast-text");
    const undoBtn = $("#shots-undo-btn");
    const bar = $("#shots-toast-bar");
    let current = null;
    let timer = null;

    const clearTimer = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const pluralShot = (n) => {
      if (n % 10 === 1 && n % 100 !== 11) return "шот";
      if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return "шота";
      return "шотов";
    };

    const startCountdown = (ms) => {
      bar.hidden = false;
      bar.style.transition = "none";
      bar.style.transform = "scaleX(1)";
      void bar.offsetWidth;
      bar.style.transition = `transform ${ms}ms linear`;
      bar.style.transform = "scaleX(0)";
    };

    const resetIdle = () => {
      clearTimer();
      current = null;
      toast.className = "shots-toast is-idle";
      toastText.textContent = "Нажми на Эспрессо или Декаф ниже";
      undoBtn.hidden = true;
      bar.hidden = true;
    };

    sheet.querySelectorAll(".shots-card-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = cfg.items.find((x) => x.id === btn.dataset.shotId);
        if (!s) return;
        clearTimer();
        if (current && current.id === s.id) {
          current.count += 1;
        } else {
          current = { id: s.id, name: s.name, count: 1, grams: s.grams };
        }
        toast.className = "shots-toast";
        const verb = current.count % 10 === 1 && current.count % 100 !== 11 ? "списан" : "списано";
        toastText.textContent = `${current.name}, ${current.count} ${pluralShot(current.count)} (${current.count * current.grams} г) ${verb}`;
        undoBtn.hidden = false;
        startCountdown(5000);
        timer = window.setTimeout(resetIdle, 5000);
      });
    });

    undoBtn.addEventListener("click", () => {
      if (!current) return;
      clearTimer();
      const undoneName = current.name.toLowerCase();
      current = null;
      toast.className = "shots-toast is-undo";
      toastText.textContent = `Списание ${undoneName} отменено`;
      undoBtn.hidden = true;
      startCountdown(2000);
      timer = window.setTimeout(resetIdle, 2000);
    });
  }

  function initPFDemo(cfg) {
    const sw = $("#pf-switch");
    const label = $("#pf-label");
    const planWrap = $("#pf-plan-wrap");
    const note = $("#pf-note");

    const swapText = (el, next) => {
      if (el.textContent === next) return;
      el.classList.add("is-fading");
      window.setTimeout(() => {
        el.textContent = next;
        el.classList.remove("is-fading");
      }, 150);
    };

    sheet.querySelectorAll("[data-pf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const after = btn.dataset.pf === "after";
        sheet.querySelectorAll("[data-pf]").forEach((b) => b.classList.toggle("is-active", b === btn));
        sw.classList.toggle("is-after", after);
        sw.classList.toggle("is-before", !after);
        planWrap.classList.toggle("is-off", !after);
        swapText(label, after ? "Фактическое время" : "График");
        swapText(note, after ? cfg.afterNote : cfg.beforeNote);
      });
    });
  }

  function initScheduleDemo() {
    const lane = $("#sch-lane");
    const hoursEl = $("#sch-hours");
    const extraLeft = $("#sch-extra-left");
    const extraRight = $("#sch-extra-right");
    const shiftEl = $("#sch-shift");
    const startEl = $("#sch-start");
    const endEl = $("#sch-end");
    const tipEl = $("#sch-tip");
    const hLeft = $("#sch-handle-left");
    const hRight = $("#sch-handle-right");
    const resetBtn = $("#sch-reset");

    const BASE_MIN = 8 * 60;  // 08:00
    const BASE_MAX = 22 * 60; // 22:00
    const HARD_MIN = 6 * 60;  // 06:00
    const HARD_MAX = 26 * 60; // 02:00 next day

    let startMin = 9 * 60; // 09:00
    let endMin = 15 * 60;  // 15:00
    let dragSide = null;

    const fmt = (m) => {
      const mod = ((m % 1440) + 1440) % 1440;
      const hh = String(Math.floor(mod / 60)).padStart(2, "0");
      const mm = String(mod % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    };

    const render = () => {
      const visMin = startMin < BASE_MIN ? Math.floor(startMin / 60) * 60 : BASE_MIN;
      const visMax = endMin > BASE_MAX ? Math.ceil(endMin / 60) * 60 : BASE_MAX;
      const span = visMax - visMin;

      const ticks = [];
      for (let t = visMin; t <= visMax; t += 120) {
        const isAdded = t < BASE_MIN || t > BASE_MAX;
        ticks.push(`<span class="${isAdded ? "is-added" : ""}">${fmt(t)}</span>`);
      }
      if ((visMax - visMin) % 120 !== 0) {
        const isAdded = visMax < BASE_MIN || visMax > BASE_MAX;
        ticks.push(`<span class="${isAdded ? "is-added" : ""}">${fmt(visMax)}</span>`);
      }
      hoursEl.innerHTML = ticks.join("");

      const leftPct = ((startMin - visMin) / span) * 100;
      const rightPct = ((endMin - visMin) / span) * 100;
      shiftEl.style.left = `${leftPct}%`;
      shiftEl.style.width = `${Math.max(8, rightPct - leftPct)}%`;
      startEl.textContent = fmt(startMin);
      endEl.textContent = fmt(endMin);

      const earlyOn = visMin < BASE_MIN;
      const nightOn = visMax > BASE_MAX;

      shiftEl.classList.toggle("is-early", earlyOn && !nightOn);
      shiftEl.classList.toggle("is-night", nightOn);

      if (earlyOn) {
        extraLeft.style.width = `${((BASE_MIN - visMin) / span) * 100}%`;
        extraLeft.classList.add("is-on");
      } else {
        extraLeft.classList.remove("is-on");
      }

      if (nightOn) {
        const rWidth = ((visMax - BASE_MAX) / span) * 100;
        extraRight.style.width = `${rWidth}%`;
        extraRight.classList.add("is-on");
      } else {
        extraRight.classList.remove("is-on");
      }

      if (earlyOn && dragSide !== "right") {
        tipEl.textContent = `Добавим часы с ${fmt(visMin)}`;
        tipEl.style.left = "0%";
        tipEl.style.right = "auto";
        tipEl.classList.add("is-on");
      } else if (nightOn) {
        tipEl.textContent = `Продолжим до ${fmt(visMax)}`;
        tipEl.style.left = "auto";
        tipEl.style.right = "0%";
        tipEl.classList.add("is-on");
      } else {
        tipEl.classList.remove("is-on");
      }
    };

    const startDrag = (side) => (e) => {
      e.preventDefault();
      e.stopPropagation();
      dragSide = side;
      e.currentTarget.setPointerCapture(e.pointerId);
      shiftEl.classList.add("is-dragging");
    };

    const onMove = (e) => {
      if (!dragSide) return;
      const rect = lane.getBoundingClientRect();
      const visMin = startMin < BASE_MIN ? Math.floor(startMin / 60) * 60 : BASE_MIN;
      const visMax = endMin > BASE_MAX ? Math.ceil(endMin / 60) * 60 : BASE_MAX;
      // Allow dragging slightly past edge to trigger smooth expansion
      const pad = (e.clientX - rect.left) / rect.width;
      const raw = visMin + pad * (visMax - visMin);
      const snapped = Math.round(raw / 15) * 15;

      if (dragSide === "left") {
        startMin = Math.max(HARD_MIN, Math.min(endMin - 90, snapped));
      } else {
        endMin = Math.min(HARD_MAX, Math.max(startMin + 90, snapped));
      }
      render();
    };

    const endDrag = () => {
      if (!dragSide) return;
      dragSide = null;
      shiftEl.classList.remove("is-dragging");
    };

    hLeft.addEventListener("pointerdown", startDrag("left"));
    hRight.addEventListener("pointerdown", startDrag("right"));
    hLeft.addEventListener("pointermove", onMove);
    hRight.addEventListener("pointermove", onMove);
    hLeft.addEventListener("pointerup", endDrag);
    hRight.addEventListener("pointerup", endDrag);
    hLeft.addEventListener("pointercancel", endDrag);
    hRight.addEventListener("pointercancel", endDrag);

    resetBtn.addEventListener("click", () => {
      startMin = 9 * 60;
      endMin = 15 * 60;
      render();
    });

    render();
  }

  function initQRDemo(cfg) {
    const phone = $("#qr-phone");
    const pillIcon = $("#qr-pill-icon");
    const pillText = $("#qr-pill-text");
    const row0 = $("#qr-row-0");
    const row1 = $("#qr-row-1");
    const note = $("#qr-note");

    const icons = {
      ok: '<svg viewBox="0 0 16 16" fill="none"><path d="M3.5 8.2L6.6 11.3L12.5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      miss: '<svg viewBox="0 0 16 16" fill="none"><path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
      dup: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 4.2V8.6M8 11.6H8.01" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    };

    const applyState = (key) => {
      const s = cfg.states[key];
      if (!s) return;
      phone.className = `qr-phone is-${key}`;
      pillIcon.innerHTML = icons[key];
      pillText.textContent = s.pill;
      note.textContent = s.note;

      row0.className = "qr-row";
      row1.className = "qr-row";
      if (key === "ok") {
        row0.classList.add("is-checked", "is-focus");
      } else if (key === "miss") {
        row0.classList.add("is-focus");
      } else if (key === "dup") {
        row0.classList.add("is-checked");
        row1.classList.add("is-checked", "is-focus");
      }
    };

    applyState("ok");
    sheet.querySelectorAll("[data-qr]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sheet.querySelectorAll("[data-qr]").forEach((b) => b.classList.toggle("is-active", b === btn));
        applyState(btn.dataset.qr);
      });
    });
  }

  function closeItem() {
    if (!state.openId) return;
    const entry = nodeMap.get(state.openId);
    state.openId = null;
    app.classList.remove("has-open-case", "has-wide-case");
    sheet.classList.remove("is-wide", "is-hug");
    sheet.setAttribute("aria-hidden", "true");

    if (entry) {
      const { node } = entry;
      node.classList.remove("is-held");
      node.classList.add("is-returning");
      node.style.left = "";
      node.style.top = "";
      node.style.transform = "";
      window.setTimeout(() => {
        node.classList.remove("is-returning");
        if (!state.openId) node.classList.add("is-floating");
      }, 560);
    }

    updateUI();
    if (state.lastFocus && typeof state.lastFocus.focus === "function") {
      state.lastFocus.focus();
    }
  }

  resetBtn.addEventListener("click", () => {
    state.seen.clear();
    if (state.openId) closeItem();
    updateUI();
  });

  fullBtn.addEventListener("click", () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.openId) {
      closeItem();
      return;
    }
    if (!state.dragging && !state.openId && /^[1-8]$/.test(e.key)) {
      const target = data.items[Number(e.key) - 1];
      if (target) openItem(target.id, nodeMap.get(target.id)?.node);
    }
  });

  window.addEventListener("resize", () => {
    if (state.openId) {
      const entry = nodeMap.get(state.openId);
      if (entry) moveToPalm(entry.node);
    }
  });

  function esc(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }
})();

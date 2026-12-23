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
    node.setAttribute("aria-label", `${item.order}. ${item.shortLabel}. ${item.question}`);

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
    $("#hover-tip-meta").textContent = `${item.order} · ${item.category}`;
    $("#hover-tip-text").textContent = item.question;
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

    sheet.innerHTML = `
      <div class="sheet-head">
        <span class="sheet-meta">${item.order} / 0${data.items.length} · ${esc(item.category)}</span>
        <button id="sheet-close" class="round-btn" type="button">Закрыть</button>
      </div>
      <h2 class="sheet-title">${esc(item.title)}</h2>
      <p class="sheet-question">${esc(item.question)}</p>
      <div class="sheet-grid">
        <div class="sheet-block">
          <div class="sheet-label">Ход</div>
          <p class="sheet-text">${esc(item.move)}</p>
        </div>
        <div class="sheet-block">
          <div class="sheet-label">Итог</div>
          <p class="sheet-text">${esc(item.result)}</p>
        </div>
      </div>
      <div class="sheet-status">${esc(item.status)}</div>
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

    $("#sheet-close").addEventListener("click", closeItem);
    $("#sheet-back").addEventListener("click", closeItem);
    $("#sheet-next").addEventListener("click", () => {
      const nextId = nextItem.id;
      closeItem();
      window.setTimeout(() => openItem(nextId, nodeMap.get(nextId)?.node), 280);
    });
  }

  function closeItem() {
    if (!state.openId) return;
    const entry = nodeMap.get(state.openId);
    state.openId = null;
    app.classList.remove("has-open-case");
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

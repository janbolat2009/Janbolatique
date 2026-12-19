/* v2: nav pill, 3D project wheel, journey path, Meet booking, scroll parallax. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const config = window.PORTFOLIO_CONFIG || {};

  /* ---------- Header: sliding pill ---------- */
  (() => {
    const nav = $(".nav-links"), pill = $(".nav-pill");
    if (!nav || !pill) return;
    const links = $$("a", nav);
    let hovered = null;
    const place = link => {
      if (!link || getComputedStyle(pill).display === "none") { pill.classList.remove("on"); links.forEach(l => l.classList.remove("pill-on")); return; }
      pill.style.width = link.offsetWidth + "px";
      pill.style.transform = `translateX(${link.offsetLeft}px)`;
      pill.classList.add("on");
      links.forEach(l => l.classList.toggle("pill-on", l === link));
    };
    const settle = () => place(hovered || $("a.active", nav));
    links.forEach(l => {
      l.addEventListener("pointerenter", () => { hovered = l; settle(); });
      l.addEventListener("focus", () => { hovered = l; settle(); });
    });
    nav.addEventListener("pointerleave", () => { hovered = null; settle(); });
    nav.addEventListener("focusout", () => { hovered = null; settle(); });
    let lastActive = null;
    new MutationObserver(() => { const a = $("a.active", nav); if (a !== lastActive) { lastActive = a; settle(); } }).observe(nav, { attributes: true, attributeFilter: ["class"], subtree: true });
    addEventListener("resize", settle);
    document.fonts?.ready.then(settle);
    settle();
  })();

  /* ---------- Projects: 3D wheel driven by scroll ---------- */
  (() => {
    const track = $(".orbit-track"), wheel = $("#orbit-wheel");
    if (!track || !wheel) return;
    const nodes = $$(".orbit-node", wheel), panels = $$(".orbit-panel");
    const ringO = $(".orbit-ring-outer", wheel), ringI = $(".orbit-ring-inner", wheel);
    const count = $(".orbit-count"), bar = $(".orbit-bar i");
    const n = nodes.length;
    nodes.forEach((node, i) => { const p = config.projects?.[node.dataset.projectNode]; if (p) $(".orbit-name", node).textContent = p.title; });

    let W = 0, H = 0, R = 0, cx = 0, cy = 0, step = 24, top = 0, span = 1;
    const measure = () => {
      W = wheel.clientWidth; H = wheel.clientHeight;
      const small = innerWidth <= 780;
      R = small ? Math.min(H * 0.62, W * 0.55) : Math.min(H * 0.46, W * 0.66);
      cx = -R * (small ? 0.35 : 0.2); cy = H / 2;
      step = Math.max(small ? 30 : 21, (small ? 58 : 92) / R * 180 / Math.PI);
      const d = R * 2;
      ringO.style.cssText = `width:${d}px;height:${d}px;left:${cx - R}px;top:${cy - R}px`;
      const di = d * 0.66;
      ringI.style.cssText = `width:${di}px;height:${di}px;left:${cx - di / 2}px;top:${cy - di / 2}px`;
      top = track.getBoundingClientRect().top + scrollY;
      span = Math.max(1, track.offsetHeight - innerHeight);
    };
    const target = () => clamp((scrollY - top) / span, 0, 1) * (n - 1);
    let cur = target(), shown = -1;
    const render = p => {
      nodes.forEach((node, i) => {
        const d = i - p, a = d * step, rad = a * Math.PI / 180;
        const x = cx + R * Math.cos(rad), y = cy + R * Math.sin(rad);
        const ad = Math.abs(d), o = clamp(1.25 - ad * 0.55, 0, 1), s = 1 - Math.min(ad, 2.4) * 0.1;
        node.style.opacity = o.toFixed(3);
        node.style.pointerEvents = o > 0.35 ? "auto" : "none";
        node.style.zIndex = String(10 - Math.round(ad * 2));
        node.style.transform = `translate3d(${x.toFixed(1)}px,${(y - node.offsetHeight / 2).toFixed(1)}px,${(-ad * 90).toFixed(0)}px) rotateY(${(-a * 0.55).toFixed(2)}deg) scale(${s.toFixed(3)})`;
      });
      ringO.style.transform = `rotate(${(p * -step * 0.5).toFixed(2)}deg)`;
      const act = Math.round(p);
      if (act !== shown) {
        shown = act;
        nodes.forEach((nd, i) => { nd.classList.toggle("is-active", i === act); i === act ? nd.setAttribute("aria-current", "true") : nd.removeAttribute("aria-current"); });
        panels.forEach((pn, i) => { pn.classList.toggle("is-active", i === act); pn.classList.toggle("is-before", i < act); pn.toggleAttribute("inert", i !== act); });
        if (count) count.textContent = `${String(act + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
      }
      if (bar) bar.style.transform = `scaleX(${n > 1 ? (p / (n - 1)).toFixed(3) : 1})`;
    };
    let raf = 0;
    const loop = () => {
      const t = target();
      cur += (t - cur) * (reduced ? 1 : 0.12);
      if (Math.abs(t - cur) < 0.0008) cur = t;
      render(cur);
      raf = cur === t ? 0 : requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", () => { measure(); render(cur); });
    nodes.forEach((node, i) => node.addEventListener("click", () => {
      scrollTo({ top: top + (i / Math.max(1, n - 1)) * span + 2, behavior: reduced ? "auto" : "smooth" });
    }));
    const start = () => { measure(); cur = target(); shown = -1; render(cur); };
    start();
    addEventListener("load", start);
    document.fonts?.ready.then(start);
  })();

  /* ---------- Journey: path, pop-in, progress ---------- */
  (() => {
    const path = $("#journey-path");
    if (!path) return;
    const stops = $$(".stop", path);
    const bg = $(".path-bg", path), fill = $(".path-fill", path), svg = $(".path-svg", path);
    const done = stops.filter(s => s.classList.contains("is-done")).length + stops.filter(s => s.classList.contains("is-now")).length;
    const nowIdx = stops.findIndex(s => s.classList.contains("is-now"));
    let pts = [], len = 0, y0 = 0, y1 = 1;
    const draw = () => {
      const base = path.getBoundingClientRect();
      pts = stops.map(s => { const r = $(".stop-btn", s).getBoundingClientRect(); return [r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top]; });
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const [px, py] = pts[i - 1], [x, y] = pts[i], m = (py + y) / 2;
        d += ` C${px},${m} ${x},${m} ${x},${y}`;
      }
      svg.setAttribute("viewBox", `0 0 ${base.width} ${base.height}`);
      bg.setAttribute("d", d); fill.setAttribute("d", d); mask.setAttribute("d", d);
      len = fill.getTotalLength();
      y0 = pts[0][1]; y1 = pts[pts.length - 1][1];
      paint();
    };
    const cap = () => nowIdx < 0 ? 1 : (pts[nowIdx][1] - y0) / (y1 - y0);
    function paint() {
      if (!len) return;
      const base = path.getBoundingClientRect();
      const frac = clamp((innerHeight * 0.62 - base.top - y0) / (y1 - y0), 0, 1);
      const f = Math.min(frac, cap());
      fill.style.opacity = f > 0 ? ".95" : "0";
      fillMask(f);
    }
    // Reveal portion of the dotted path using a gradient-free trick: duplicate path with solid dash.
    const mask = fill.cloneNode();
    mask.setAttribute("class", "path-mask");
    mask.style.cssText = "stroke:#fff;stroke-width:30;stroke-dasharray:none;opacity:1";
    const maskEl = document.createElementNS("http://www.w3.org/2000/svg", "mask");
    const maskId = "path-mask-" + Math.random().toString(36).slice(2, 7);
    maskEl.id = maskId; maskEl.setAttribute("maskUnits", "userSpaceOnUse");
    maskEl.setAttribute("x", "-200"); maskEl.setAttribute("y", "-50"); maskEl.setAttribute("width", "4000"); maskEl.setAttribute("height", "40000");
    maskEl.append(mask); svg.prepend(maskEl);
    fill.setAttribute("mask", `url(#${maskId})`);
    function fillMask(f) { mask.style.strokeDasharray = `${len * f} ${len * 2}`; }

    const counter = $("#quest-count"), qf = $("#quest-fill");
    let counted = false;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
      if (!counted) { counted = true; if (qf) qf.style.width = `${(done / stops.length) * 100}%`; if (counter) counter.textContent = `${done} / ${stops.length}`; }
    }), { threshold: 0.45 });
    stops.forEach(s => io.observe(s));
    if (counter) counter.textContent = `0 / ${stops.length}`;

    stops.forEach(s => {
      const btn = $(".stop-btn", s);
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const open = !s.classList.contains("open");
        stops.forEach(o => { o.classList.remove("open"); $(".stop-btn", o).setAttribute("aria-expanded", "false"); });
        s.classList.toggle("open", open);
        btn.setAttribute("aria-expanded", String(open));
      });
    });
    document.addEventListener("click", () => stops.forEach(o => { if (!o.classList.contains("is-now")) o.classList.remove("open"); $(".stop-btn", o).setAttribute("aria-expanded", String(o.classList.contains("open"))); }));
    addEventListener("scroll", paint, { passive: true });
    addEventListener("resize", draw);
    addEventListener("load", draw);
    document.fonts?.ready.then(draw);
    draw();
  })();

  /* ---------- Booking: name + goal + time -> Google Meet ---------- */
  (() => {
    const modal = $("#booking-modal"), form = $("#booking-form");
    if (!modal || !form) return;
    const status = $("#booking-status"), submit = $("#booking-submit"), view = $("#booking-view"), done = $("#booking-done");
    const startInput = form.elements.start, goalInput = form.elements.goal;
    const pad = n => String(n).padStart(2, "0");
    const local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const fresh = () => {
      const t = new Date(Date.now() + 3600e3);
      t.setMinutes(t.getMinutes() < 30 ? 30 : 60, 0, 0);
      startInput.min = local(new Date(Date.now() + 10 * 60e3));
      startInput.max = local(new Date(Date.now() + 60 * 864e5));
      if (!startInput.value) startInput.value = local(t);
    };
    modal.addEventListener("close", () => { view.hidden = false; done.hidden = true; status.textContent = ""; submit.disabled = false; });
    new MutationObserver(() => { if (modal.open) fresh(); }).observe(modal, { attributes: true, attributeFilter: ["open"] });
    $$(".goal-chips button", form).forEach(b => b.addEventListener("click", () => { goalInput.value = b.textContent; goalInput.focus(); }));

    const say = (msg, state) => { status.textContent = msg; status.dataset.state = state || ""; };
    const fmt = d => new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
    const gcal = (name, goal, start) => {
      const end = new Date(start.getTime() + 30 * 60e3), z = d => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
      const q = new URLSearchParams({ action: "TEMPLATE", text: `Call with ${name}: ${goal}`, dates: `${z(start)}/${z(end)}`, details: `Goal: ${goal}\nBooked from janbolatique.vercel.app`, add: config.email || "", ctz: Intl.DateTimeFormat().resolvedOptions().timeZone });
      return `https://calendar.google.com/calendar/render?${q}`;
    };
    const finish = (url, start, note, redirect) => {
      view.hidden = true; done.hidden = false;
      $("#done-when").textContent = fmt(start);
      $("#done-note").textContent = note;
      const a = $("#done-link"); a.href = url;
      a.firstChild.textContent = redirect ? "Open Google Meet " : "Open Google Calendar ";
      if (redirect) setTimeout(() => { if (modal.open) location.assign(url); }, 2200);
    };

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const name = form.elements.name.value.trim(), goal = goalInput.value.trim();
      const start = new Date(startInput.value);
      [form.elements.name, goalInput, startInput].forEach(i => i.removeAttribute("aria-invalid"));
      const bad = !name ? form.elements.name : !goal ? goalInput : (isNaN(start) || start < new Date(Date.now() + 5 * 60e3)) ? startInput : null;
      if (bad) { bad.setAttribute("aria-invalid", "true"); bad.focus(); say(bad === startInput ? "Pick a time in the future." : "Please fill this in.", "error"); return; }
      if (form.elements.website.value) return;
      submit.disabled = true; say("Booking…");
      try {
        const res = await fetch("/api/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, goal, start: start.toISOString(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.meetUrl) { finish(data.meetUrl, start, "Opening Google Meet…", true); return; }
        if (res.status === 409) { say("That time is taken. Pick another.", "error"); startInput.focus(); submit.disabled = false; return; }
        if (res.status === 400) { say(data.message || "Check the details and try again.", "error"); submit.disabled = false; return; }
        throw new Error("fallback");
      } catch {
        // Calendar API is not connected yet (or offline): hand over a prefilled Google Calendar event.
        finish(gcal(name, goal, start), start, "Press Save in Google Calendar to confirm.", false);
      }
    });
  })();

  /* ---------- Scroll parallax on hero ---------- */
  if (!reduced) {
    const frame = $(".portrait-frame"), orbs = $$(".hero-orb"), copy = $(".hero-copy");
    let tick = false;
    addEventListener("scroll", () => {
      if (tick || scrollY > innerHeight * 1.2) return;
      tick = true;
      requestAnimationFrame(() => {
        tick = false;
        const y = scrollY;
        if (frame) frame.style.translate = `0 ${(y * 0.09).toFixed(1)}px`;
        orbs.forEach((o, i) => o.style.marginTop = `${(y * (i ? -0.12 : 0.16)).toFixed(1)}px`);
        if (copy) copy.style.translate = `0 ${(y * -0.05).toFixed(1)}px`;
      });
    }, { passive: true });
  }
})();

/* Pointer feedback: magnetic buttons, ripple, card glow + tilt, cursor ring, hero parallax, theme-toggle spin. */
(() => {
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Ripple on press (all devices)
  document.addEventListener("pointerdown", e => {
    const el = e.target.closest(".button, .copy-email, .meeting-option");
    if (!el || reduced) return;
    const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.append(dot);
    dot.addEventListener("animationend", () => dot.remove());
  });

  const themeBtn = document.querySelector(".theme-toggle");
  themeBtn?.addEventListener("click", () => {
    themeBtn.classList.add("spin");
    setTimeout(() => themeBtn.classList.remove("spin"), 700);
  });

  if (!fine || reduced) return;

  // Magnetic buttons
  $$(".button, .icon-button, .copy-email, .contact-email").forEach(el => {
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.22, y = (e.clientY - r.top - r.height / 2) * 0.3;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });

  // Glow follows the pointer on cards; subtle 3D tilt on big cards and the portrait
  const glowSel = ".project-card, .achievement-card, .skill-group, .event-card, .leadership-card, .mini-profile, .exam-card, .club-panel, .next-card, .contact-form-wrap";
  $$(glowSel).forEach(el => {
    el.classList.add("glow");
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
  const tiltSel = ".portrait-frame, .achievement-card, .skill-group, .leadership-card, .event-card";
  $$(tiltSel).forEach(el => {
    el.classList.add("tilt");
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transition = "transform .12s linear";
      el.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-4px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transition = "transform .8s cubic-bezier(.16,1,.3,1)";
      el.style.transform = "";
    });
  });

  // Hero parallax
  const hero = document.querySelector(".hero");
  const orbs = $$(".hero-orb"), visual = document.querySelector(".hero-visual");
  hero?.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    orbs.forEach((o, i) => o.style.translate = `${px * (i ? -50 : 60)}px ${py * (i ? -40 : 50)}px`);
    $$(".floating-note", visual).forEach((n, i) => n.style.translate = `${px * (i ? 18 : -18)}px ${py * 14}px`);
  });

  // Cursor ring + dot
  const ring = document.createElement("div"), dot = document.createElement("div");
  ring.className = "cursor-ring"; dot.className = "cursor-dot";
  document.body.append(ring, dot);
  let tx = 0, ty = 0, rx = 0, ry = 0;
  addEventListener("pointermove", e => {
    tx = e.clientX; ty = e.clientY;
    dot.style.transform = `translate(${tx}px, ${ty}px)`;
    ring.classList.add("on"); dot.classList.add("on");
    ring.classList.toggle("big", !!e.target.closest("a, button, .meeting-option, .project-card, .command-list button, summary, label, select"));
  }, { passive: true });
  document.addEventListener("pointerleave", () => { ring.classList.remove("on"); dot.classList.remove("on"); });
  addEventListener("pointerdown", () => ring.classList.add("down"));
  addEventListener("pointerup", () => ring.classList.remove("down"));
  (function loop() {
    rx += (tx - rx) * 0.18; ry += (ty - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    requestAnimationFrame(loop);
  })();
})();

/* Intro sequence: signature writes itself (~2s), then the curtain lifts. Click / any key skips it. */
(() => {
  const intro = document.getElementById("intro");
  const body = document.body;
  let resolveReady;
  window.introReady = new Promise(r => (resolveReady = r));
  if (!intro) { body.classList.remove("is-loading"); resolveReady(); return; }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seen = false;
  try { seen = sessionStorage.getItem("intro-seen") === "1"; sessionStorage.setItem("intro-seen", "1"); } catch {}
  const path = intro.querySelector(".intro-curtain path");
  const count = intro.querySelector(".intro-count");

  function drawCurtain(p) {
    const W = innerWidth, H = innerHeight;
    const e = p < 0.5 ? 4 * p ** 3 : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const amp = Math.sin(Math.PI * Math.min(1, p * 1.1)) * H * 0.32;
    const base = (H + amp) * (1 - e) - (amp + 60) * e;
    const yL = base + amp * 0.55, yR = base - amp * 0.55;
    path.setAttribute("d", `M0,0 H${W} V${yR} C${W * 0.72},${yR - amp * 0.35} ${W * 0.55},${base + amp * 0.2} ${W * 0.38},${base + amp * 0.25} S${W * 0.08},${yL + amp * 0.1} 0,${yL} Z`);
  }
  drawCurtain(0);
  addEventListener("resize", () => { if (!intro.classList.contains("is-gone")) drawCurtain(0); });

  const DRAW_MS = 2300;
  let leaving = false, timer;
  async function leave() {
    if (leaving) return;
    leaving = true;
    clearTimeout(timer);
    intro.classList.add("is-leaving");
    if (count) count.textContent = "100";
    await new Promise(r => setTimeout(r, reduced ? 0 : 280));
    resolveReady();                       // site content starts rising under the curtain
    const start = performance.now(), dur = reduced ? 10 : 1000;
    await new Promise(res => (function step() {
      const p = Math.min(1, (performance.now() - start) / dur);
      drawCurtain(p);
      p < 1 ? requestAnimationFrame(step) : res();
    })());
    intro.classList.add("is-gone");
    body.classList.remove("is-loading");
  }

  if (reduced || seen) {
    intro.classList.add("is-skipped");
    timer = setTimeout(leave, reduced ? 0 : 450);
  } else {
    const t0 = performance.now();
    (function tick() {
      if (leaving) return;
      const p = Math.min(1, (performance.now() - t0) / DRAW_MS);
      if (count) count.textContent = String(Math.round(p * 100)).padStart(3, "0");
      if (p < 1) requestAnimationFrame(tick);
    })();
    timer = setTimeout(leave, DRAW_MS + 250);
  }
  intro.addEventListener("click", leave);
  addEventListener("keydown", leave, { once: true });
})();

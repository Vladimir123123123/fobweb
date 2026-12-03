// Живой фон: параллакс фотографии от мыши. Рисованных выстрелов нет.
const root = document.querySelector<HTMLElement>(".bg");
if (root) start(root);

function start(bg: HTMLElement) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const img = bg.querySelector<HTMLImageElement>(".bg-map img");
  if (img) {
    const ready = () => bg.classList.add("is-ready");
    img.addEventListener("load", ready, { once: true });
    img.addEventListener("error", ready, { once: true });
    if (img.complete) ready();
  }

  let tx = 0, ty = 0, cx = 0, cy = 0;
  if (fine && !still) {
    addEventListener("pointermove", (e) => {
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
    document.addEventListener("pointerleave", () => { tx = 0; ty = 0; });
  }
  if (still) return;

  let last = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    cx += (tx - cx) * Math.min(1, dt * 4);
    cy += (ty - cy) * Math.min(1, dt * 4);
    bg.style.setProperty("--mx", cx.toFixed(4));
    bg.style.setProperty("--my", cy.toFixed(4));
    raf = requestAnimationFrame(frame);
  };
  const run = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else run();
  });
  run();
}

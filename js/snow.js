// Snow: small "*" flakes that drift down slowly and fade out before the bottom.
// Their color comes from the --snow variable in css/style.css.
(function () {
  const FLAKES_PER_100K_PX = 3.5;      // density; raise for more snow
  const MAX_FLAKES = 90;
  const FALL_DISTANCE = 0.75;          // flakes fade out by this fraction of the screen height

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.getElementById("snow");
  const ctx = canvas.getContext("2d");
  let width = 0, height = 0, flakes = [], running = false;

  function makeFlake(randomY) {
    const size = 11 + Math.random() * 9;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height * FALL_DISTANCE : -20,
      size,
      speed: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.008 + Math.random() * 0.012,
      sway: 0.2 + Math.random() * 0.4,
      alpha: 0.45 + Math.random() * 0.5
    };
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(MAX_FLAKES, Math.round((width * height) / 100000 * FLAKES_PER_100K_PX));
    flakes = Array.from({ length: count }, () => makeFlake(true));
    if (!running) draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const end = height * FALL_DISTANCE;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--snow").trim() || "rgb(159, 176, 200)";
    for (const f of flakes) {
      // Fade in near the top, fade out toward the end of the fall.
      const t = Math.max(0, f.y) / end;
      const fade = Math.min(1, t / 0.12) * Math.max(0, 1 - t * t);
      ctx.font = `${f.size}px -apple-system, "Helvetica Neue", sans-serif`;
      ctx.globalAlpha = f.alpha * fade;
      ctx.fillText("*", f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function step() {
    if (!running) return;
    const wind = window.QuietWind ? window.QuietWind.now() : 0;   // shared with the chimney smoke
    for (const f of flakes) {
      f.phase += f.phaseSpeed;
      f.y += f.speed;
      f.x += Math.sin(f.phase) * f.sway + wind * (0.25 + f.speed * 0.6);   // bigger, nearer flakes get pushed more
      if (f.x > width + 20) f.x -= width + 40;
      if (f.x < -20) f.x += width + 40;
      if (f.y > height * FALL_DISTANCE) Object.assign(f, makeFlake(false));
    }
    draw();
    requestAnimationFrame(step);
  }

  function setMotion() {
    const shouldRun = !reduceMotion.matches;
    if (shouldRun && !running) { running = true; requestAnimationFrame(step); }
    if (!shouldRun) { running = false; draw(); }
  }

  window.addEventListener("resize", resize);
  reduceMotion.addEventListener("change", setMotion);
  resize();
  setMotion();
})();

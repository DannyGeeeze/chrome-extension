// Moon: a small moon in the top-right sky, shaded per pixel to match the real phase for today.
// Phase comes from low-precision positions of the sun and moon (good to a few hours),
// so it lines up with what you'd see out the window. Refreshes every 10 minutes.
(function (global) {
  const rad = Math.PI / 180;
  const norm = (a) => ((a % 360) + 360) % 360;

  // Sun-moon elongation in degrees (0 = new, 90 = first quarter, 180 = full, 270 = last quarter).
  function phase(date) {
    const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0;   // days since J2000
    const Ms = norm(357.5291 + 0.98560028 * d);
    const sun = norm(280.459 + 0.98564736 * d + 1.915 * Math.sin(Ms * rad) + 0.020 * Math.sin(2 * Ms * rad));
    const L = 218.316 + 13.176396 * d, M = 134.963 + 13.064993 * d, D = 297.850 + 12.190749 * d;
    const moon = norm(L + 6.289 * Math.sin(M * rad) + 1.274 * Math.sin((2 * D - M) * rad) + 0.658 * Math.sin(2 * D * rad)
      - 0.186 * Math.sin(Ms * rad) + 0.214 * Math.sin(2 * M * rad) - 0.114 * Math.sin(2 * (93.272 + 13.229350 * d) * rad));
    const e = norm(moon - sun);
    return { elong: e, lit: (1 - Math.cos(e * rad)) / 2, waxing: e < 180 };
  }

  function name(p) {
    const e = p.elong;
    if (e < 6 || e > 354) return "New moon";
    if (e < 84) return "Waxing crescent";
    if (e < 96) return "First quarter";
    if (e < 174) return "Waxing gibbous";
    if (e < 186) return "Full moon";
    if (e < 264) return "Waning gibbous";
    if (e < 276) return "Last quarter";
    return "Waning crescent";
  }

  // Surface map in disc units (-1..1): darker "seas" and a few craters with bright rims.
  const MARIA = [[-0.32, -0.38, 0.30, 0.22, 0.2], [0.05, -0.30, 0.22, 0.17, -0.3], [0.28, -0.05, 0.24, 0.30, 0.1],
    [-0.15, 0.05, 0.20, 0.16, 0], [-0.42, 0.22, 0.18, 0.28, 0.4], [0.12, 0.30, 0.16, 0.12, 0.2],
    [-0.55, -0.12, 0.12, 0.2, -0.2], [0.42, -0.38, 0.13, 0.1, 0.5], [-0.05, -0.5, 0.14, 0.09, 0.1], [0.36, 0.22, 0.1, 0.14, -0.4]];
  const CRATERS = [[-0.18, 0.62, 0.07], [0.48, 0.48, 0.05], [-0.62, -0.05, 0.05], [0.55, -0.42, 0.04], [0.0, 0.78, 0.04]];
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function albedo(x, y) {
    let a = 1;
    for (const [mx, my, rx, ry, rot] of MARIA) {
      const c = Math.cos(rot), s = Math.sin(rot);
      const dx = (x - mx) * c + (y - my) * s, dy = -(x - mx) * s + (y - my) * c;
      const q = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      a -= 0.075 * (1 - smooth(0, 1.15, q));
    }
    for (const [cx, cy, r] of CRATERS) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d < 1.5) a += -0.06 * (1 - smooth(0.4, 0.9, d)) + 0.05 * smooth(0.6, 0.95, d) * (1 - smooth(0.95, 1.5, d));   // dim floor, soft bright rim
    }
    return a;
  }

  function draw(canvas, date) {
    const dpr = window.devicePixelRatio || 1;
    const size = canvas.clientWidth || 160;
    canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const p = phase(date);
    const c = canvas.width / 2, R = canvas.width * 0.115;

    // soft halo that fades smoothly into the night; brighter as the moon fills
    const glowA = 0.02 + 0.11 * Math.pow(p.lit, 1.5);
    const g = ctx.createRadialGradient(c, c, R * 0.9, c, c, R * 4.2);
    g.addColorStop(0, `rgba(190, 205, 235, ${glowA})`);
    g.addColorStop(0.25, `rgba(190, 205, 235, ${glowA * 0.45})`);
    g.addColorStop(0.55, `rgba(190, 205, 235, ${glowA * 0.14})`);
    g.addColorStop(1, "rgba(190, 205, 235, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // the disc, shaded per pixel: sunlight comes from the side the phase says, with a soft terminator
    const e = p.elong * rad;
    const Lx = Math.sin(e), Lz = -Math.cos(e);
    const x0 = Math.floor(c - R - 2), n = Math.ceil(2 * R + 4);
    const img = new ImageData(n, n), px = img.data;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = (x0 + i + 0.5 - c) / R, y = (x0 + j + 0.5 - c) / R;
        const r2 = x * x + y * y;
        const edge = 1 - smooth(1 - 1.4 / R, 1 + 0.6 / R, Math.sqrt(r2));   // anti-aliased rim
        if (edge <= 0) continue;
        const z = Math.sqrt(Math.max(0, 1 - r2));
        const d = x * Lx + z * Lz;                                         // how directly the sun hits this spot
        const lit = smooth(-0.06, 0.16, d) * (0.9 + 0.1 * Math.sqrt(Math.max(0, d)));
        const alb = albedo(x, y);
        const shine = 0.04 + 0.03 * (1 - p.lit);                           // faint earthshine on the dark side
        const k = lit * alb + (1 - lit) * shine * alb;
        const R0 = 14 + 222 * k, G0 = 18 + 222 * k, B0 = 28 + 222 * k * 1.01;
        const o = (j * n + i) * 4, a = edge;
        px[o] = R0; px[o + 1] = G0; px[o + 2] = Math.min(255, B0); px[o + 3] = 255 * a;
      }
    }
    const layer = document.createElement("canvas");
    layer.width = layer.height = n;
    layer.getContext("2d").putImageData(img, 0, 0);
    ctx.drawImage(layer, x0, x0);

    canvas.title = `${name(p)}, ${Math.round(p.lit * 100)}% lit`;
    canvas.setAttribute("aria-label", canvas.title);
  }

  function start(canvas, getDate) {
    const when = getDate || (() => new Date());
    const redraw = () => draw(canvas, when());
    redraw();
    setInterval(redraw, 10 * 60 * 1000);
    window.addEventListener("resize", redraw);
    return { redraw };
  }

  global.QuietMoon = { start, phase, name };
})(window);

(function () {
  const el = document.getElementById("moon");
  if (!el) return;
  const q = new URLSearchParams(location.search).get("date");   // previews: ?date=2026-12-24T03:00
  QuietMoon.start(el, q ? () => new Date(q) : undefined);
})();

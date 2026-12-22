// Sky: follows the real sun on this computer's clock. Day is a soft blue with the sun crossing it,
// then sunset, twilight, and the black night sky with the moon (and northern lights on some nights).
// Sun position is worked out from the date and time (latitude ~40°N, the middle of the time zone).
(function (global) {
  const LAT = 40 * Math.PI / 180;
  const q = new URLSearchParams(location.search);
  const fixed = q.get("date");                                        // previews: ?date=2026-12-22T16:40
  const fixedHour = q.has("hour") ? parseFloat(q.get("hour")) : null;  // previews: ?hour=13.5
  function nowDate() {
    const d = fixed ? new Date(fixed) : new Date();
    if (fixedHour != null) d.setHours(Math.floor(fixedHour), Math.round((fixedHour % 1) * 60), 0, 0);
    return d;
  }

  // Sun elevation (degrees) and how far it is through its day (0 at sunrise, 1 at sunset).
  function sun(d) {
    const start = new Date(d.getFullYear(), 0, 0);
    const n = Math.floor((d - start) / 86400000);
    const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + n) / 365);
    const B = 2 * Math.PI * (n - 81) / 364;
    const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);     // minutes
    const dst = Math.max(new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), new Date(d.getFullYear(), 6, 1).getTimezoneOffset()) - d.getTimezoneOffset();
    const solarMin = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 - dst + eot;
    const H = (solarMin / 4 - 180) * Math.PI / 180;                                   // hour angle
    const elev = Math.asin(Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H)) * 180 / Math.PI;
    const H0 = Math.acos(clamp(-Math.tan(LAT) * Math.tan(decl), -1, 1));
    return { elev, f: (H + H0) / (2 * H0) };
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

  // [elevation, top color, horizon color]
  const STOPS = [
    [-18, "#050608", "#050608"],
    [-10, "#070a12", "#121a2c"],
    [-5, "#111a31", "#3a3550"],
    [-1, "#22325a", "#b0646a"],
    [3, "#36558a", "#e8a275"],
    [10, "#4475ad", "#a9c6e2"],
    [25, "#4a80bb", "#b5d2ec"]
  ].map(([e, a, b]) => [e, hex(a), hex(b)]);
  function colors(elev) {
    if (elev <= STOPS[0][0]) return [STOPS[0][1], STOPS[0][2]];
    for (let i = 1; i < STOPS.length; i++) {
      if (elev <= STOPS[i][0]) {
        const t = (elev - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0]);
        return [mix(STOPS[i - 1][1], STOPS[i][1], t), mix(STOPS[i - 1][2], STOPS[i][2], t)];
      }
    }
    const L = STOPS[STOPS.length - 1]; return [L[1], L[2]];
  }

  // The sun: a soft warm disc with a smooth halo (like the moon, the one smooth thing in the sky).
  function drawSun(canvas, elev) {
    const dpr = window.devicePixelRatio || 1, S = canvas.clientWidth || 200;
    canvas.width = S * dpr; canvas.height = S * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    const c = S / 2, low = clamp(1 - elev / 12, 0, 1);              // redder and bigger near the horizon
    const core = mix(hex("#fff6dc"), hex("#ffc27a"), low), glow = mix(hex("#ffe9b0"), hex("#ff9a5a"), low);
    const halo = ctx.createRadialGradient(c, c, 10, c, c, c);
    halo.addColorStop(0, `rgba(${glow}, 0.55)`);
    halo.addColorStop(0.35, `rgba(${glow}, 0.16)`);
    halo.addColorStop(1, `rgba(${glow}, 0)`);
    ctx.fillStyle = halo; ctx.fillRect(0, 0, S, S);
    const r = 17 + 3 * low;
    const disc = ctx.createRadialGradient(c - 4, c - 4, 2, c, c, r);
    disc.addColorStop(0, "#fffdf4"); disc.addColorStop(1, rgb(core));
    ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.fill();
  }

  function start() {
    const sky = document.getElementById("sky"), sunEl = document.getElementById("sun");
    if (!sky) return;
    let lastKey = "";
    function update() {
      const d = nowDate(), s = sun(d);
      const [top, bottom] = colors(s.elev);
      sky.style.background = `linear-gradient(to bottom, ${rgb(top)} 0%, ${rgb(mix(top, bottom, 0.45))} 55%, ${rgb(bottom)} 100%)`;
      // how much daylight: 0 at night, 1 in full day (drives text colors, moon, aurora)
      const day = clamp((s.elev + 4) / 10, 0, 1);
      document.documentElement.style.setProperty("--day", day.toFixed(3));
      global.QuietSky.day = day;   // the scene tints its mountains by this
      document.body.classList.toggle("day", day > 0.5);
      document.body.classList.toggle("dusk", day > 0.05 && day <= 0.5);
      // the sun crosses the sky in an arc, rising bottom-left, highest at noon, setting bottom-right
      if (sunEl) {
        const f = clamp(s.f, -0.05, 1.05);
        const x = 8 + 84 * f, y = 62 - 52 * Math.sin(Math.PI * clamp(f, 0, 1));
        sunEl.style.left = `calc(${x.toFixed(2)}vw - 100px)`;
        sunEl.style.top = `calc(${y.toFixed(2)}vh - 100px)`;
        sunEl.style.opacity = clamp((s.elev + 1.5) / 4, 0, 1).toFixed(3);
        const key = Math.round(s.elev);
        if (key !== lastKey && s.elev > -3) { drawSun(sunEl, s.elev); lastKey = key; }
      }
    }
    update();
    window.addEventListener("resize", () => { lastKey = ""; update(); });
    setInterval(update, 30 * 1000);
  }

  global.QuietSky = { sun, colors, drawSun, start, mix, rgb };
  start();
})(window);

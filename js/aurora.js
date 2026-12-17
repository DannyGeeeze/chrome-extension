// Northern lights: on some nights (picked at random per date, about one in three),
// soft green curtains roll in across the top of the sky, drift, and fade in and out.
// Drawn small and blurred by CSS, so it stays cheap and gentle.
(function (global) {
  // mode: "auto" (random nights), "on" or "off"
  function start(canvas, mode) {
  const q = new URLSearchParams(location.search);
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Is tonight an aurora night? Same answer all day, different from day to day.
  function auroraNight(d) {
    const key = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    let h = key * 2654435761 % 4294967296;
    h = (h ^ (h >>> 15)) * 2246822519 % 4294967296;
    return (h % 1000) / 1000 < 0.35;
  }
  const forced = q.get("aurora") === "1" ? "on" : q.get("aurora") === "0" ? "off" : mode || "auto";
  if (forced === "off" || (forced === "auto" && !auroraNight(new Date()))) { canvas.style.display = "none"; return false; }
  canvas.style.display = "";

  const W = 240, H = 90;
  canvas.width = W; canvas.height = H;
  const img = ctx.createImageData(W, H), px = img.data;
  const fixedT = q.has("t") ? parseFloat(q.get("t")) : null;
  let start = null;

  function draw(t) {
    // rolls in over ~25 s, then slowly breathes between faint and bright
    const arrive = Math.min(1, t / 25);
    const swell = 0.55 + 0.45 * Math.sin(t * 0.045 + 1.3) * Math.sin(t * 0.017 + 0.4);
    const level = arrive * arrive * (3 - 2 * arrive) * Math.max(0.3, swell);
    for (let x = 0; x < W; x++) {
      const u = x / W;
      // curtain baseline wanders; rays flicker slowly along it
      const base = H * (0.62 + 0.12 * Math.sin(u * 5.1 + t * 0.07) + 0.06 * Math.sin(u * 13.7 - t * 0.11));
      const rays = 0.55 + 0.25 * Math.sin(u * 61 + t * 0.6) + 0.2 * Math.sin(u * 23 - t * 0.35);
      const tall = H * (0.35 + 0.18 * Math.sin(u * 3.3 - t * 0.05));
      const along = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.6) * (0.6 + 0.4 * Math.sin(u * 7.9 + t * 0.03));
      for (let y = 0; y < H; y++) {
        const o = (y * W + x) * 4;
        let a = 0, k = 0;
        if (y <= base) { k = (base - y) / tall; a = k < 1 ? Math.pow(1 - k, 1.6) : 0; }
        else a = Math.max(0, 1 - (y - base) / 3);
        a *= rays * along * level;
        // green at the hem, fading through teal to a faint violet at the top
        const r = 70 + 90 * k, g = 255 - 150 * k, b = 160 + 70 * k;
        px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = Math.min(255, a * 330);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function frame(ts) {
    if (start == null) start = ts;
    draw((ts - start) / 1000);
    if (!reduce.matches) setTimeout(() => requestAnimationFrame(frame), 50);   // ~20 fps is plenty
  }
  if (fixedT != null) draw(fixedT);
  else if (reduce.matches) draw(60);
  else requestAnimationFrame(frame);
  return true;
  }

  global.QuietAurora = { start };
})(window);

(function () {
  const el = document.getElementById("aurora");
  if (el) QuietAurora.start(el, "auto");
})();

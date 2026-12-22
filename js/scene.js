// Scene: a snowy hillside with a big lit-up Christmas tree and carolers in the middle, and a cabin, where Santa's sleigh lands on the roof,
// drops off presents, and takes off again, but only when someone presses the Santa
// button. In between, kids play in the snow, picking what to do at random so it never loops.
(function (global) {
  const H = 440;   // tall enough that the sleigh never leaves the canvas while flying
  const S = 1.3; // character scale
  const K = 0.55; // whole scene scale: keeps it small and quiet

  const C = {
    snowLight: "#e9eef6", snowMid: "#c9d4e4", snowShadow: "#9fb0c8",
    hillFar: "#1a2233", hillNear: "#232d42",
    pine: "#1f5a45", pineDark: "#174636",
    trunk: "#5b3a26",
    wall: "#6b3f2a", wallDark: "#53301f", roof: "#3a2a2a",
    glow: "#ffcf6e", glowDeep: "#f59f3a",
    sleigh: "#c8322f", sleighDark: "#8f1f1f", gold: "#e8b84a",
    deer: "#9a6640", deerDark: "#6e4529", belly: "#d9b48a", antler: "#d8bc8e",
    suit: "#d23a33", fur: "#f4f1ea", skin: "#f1c6a0", boot: "#1d1b1e", belt: "#1d1b1e",
    sack: "#3f7a4f"
  };

  // ---------- helpers ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t * t;

  // Flat, stepped glow (three hard-edged rings) instead of a smooth gradient.
  function band(ctx, x, y, rx, ry, rgb, a) {
    for (let i = 0; i < 3; i++) {
      const k = 1 - i / 3;
      ctx.fillStyle = `rgba(${rgb}, ${a / 3})`;
      ctx.beginPath(); ctx.ellipse(x, y, rx * k, ry * k, 0, 0, 7); ctx.fill();
    }
  }

  function rand(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  function start(canvas) {
    const ctx = canvas.getContext("2d");
    let W = 0, dpr = 1, layout = null;
    const particles = [];
    // Smoothed values, so poses ease from one to the next instead of snapping.
    const sm = {};
    let curDt = 0.016;
    function follow(key, target, rate) {
      if (sm[key] == null) sm[key] = target;
      sm[key] += (target - sm[key]) * (1 - Math.exp(-curDt * rate));
      return sm[key];
    }

    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = (canvas.clientWidth || window.innerWidth) / K;
      canvas.width = W * K * dpr;
      canvas.height = H * K * dpr;
      layout = makeLayout(W);
    }

    function makeLayout(w) {
      const gy = H - 46;                         // where feet touch the ground
      const treeX = Math.round(w * 0.5);          // the big Christmas tree, center stage
      const cabinX = Math.round(Math.min(w - 260, Math.max(w * 0.79, treeX + 700)));   // cabin left edge
      const r = rand(11);
      const trees = [];
      for (const f of [0.014, 0.038, 0.24]) trees.push({ x: f * w, s: 0.7 + r() * 0.6 });   // two on the sledding hill, one at its foot
      const rx0 = cabinX + 235;                         // a few pines past the lamp
      for (let i = 0; i < 3; i++) { const x = lerp(rx0, w - 18, i / 2); if (x <= w) trees.push({ x, s: 0.7 + r() * 0.6 }); else r(); }
      return {
        gy,
        treeX,
        hill: { xs: -80, xp: Math.round(w * 0.06), xe: Math.round(w * 0.2), h: 58 },
        cabin: { x: cabinX, w: 150, h: 78 },
        landX: cabinX - 420,                              // sleigh rear when parked
        snowmanX: Math.round(Math.min(w * 0.30, treeX - 240)),
        lampX: cabinX + 150 + 30,
        trees,
        far: Array.from({ length: 9 }, (_, i) => ({ x: (i / 8) * w + (r() - 0.5) * 160, rx: 260 + r() * 220, ry: 4 + r() * 18 })),
        ranges: [makeRange(w, gy, 23, 150, 92, 165), makeRange(w, gy, 41, 110, 58, 112)]
      };
    }

    // A jagged mountain ridge: peaks and saddles in straight lines, each peak with a snow cap.
    function makeRange(w, gy, seed, step, lo, hi) {
      const r = rand(seed), pts = [], peaks = [];
      let x = -60 - r() * step;
      pts.push([x, gy]);
      while (x < w + 60) {
        const top = gy - (lo + r() * (hi - lo)), half = step * (0.45 + r() * 0.35);
        const sad = gy - (lo * 0.35 + r() * lo * 0.3);
        pts.push([x + half * 0.5, lerp(sad, top, 0.55) + (r() - 0.5) * 8]);   // a shoulder on the way up
        pts.push([x + half, top]);
        peaks.push({ i: pts.length - 1, depth: 0.62 + r() * 0.22 });
        pts.push([x + half * 1.55, lerp(sad, top, 0.5) + (r() - 0.5) * 8]);
        x += half * 2;
        pts.push([x, sad]);
      }
      pts.push([x, gy]);
      return { pts, peaks, gy };
    }

    // ---------- static pieces ----------
    // Distant snow-capped mountains. Colors follow daylight from sky.js: hazy blue by day, dim and moonlit at night.
    const MT = {
      night: [["#121925", "#7f8ca3"], ["#171f2e", "#9aa7bd"]],
      day: [["#8fa4c0", "#f1f5fa"], ["#7489a8", "#f8fafd"]],
      hillNight: "#1a2233", hillDay: "#6f86a6"
    };
    const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mixHex = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(",")})`; };
    function daylight() { const q = window.QuietSky; return q && typeof q.day === "number" ? q.day : 0; }
    function drawMountains() {
      const day = daylight();
      layout.ranges.forEach((rg, li) => {
        const { pts, peaks } = rg;
        ctx.fillStyle = mixHex(MT.night[li][0], MT.day[li][0], day);
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath(); ctx.fill();
        // snow caps: from the peak down each flank to a ragged snowline
        ctx.fillStyle = mixHex(MT.night[li][1], MT.day[li][1], day);
        for (const pk of peaks) {
          const [px, py] = pts[pk.i], [lx, ly] = pts[pk.i - 1], [rx, ry] = pts[pk.i + 1];
          const d = pk.depth, ax = lerp(px, lx, d), ay = lerp(py, ly, d), bx = lerp(px, rx, d), by = lerp(py, ry, d);
          ctx.beginPath();
          ctx.moveTo(px, py); ctx.lineTo(bx, by);
          const n = 4;
          for (let j = 1; j < n; j++) {
            const x = lerp(bx, ax, j / n), y = lerp(by, ay, j / n) + (j % 2 ? 9 : -3);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(ax, ay); ctx.closePath(); ctx.fill();
        }
      });
    }

    function drawHills() {
      const { gy, far } = layout;
      ctx.fillStyle = mixHex(MT.hillNight, MT.hillDay, daylight());
      for (const h of far) {
        ctx.beginPath();
        ctx.ellipse(h.x, gy + 10, h.rx, h.ry + 30, 0, Math.PI, 0);
        ctx.fill();
      }
      // snowy ground
      ctx.fillStyle = C.snowLight;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, gy - 6 + Math.sin(x / 180) * 5 + Math.sin(x / 67) * 2);
      ctx.lineTo(W + 20, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.snowMid; ctx.fillRect(0, gy + 18, W, H);
      ctx.fillStyle = C.snowShadow; ctx.fillRect(0, gy + 34, W, H);
    }

    function drawPine(x, base, s) {
      ctx.save();
      ctx.translate(x, base);
      ctx.scale(s, s);
      ctx.fillStyle = C.trunk;
      ctx.fillRect(-4, -12, 8, 14);
      const tiers = [[-12, 34, 30], [-34, 27, 28], [-54, 20, 26]];
      for (const [y, half, h] of tiers) {
        ctx.fillStyle = C.pine;
        ctx.beginPath();
        ctx.moveTo(-half, y); ctx.lineTo(0, y - h); ctx.lineTo(half, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.pineDark;
        ctx.beginPath();
        ctx.moveTo(0, y - h); ctx.lineTo(half, y); ctx.lineTo(0, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.snowLight;
        ctx.beginPath();
        ctx.moveTo(-half * 0.5, y - h * 0.5); ctx.lineTo(0, y - h); ctx.lineTo(half * 0.5, y - h * 0.5);
        ctx.quadraticCurveTo(0, y - h * 0.38, -half * 0.5, y - h * 0.5); ctx.fill();
      }
      ctx.restore();
    }

    function drawCabin(t, glowBoost, doorOpen, kidWave, L) {
      const { gy, cabin } = layout;
      const { x, w, h } = cabin;
      const top = gy - h;
      // walls
      ctx.fillStyle = C.wall;
      ctx.fillRect(x, top, w, h);
      ctx.fillStyle = C.wallDark;
      for (let i = 1; i < 6; i++) ctx.fillRect(x, top + i * (h / 6), w, 2);
      // chimney
      ctx.fillStyle = "#4a3a3a";
      ctx.fillRect(x + w - 40, top - 56, 18, 40);
      ctx.fillStyle = C.snowLight;
      ctx.fillRect(x + w - 43, top - 60, 24, 6);
      // roof
      ctx.fillStyle = C.roof;
      ctx.beginPath();
      ctx.moveTo(x - 14, top + 4); ctx.lineTo(x + w / 2, top - 46); ctx.lineTo(x + w + 14, top + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.snowLight;
      ctx.beginPath();
      ctx.moveTo(x - 16, top + 4); ctx.lineTo(x + w / 2, top - 50); ctx.lineTo(x + w + 16, top + 4);
      ctx.quadraticCurveTo(x + w / 2, top - 30, x - 16, top + 4); ctx.fill();
      // string lights along the eaves
      const bulbs = ["#ff5a4f", "#ffd34f", "#4fd18b", "#5aa8ff", "#ff8be0"];
      for (let i = 0; i <= 14; i++) {
        const bx = x - 8 + (i / 14) * (w + 16);
        const by = top + 6 + Math.sin((i / 14) * Math.PI * 3) * 3 + 3;
        const on = (0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7)) * L.eaves;
        if (L.eaves < 0.02) { ctx.globalAlpha = 1; ctx.fillStyle = "#3a3440"; ctx.fillRect(bx - 2, by - 2, 4, 4); continue; }
        const col = bulbs[i % bulbs.length];
        ctx.globalAlpha = 0.35 * on;
        ctx.fillStyle = col;
        ctx.fillRect(bx - 5, by - 5, 10, 10);
        ctx.globalAlpha = 0.6 + 0.4 * on;
        ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;
      // window glow
      const flicker = 0.85 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 3.1) * 0.05 + glowBoost * 0.3;
      const win = (wx, wy, lit) => {
        ctx.fillStyle = "#1c1a26"; ctx.fillRect(wx, wy, 24, 22);                     // dark glass when the light is off
        if (lit > 0.01) {
          band(ctx, wx + 12, wy + 11, 30, 28, "255, 200, 100", 0.3 * flicker * lit);
          ctx.fillStyle = C.glow;
          ctx.globalAlpha = clamp(flicker, 0, 1) * lit;
          ctx.fillRect(wx, wy, 24, 22);
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = C.wallDark;
        ctx.fillRect(wx + 11, wy, 2, 22);
        ctx.fillRect(wx, wy + 10, 24, 2);
      };
      band(ctx, x + 28, gy + 6, 36, 8, "255, 200, 110", 0.2 * flicker * L.left);
      band(ctx, x + w - 28, gy + 6, 36, 8, "255, 200, 110", 0.2 * flicker * L.right);
      win(x + 16, top + 22, L.left);
      if (kidWave > 0) {
        ctx.save();
        ctx.beginPath(); ctx.rect(x + 16, top + 22, 24, 22); ctx.clip();
        ctx.fillStyle = `rgba(70, 40, 30, ${0.85 * kidWave})`;
        ctx.beginPath(); ctx.arc(x + 28, top + 34, 5, 0, 7); ctx.fill();
        ctx.fillRect(x + 22, top + 39, 12, 8);
        ctx.save(); ctx.translate(x + 34, top + 38); ctx.rotate(-2.4 + Math.sin(t * 10) * 0.5); ctx.fillRect(-1.5, 0, 3, 9); ctx.restore();
        ctx.restore();
      }
      win(x + w - 40, top + 22, L.right);
      // door
      const dx = x + w / 2 - 14;
      if (doorOpen > 0) {
        // warm light from inside, spilling onto the snow
        ctx.fillStyle = C.glow;
        ctx.fillRect(dx, gy - 44, 28, 44);
        band(ctx, dx + 14, gy + 4, 80, 16, "255, 200, 110", 0.4 * doorOpen);
        ctx.fillStyle = `rgba(255, 220, 150, ${0.3 * doorOpen})`;
        ctx.beginPath(); ctx.moveTo(dx, gy); ctx.lineTo(dx + 28, gy); ctx.lineTo(dx + 50, gy + 16); ctx.lineTo(dx - 22, gy + 16); ctx.closePath(); ctx.fill();
      }
      // the door swings in (gets narrower as it opens)
      const dw = 28 * (1 - 0.8 * doorOpen);
      ctx.fillStyle = "#3b2418";
      ctx.fillRect(dx, gy - 44, dw, 44);
      if (doorOpen < 0.5) {
        ctx.fillStyle = C.gold;
        ctx.beginPath(); ctx.arc(x + w / 2 + 8, gy - 22, 2, 0, 7); ctx.fill();
      }
      // wreath
      ctx.save();
      ctx.globalAlpha = 1 - doorOpen;
      ctx.strokeStyle = "#2f7a4a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x + w / 2, gy - 33, 7, 0, 7); ctx.stroke();
      ctx.fillStyle = "#d33";
      ctx.beginPath(); ctx.arc(x + w / 2, gy - 26, 2.5, 0, 7); ctx.fill();
      ctx.restore();
    }

    function drawLamp(x, base, t) {
      band(ctx, x, base - 74, 40, 40, "255, 210, 120", 0.2);
      ctx.fillStyle = "rgba(255, 210, 120, 0.12)";
      ctx.beginPath(); ctx.ellipse(x, base, 40, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#2b2f3a";
      ctx.fillRect(x - 2, base - 66, 4, 66);
      ctx.fillRect(x - 6, base - 4, 12, 4);
      ctx.fillStyle = C.glow;
      ctx.fillRect(x - 6, base - 80, 12, 13);
      ctx.fillStyle = "#2b2f3a";
      ctx.beginPath(); ctx.moveTo(x - 9, base - 80); ctx.lineTo(x, base - 88); ctx.lineTo(x + 9, base - 80); ctx.fill();
      ctx.fillStyle = C.snowLight; ctx.fillRect(x - 8, base - 84, 16, 3);
    }

    // A menorah in the snow left of the carolers, all nine candles lit.
    function drawMenorah(x, base, t) {
      const top = base - 50;                                   // where the eight branch cups sit
      band(ctx, x, top - 6, 46, 26, "255, 196, 100", 0.14);
      ctx.fillStyle = "rgba(255, 200, 110, 0.1)";
      ctx.beginPath(); ctx.ellipse(x, base, 34, 5, 0, 0, 7); ctx.fill();
      const gold = "#d4a53a", dark = "#a87c22", lite = "#f0cf6a";
      // stepped base and the center stem
      ctx.fillStyle = dark; ctx.fillRect(x - 14, base - 4, 28, 4);
      ctx.fillStyle = gold; ctx.fillRect(x - 9, base - 8, 18, 4);
      ctx.fillRect(x - 2, top - 6, 4, base - 8 - (top - 6));
      ctx.fillStyle = lite; ctx.fillRect(x - 2, top - 6, 1, base - 8 - (top - 6));
      // four branches a side: each drops from its cup, then turns in to the stem
      for (let i = 1; i <= 4; i++) {
        const bx = 8 * i, by = top + 4 + 5 * i;
        for (const sgn of [-1, 1]) {
          const ox = x + sgn * bx;
          ctx.fillStyle = gold;
          ctx.fillRect(ox - 1.5, top, 3, by - top + 3);
          ctx.fillRect(Math.min(ox, x), by, Math.abs(ox - x), 3);
          ctx.fillStyle = dark; ctx.fillRect(Math.min(ox, x), by + 2, Math.abs(ox - x), 1);
        }
      }
      // cups, candles and flames; the shamash sits up higher in the middle
      const CANDLE = ["#f4f1ea", "#6fa3d8", "#f4f1ea", "#6fa3d8"];
      for (let i = -4; i <= 4; i++) {
        const cx = x + 8 * i, shamash = i === 0;
        const cupY = shamash ? top - 9 : top - 2;
        ctx.fillStyle = gold; ctx.fillRect(cx - 3, cupY, 6, 3);
        ctx.fillStyle = shamash ? "#f4f1ea" : CANDLE[(i + 4) % 4];
        ctx.fillRect(cx - 1.5, cupY - 9, 3, 9);
        const fl = 1 + 0.18 * Math.sin(t * 9 + i * 1.7) + 0.1 * Math.sin(t * 23 + i * 3.1);
        const fy = cupY - 10;
        ctx.fillStyle = "rgba(255, 200, 100, 0.16)"; ctx.fillRect(cx - 4, fy - 7 * fl, 8, 8 * fl + 1);   // stepped glow
        ctx.fillStyle = "#f2a23a"; ctx.fillRect(cx - 1.5, fy - 5.5 * fl, 3, 5.5 * fl);
        ctx.fillStyle = "#ffe08a"; ctx.fillRect(cx - 0.75, fy - 4.5 * fl, 1.5, 4 * fl);
        ctx.fillStyle = "#3a2a22"; ctx.fillRect(cx - 0.4, fy, 0.8, 1);                                 // wick
      }
    }

    // ---------- the big tree and the carolers ----------
    const LIGHT_COLORS = ["255, 92, 80", "255, 206, 90", "110, 170, 255", "120, 225, 140", "255, 140, 210"];
    const TREE_S = 1.15;   // the tree's own scale
    const TREE_TIERS = [[-16, 100, 52], [-44, 87, 48], [-71, 74, 44], [-96, 61, 40], [-119, 47, 36], [-140, 33, 34]];   // [bottom, half width, height]
    const halfAt = (yb, half, h, yy) => half * (1 - (yb - yy) / h);
    const treeDeco = (() => {
      const r = rand(5), orn = [], canes = [], cols = ["#d23a33", "#e8b84a", "#3d6fd1", "#c4c9d4", "#8a63d2", "#e0703a"];
      TREE_TIERS.forEach(([yb, half, h], ti) => {
        const n = 5 - Math.floor(ti / 2);
        for (let i = 0; i < n; i++) {
          const yy = yb - h * (0.3 + r() * 0.25);
          const room = halfAt(yb, half, h, yy) * 0.82;
          orn.push({ x: lerp(-room, room, (i + 0.5) / n + (r() - 0.5) * 0.1), y: yy, c: cols[(ti * 3 + i) % cols.length], big: r() < 0.3 });
        }
        if (ti < 4) { const yy = yb - h * 0.62, room = halfAt(yb, half, h, yy) * 0.6; canes.push({ x: (ti % 2 ? -1 : 1) * room * (0.5 + r() * 0.4), y: yy }); }
      });
      return { orn, canes };
    })();

    function drawBigTree(x, base, t) {
      // its light, spilling into the dark and across the snow
      band(ctx, x, base - 105, 195, 150, "255, 196, 110", 0.08 + 0.015 * Math.sin(t * 1.3));
      band(ctx, x, base + 8, 220, 24, "255, 205, 130", 0.24);
      ctx.save();
      ctx.translate(x, base);
      ctx.scale(TREE_S, TREE_S);
      // trunk with a bit of bark, in a little snow mound
      ctx.fillStyle = C.trunk; ctx.fillRect(-9, -22, 18, 24);
      ctx.fillStyle = "#4a2f1f"; ctx.fillRect(2, -22, 7, 24); ctx.fillRect(-5, -14, 3, 1.5);
      ctx.fillStyle = C.snowLight; ctx.beginPath(); ctx.ellipse(0, 1, 20, 4, 0, Math.PI, 0); ctx.fill();
      // branches: each tier has a ragged needle fringe, a lit side, a shaded side and a shadow cast by the tier above
      TREE_TIERS.forEach(([yb, half, h], ti) => {
        const teeth = Math.max(5, Math.round(half / 9));
        const fringe = (inset) => {
          ctx.lineTo(-half + inset, yb);
          for (let i = 1; i <= teeth * 2; i++) {
            const u = i / (teeth * 2), px = lerp(-half + inset, half - inset, u);
            ctx.lineTo(px, yb + (i % 2 ? 4 : 0) - Math.sin(u * Math.PI) * 3);
          }
        };
        ctx.fillStyle = "#226a50";
        ctx.beginPath(); ctx.moveTo(0, yb - h); fringe(0); ctx.closePath(); ctx.fill();
        // shaded right side
        ctx.fillStyle = "#18503d";
        ctx.beginPath(); ctx.moveTo(0, yb - h); ctx.lineTo(half, yb);
        for (let i = teeth * 2; i >= teeth; i--) { const u = i / (teeth * 2); ctx.lineTo(lerp(-half, half, u), yb + (i % 2 ? 4 : 0) - Math.sin(u * Math.PI) * 3); }
        ctx.lineTo(half * 0.12, yb - h * 0.45); ctx.closePath(); ctx.fill();
        // a lighter band of needles on the lit side
        ctx.fillStyle = "#2c7d5e";
        ctx.beginPath(); ctx.moveTo(0, yb - h); ctx.lineTo(-half * 0.55, yb - h * 0.42); ctx.lineTo(-half * 0.25, yb - h * 0.5); ctx.closePath(); ctx.fill();
        // shadow under the tier above
        if (ti > 0) {
          const [pyb, ph, phh] = TREE_TIERS[ti - 1];
          ctx.fillStyle = "rgba(8, 30, 22, 0.45)";
          ctx.fillRect(-halfAt(pyb, ph, phh, yb + 3) * 0.9, yb + 1, halfAt(pyb, ph, phh, yb + 3) * 1.8, 3);
        }
        // snow resting on the tips: a cap on top, flecks along the lit edge
        ctx.fillStyle = C.snowLight;
        ctx.beginPath();
        ctx.moveTo(-half * 0.3, yb - h * 0.7); ctx.lineTo(0, yb - h); ctx.lineTo(half * 0.3, yb - h * 0.7);
        ctx.quadraticCurveTo(0, yb - h * 0.62, -half * 0.3, yb - h * 0.7); ctx.fill();
        for (let i = 0; i < teeth - 1; i++) {
          const u = (i * 2 + 1) / (teeth * 2), px = lerp(-half, half, u);
          ctx.fillRect(px - 3, yb + 1 - Math.sin(u * Math.PI) * 3, 5, 2);
        }
      });
      // gold bead garland, swagged across each tier
      TREE_TIERS.forEach(([yb, half, h], ti) => {
        if (ti === TREE_TIERS.length - 1) return;
        const y0 = yb - h * 0.55, room = halfAt(yb, half, h, y0) * 0.95;
        ctx.fillStyle = "rgba(240, 200, 100, 0.85)";
        for (let u = 0; u <= 1.001; u += 1 / 16) {
          const px = lerp(-room, room, u), py = y0 + Math.sin(u * Math.PI) * 6 + (ti % 2 ? 1 : -1) * (u - 0.5) * 8;
          ctx.fillRect(px - 1, py - 1, 2, 2);
        }
      });
      // ornaments (with little caps) and candy canes
      for (const o of treeDeco.orn) {
        const rr = o.big ? 4.4 : 3.4;
        ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(o.x, o.y, rr, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.arc(o.x, o.y, rr, -0.4, Math.PI * 0.6); ctx.lineTo(o.x, o.y); ctx.fill();
        ctx.fillStyle = "#c9b27a"; ctx.fillRect(o.x - 1.2, o.y - rr - 1.6, 2.4, 1.8);
        ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fillRect(o.x - rr * 0.55, o.y - rr * 0.6, 1.6, 1.6);
      }
      for (const c of treeDeco.canes) {
        ctx.lineWidth = 2; ctx.lineCap = "butt";
        ctx.strokeStyle = "#f4f1ea"; ctx.beginPath(); ctx.moveTo(c.x, c.y + 8); ctx.lineTo(c.x, c.y); ctx.arc(c.x + 2.5, c.y, 2.5, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = "#d23a33"; ctx.fillRect(c.x - 1, c.y + 1.5, 2, 1.4); ctx.fillRect(c.x - 1, c.y + 5, 2, 1.4);
      }
      // strings of lights, slowly twinkling (no blinking on and off)
      let n = 0;
      TREE_TIERS.forEach(([yb, half, h], ti) => {
        const up = 9, room = halfAt(yb, half, h, yb - up) * 0.94;
        const count = Math.max(4, Math.round(room * 2 / 12));
        const pts = [];
        for (let i = 0; i <= count; i++) { const u = i / count; pts.push([lerp(-room, room, u), yb - up + Math.sin(u * Math.PI) * 6]); }
        ctx.strokeStyle = "rgba(10, 30, 22, 0.8)"; ctx.lineWidth = 1;
        ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke();
        pts.forEach(([px, py]) => {
          const col = LIGHT_COLORS[(n++) % LIGHT_COLORS.length];
          const b = 0.55 + 0.45 * Math.sin(t * 1.7 + n * 1.9 + ti * 0.7);
          ctx.fillStyle = `rgba(${col}, ${0.10 + 0.14 * b})`; ctx.fillRect(px - 6, py - 4, 12, 12);
          ctx.fillStyle = `rgba(${col}, ${0.25 + 0.2 * b})`; ctx.fillRect(px - 3.5, py - 1.5, 7, 7);
          ctx.fillStyle = `rgba(${col}, ${0.65 + 0.35 * b})`; ctx.fillRect(px - 2, py, 4, 4);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.35 * b})`; ctx.fillRect(px - 1, py + 0.5, 1.5, 1.5);
        });
      });
      // the star on top
      const sy = -183, pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
      band(ctx, 0, sy, 36 + pulse * 6, 36 + pulse * 6, "255, 220, 120", 0.28 + 0.1 * pulse);
      ctx.fillStyle = `rgba(255, 228, 150, ${0.35 + 0.25 * pulse})`;
      ctx.fillRect(-1, sy - 26 - pulse * 4, 2, 52 + pulse * 8);
      ctx.fillRect(-22 - pulse * 3, sy - 1, 44 + pulse * 6, 2);
      const star = (R, r0) => {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r0 : R; ctx.lineTo(Math.cos(a) * rr, sy + Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill();
      };
      ctx.fillStyle = "#e8a93a"; star(13, 5.5);
      ctx.fillStyle = "#ffd76a"; star(10, 4.3);
      ctx.fillStyle = "#fff3c4"; ctx.fillRect(-2, sy - 3, 4, 4);
      ctx.restore();
    }

    const CAROLERS = [
      { dx: -122, coat: "#2f4a7a", trim: "#f4f1ea", hat: "top", hatC: "#1d1b1e", hair: "#3a2a22", h: 1.0, lantern: true },
      { dx: -74, coat: "#8c2f3c", trim: "#f2c94c", hat: "bonnet", hatC: "#2f6b4a", hair: "#7a4a2a", h: 0.93 },
      { dx: -27, coat: "#3aa7a0", trim: "#f4f1ea", hat: "beanie", hatC: "#8a63d2", hair: "#c89a5a", h: 0.74 },
      { dx: 21, coat: "#b07a45", trim: "#d23a33", hat: "beanie", hatC: "#d23a33", hair: "#2a1d18", h: 1.05 },
      { dx: 70, coat: "#5b3f7a", trim: "#e8b84a", hat: "top", hatC: "#3a2a2a", hair: "#5a3a26", h: 1.02 },
      { dx: 118, coat: "#2f6b4a", trim: "#f4f1ea", hat: "muffs", hatC: "#e0a634", hair: "#c89a5a", h: 0.86 }
    ];
    const notes = [];
    let noteAt = 0;

    function drawCarolers(t, dt) {
      const { treeX, gy } = layout;
      const base = gy + 16, CS = 1.3;
      const verse = 0.5 + 0.5 * Math.sin(t * 0.55);            // they sing in phrases, with breaths between
      CAROLERS.forEach((c, i) => {
        const x = treeX + c.dx;
        const sway = Math.sin(t * 1.5 + i * 0.35) * 0.05;       // swaying together, a touch out of step
        const open = verse > 0.18 ? Math.max(0, Math.sin(t * 4.4 + i * 0.6)) * 0.7 + 0.3 : 0;
        const H2 = 40 * c.h;
        ctx.save();
        ctx.translate(x, base);
        ctx.scale(CS, CS);
        ctx.fillStyle = "rgba(60, 78, 110, 0.28)";
        ctx.beginPath(); ctx.ellipse(0, 1, 11, 2.4, 0, 0, 7); ctx.fill();
        ctx.rotate(sway);
        // boots and legs
        ctx.fillStyle = "#2b3550"; ctx.fillRect(-5, -8, 4, 8); ctx.fillRect(1, -8, 4, 8);
        ctx.fillStyle = "#1d1b1e"; ctx.fillRect(-6, -2, 5, 3); ctx.fillRect(1, -2, 5, 3);
        // long coat, flared
        const top = -H2 + 12;
        ctx.fillStyle = c.coat;
        ctx.beginPath(); ctx.moveTo(-7, top); ctx.lineTo(7, top); ctx.lineTo(10, -7); ctx.lineTo(-10, -7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(7, top); ctx.lineTo(10, -7); ctx.lineTo(0, -7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = c.trim; ctx.fillRect(-10, -9, 20, 2);
        // scarf
        ctx.fillStyle = c.trim; ctx.fillRect(-6, top - 1, 12, 3); ctx.fillRect(3, top + 1, 3, 7);
        // head
        const hy = top - 7;
        ctx.fillStyle = c.hair; ctx.beginPath(); ctx.arc(0, hy - 0.5, 6.2, 0, 7); ctx.fill();
        ctx.fillStyle = C.skin; ctx.beginPath(); ctx.arc(0, hy + 0.5, 5.4, 0, 7); ctx.fill();
        ctx.fillStyle = "#1a1010";
        ctx.fillRect(-2.6, hy - 1, 1.4, 1.4); ctx.fillRect(1.2, hy - 1, 1.4, 1.4);
        ctx.fillStyle = "rgba(230, 120, 120, 0.6)"; ctx.fillRect(-4.2, hy + 1, 1.6, 1.2); ctx.fillRect(2.6, hy + 1, 1.6, 1.2);
        // singing mouth
        const mh = follow("mouth" + i, open, 18);
        ctx.fillStyle = "#5a1f22";
        ctx.beginPath(); ctx.ellipse(0, hy + 3, 1.3 + mh * 0.3, 0.5 + mh * 1.5, 0, 0, 7); ctx.fill();
        // hats
        ctx.fillStyle = c.hatC;
        if (c.hat === "top") {
          ctx.fillRect(-7.5, hy - 5.5, 15, 2.2); ctx.fillRect(-4.5, hy - 15, 9, 10);
          ctx.fillStyle = "#a8302c"; ctx.fillRect(-4.5, hy - 7.5, 9, 1.6);
        } else if (c.hat === "bonnet") {
          ctx.beginPath(); ctx.arc(0, hy - 2.2, 7, Math.PI, 0); ctx.fill(); ctx.fillRect(-7, hy - 2.4, 2.2, 6); ctx.fillRect(4.8, hy - 2.4, 2.2, 6);
          ctx.fillStyle = c.trim; ctx.fillRect(-1, hy + 3.6, 2, 3);
        } else if (c.hat === "beanie") {
          ctx.beginPath(); ctx.arc(0, hy - 1.5, 5.8, Math.PI, 0); ctx.fill();
          ctx.fillStyle = "#f4f1ea"; ctx.fillRect(-6, hy - 2.5, 12, 2.4);
          ctx.beginPath(); ctx.arc(0, hy - 8.5, 2.2, 0, 7); ctx.fill();
        } else {
          ctx.strokeStyle = "#6a4a2a"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(0, hy, 6.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          ctx.fillStyle = c.hatC; ctx.fillRect(-7.5, hy - 1, 3.2, 4); ctx.fillRect(4.3, hy - 1, 3.2, 4);
        }
        // open sheet music held up in both mittens (the lantern carrier holds it in one)
        const sy2 = top + 6;
        ctx.save(); ctx.translate(0, sy2); ctx.rotate(-0.06);
        ctx.fillStyle = "#3a2a22"; ctx.fillRect(-8, -1, 16, 7);                       // the folder's dark back
        ctx.fillStyle = "#f6f1e2";
        ctx.beginPath(); ctx.moveTo(-7.5, -5); ctx.lineTo(-0.4, -4); ctx.lineTo(-0.4, 5); ctx.lineTo(-7.5, 4.5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(7.5, -5); ctx.lineTo(0.4, -4); ctx.lineTo(0.4, 5); ctx.lineTo(7.5, 4.5); ctx.fill();
        ctx.fillStyle = "rgba(60, 60, 80, 0.55)";                                      // staff lines
        for (let k = 0; k < 3; k++) { ctx.fillRect(-6.5, -2.6 + k * 2.4, 5.4, 0.5); ctx.fillRect(1.1, -2.6 + k * 2.4, 5.4, 0.5); }
        ctx.fillStyle = "#1d1b1e";                                                     // a few notes
        for (const [nx, ny] of [[-5.5, -2.3], [-3.2, -0.6], [2.2, -1.8], [4.6, 0.4]]) ctx.fillRect(nx, ny, 1.2, 1.2);
        ctx.restore();
        ctx.fillStyle = c.coat;
        ctx.fillRect(-9, top + 1, 3, 7); ctx.fillRect(6, top + 1, 3, 7);
        if (c.lantern) ctx.fillRect(-12, top + 2, 4, 5);
        ctx.fillStyle = c.trim === "#f4f1ea" ? "#d23a33" : c.trim;                   // mittens
        ctx.fillRect(-9.5, sy2 - 1, 3, 3); ctx.fillRect(6.5, sy2 - 1, 3, 3);
        ctx.restore();
        if (c.lantern) {
          // a lantern on a short pole, held out to the side
          const lx = x - 15 * CS + Math.sin(t * 1.5) * 1.5, ly = base + (top + 14) * CS;
          band(ctx, lx, ly, 30, 30, "255, 200, 110", 0.22 + 0.04 * Math.sin(t * 7.3) * Math.sin(t * 3.1));
          ctx.fillStyle = "#2b2f3a"; ctx.fillRect(lx - 1, ly - 15, 2, 9); ctx.fillRect(lx - 5, ly - 7, 10, 2); ctx.fillRect(lx - 5, ly + 6, 10, 2);
          ctx.fillStyle = C.glow; ctx.fillRect(lx - 4, ly - 5, 8, 11);
          ctx.fillStyle = "#fff3c4"; ctx.fillRect(lx - 1.5, ly - 1, 3, 4);
        }
        // music notes drift up while they sing
        if (open > 0 && t > noteAt && Math.random() < 0.3) {
          noteAt = t + 0.6 + Math.random() * 0.6;
          notes.push({ x: x + 6, y: base + (hy + 2) * CS, age: 0, life: 3.8, kind: Math.random() < 0.5 ? 1 : 2, drift: Math.sign(c.dx) * (14 + Math.random() * 12) });
        }
      });
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.age += dt;
        if (n.age > n.life) { notes.splice(i, 1); continue; }
        const q = n.age / n.life;
        const nx = n.x + n.drift * q * 6 + Math.sin(n.age * 2.2) * 6, ny = n.y - 14 - q * 90;
        const a = Math.min(1, q * 4) * Math.min(1, (1 - q) * 2.5);
        ctx.save(); ctx.translate(nx, ny); ctx.scale(1.5, 1.5);
        ctx.fillStyle = `rgba(255, 244, 208, ${0.95 * a})`;
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 1.9, -0.4, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(2.2, 0); ctx.lineTo(2.2, -10);
        if (n.kind === 2) { ctx.lineTo(11, -12); ctx.lineTo(11, -2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(9, -2, 2.6, 1.9, -0.4, 0, 7); ctx.fill(); }
        else { ctx.quadraticCurveTo(7, -7, 6, -3); ctx.stroke(); }
        ctx.restore();
      }
    }

    function drawShootingStar(p) {
      if (p <= 0 || p >= 1) return;
      const x0 = W * 0.62, y0 = 30, x1 = W * 0.38, y1 = 110;
      const hx = lerp(x0, x1, p), hy = lerp(y0, y1, p);
      const tail = 0.18;
      const tx = lerp(x0, x1, Math.max(0, p - tail)), ty = lerp(y0, y1, Math.max(0, p - tail));
      const a = Math.sin(p * Math.PI);
      const g = ctx.createLinearGradient(tx, ty, hx, hy);
      g.addColorStop(0, "rgba(255, 255, 255, 0)");
      g.addColorStop(1, `rgba(255, 245, 220, ${a})`);
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
    }

    function shadow(x, w, height) {
      // soft shadow on the snow that shrinks as things leave the ground
      const a = clamp(1 - height / 120, 0, 1);
      if (a <= 0) return;
      ctx.fillStyle = `rgba(60, 78, 110, ${0.28 * a})`;
      ctx.beginPath(); ctx.ellipse(x, layout.gy + 3, w * (0.6 + 0.4 * a), 4 * a + 1, 0, 0, 7); ctx.fill();
    }

    // ---------- characters ----------
    function drawReindeer(x, y, o) {
      // o: { gallop: phase or null, graze: 0..1, nose: bool, hop: px, tilt }
      ctx.save();
      ctx.translate(x, y - (o.hop || 0));
      if (o.tilt) ctx.rotate(o.tilt);
      ctx.scale(S, S);
      const amp = o.amp == null ? 1 : o.amp;
      const legSwing = Math.sin(o.gallop || 0) * amp;
      const leg = (lx, phase, dark) => {
        const a = Math.sin((o.gallop || 0) + phase) * 0.5 * amp;
        ctx.save();
        ctx.translate(lx, -24);
        ctx.rotate(a);
        ctx.fillStyle = dark ? C.deerDark : C.deer;
        ctx.fillRect(-2.5, 0, 5, 22);
        ctx.fillStyle = "#2a1a12";
        ctx.fillRect(-3, 20, 6, 4);
        ctx.restore();
      };
      leg(-14, Math.PI, true); leg(12, 0, true);
      // body
      ctx.fillStyle = C.deer;
      ctx.beginPath(); ctx.ellipse(0, -30, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.belly;
      ctx.beginPath(); ctx.ellipse(2, -24, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      // tail
      ctx.fillStyle = C.fur;
      ctx.beginPath(); ctx.ellipse(-22, -36, 4, 3, -0.6, 0, Math.PI * 2); ctx.fill();
      leg(-10, 0, false); leg(16, Math.PI, false);
      // neck + head (graze tilts it down)
      const g = o.graze || 0;
      ctx.save();
      ctx.translate(16, -36);
      ctx.rotate(lerp(-0.25, 1.75, g) + legSwing * 0.05);
      ctx.fillStyle = C.deer;
      ctx.fillRect(-4, -18, 9, 20);
      // head
      ctx.translate(2, -18);
      ctx.rotate(lerp(0.35, -0.2, g) + (g > 0.9 ? Math.sin(o.time * 14) * 0.08 : 0));
      ctx.beginPath(); ctx.ellipse(6, 0, 9, 5.5, 0.15, 0, Math.PI * 2); ctx.fill();
      // ear
      ctx.fillStyle = C.deerDark;
      ctx.beginPath(); ctx.ellipse(-2, -5, 4, 2, -0.8, 0, Math.PI * 2); ctx.fill();
      // antlers
      ctx.strokeStyle = C.antler; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -4); ctx.lineTo(-4, -16); ctx.moveTo(-2, -10); ctx.lineTo(-9, -13);
      ctx.moveTo(-3, -14); ctx.lineTo(0, -19);
      ctx.moveTo(3, -4); ctx.lineTo(4, -15); ctx.moveTo(3.6, -10); ctx.lineTo(9, -14);
      ctx.stroke();
      // eye
      ctx.fillStyle = "#1a1010";
      ctx.beginPath(); ctx.arc(7, -1.5, 1.2, 0, 7); ctx.fill();
      // nose
      if (o.nose) {
        const pulse = 0.7 + 0.3 * Math.sin(o.time * 4);
        band(ctx, 15, 1, 10, 10, "255, 60, 50", 0.6 * pulse);
        ctx.fillStyle = "#ff3b30";
      } else {
        ctx.fillStyle = "#2a1a12";
      }
      ctx.beginPath(); ctx.arc(14.5, 1, 2.6, 0, 7); ctx.fill();
      ctx.restore();
      // harness
      ctx.fillStyle = C.sleigh;
      ctx.fillRect(-6, -41, 6, 22);
      ctx.fillStyle = C.gold;
      ctx.beginPath(); ctx.arc(-3, -21, 2.5, 0, 7); ctx.fill();
      ctx.restore();
    }

    // Santa's upper body, drawn with his hips at (0, -14).
    function drawSantaTop(o) {
      // sack on his back
      if (o.sack > 0.02) {
        const r = 8 + 9 * o.sack;
        ctx.fillStyle = C.sack;
        ctx.beginPath(); ctx.ellipse(-10, -30, r * 0.8, r, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = C.gold;
        ctx.fillRect(-8, -30 - r, 4, 4);
      }
      // body
      ctx.fillStyle = C.suit;
      ctx.beginPath(); ctx.ellipse(0, -24, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.fur;
      ctx.fillRect(-1.5, -36, 3, 24);
      ctx.fillRect(-11, -15, 22, 4);
      ctx.fillStyle = C.belt;
      ctx.fillRect(-11, -24, 22, 4);
      ctx.fillStyle = C.gold;
      ctx.fillRect(-3, -25, 6, 6);
      // head and hat, one piece with the body so they always move together
      ctx.fillStyle = C.skin;
      ctx.beginPath(); ctx.arc(0, -42, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.fur;
      ctx.beginPath(); ctx.ellipse(2, -37.5, 7, 6, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#1a1010";
      ctx.beginPath(); ctx.arc(3.5, -44, 1, 0, 7); ctx.fill();
      ctx.fillStyle = C.suit;
      ctx.beginPath(); ctx.moveTo(-7, -47); ctx.quadraticCurveTo(0, -61, 10, -55); ctx.lineTo(6, -47); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.fur;
      ctx.fillRect(-8, -49, 16, 4);
      ctx.beginPath(); ctx.arc(11, -55, 3, 0, 7); ctx.fill();
      // front arm (shoulder at 6, -32)
      ctx.save();
      ctx.translate(6, -32);
      ctx.rotate(o.arm);
      ctx.fillStyle = C.suit;
      ctx.fillRect(-2.5, 0, 5, 13);
      ctx.fillStyle = C.fur;
      ctx.beginPath(); ctx.arc(0, 15, 3, 0, 7); ctx.fill();
      ctx.restore();
    }

    // Santa standing or walking with his feet on the ground at (x, y).
    // o: walk (stride phase), crouch 0..1, tuck 0..1 (mid-jump), arm angle, face, sack
    function drawSantaFull(x, y, o) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale((o.face == null ? 1 : o.face) * S, S);
      const stride = o.stride || 0;
      const step = Math.sin(o.walk || 0) * stride;
      const rise = Math.abs(Math.cos(o.walk || 0)) * 1.5 * stride;
      const crouch = o.crouch || 0, tuck = o.tuck || 0;
      const hipY = -14 + crouch * 5 - rise + tuck * 3;
      const footY = -tuck * 7;
      // legs: hip to boot; feet stay planted, the body moves over them
      ctx.strokeStyle = C.suit; ctx.lineWidth = 6; ctx.lineCap = "butt";
      for (const k of [-1, 1]) {
        const fx = k * 3 + step * 4 * k + crouch * k * 3 + tuck * 3;
        ctx.beginPath(); ctx.moveTo(k * 3, hipY); ctx.lineTo(fx, footY - 4); ctx.stroke();
        ctx.fillStyle = C.boot;
        ctx.fillRect(fx - 3.5, footY - 5, 9, 5);
      }
      ctx.translate(0, hipY + 14);
      drawSantaTop(o);
      ctx.restore();
    }

    // Santa sitting in the sleigh (sleigh coordinates, already scaled).
    function drawSantaSeated(o) {
      ctx.save();
      ctx.translate(26, -20);           // hips on the seat
      ctx.rotate(o.lean || 0);           // leans back on takeoff, forward on landing
      ctx.translate(0, 14);
      drawSantaTop(o);
      ctx.restore();
    }

    function drawSleigh(x, y, o) {
      // x,y = rear bottom of runners. o: { seated: bool, sack: 0..1, wave }
      ctx.save();
      ctx.translate(x, y);
      if (o.tilt) ctx.rotate(o.tilt);
      ctx.scale(S, S);
      // seated santa behind the front panel
      if (o.seated) {
        // hands forward on the reins, or waving
        const w = o.waveAmt || 0;
        const arm = lerp(-1.1, -2.4, w) + Math.sin(o.time * 12) * 0.35 * w + Math.sin(o.time * 3) * 0.05;
        drawSantaSeated({ arm, sack: 0, lean: o.lean || 0 });
        void o.wave;
      }
      if (o.sack > 0.02) {
        const r = 10 + 8 * o.sack;
        ctx.fillStyle = C.sack;
        ctx.beginPath(); ctx.ellipse(12, -30, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      }
      // body
      ctx.fillStyle = C.sleigh;
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.quadraticCurveTo(-6, -36, -4, -22);
      ctx.lineTo(4, -10);
      ctx.lineTo(62, -10);
      ctx.quadraticCurveTo(76, -12, 78, -28);
      ctx.quadraticCurveTo(80, -38, 88, -36);
      ctx.lineTo(84, -30);
      ctx.quadraticCurveTo(70, -22, 52, -22);
      ctx.lineTo(18, -22);
      ctx.lineTo(14, -36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.sleighDark;
      ctx.fillRect(6, -16, 58, 3);
      // gold trim
      ctx.strokeStyle = C.gold; ctx.lineWidth = 2.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-2, -34); ctx.quadraticCurveTo(-6, -24, 4, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(84, -32); ctx.quadraticCurveTo(76, -20, 62, -12); ctx.stroke();
      // runners
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, 0); ctx.lineTo(82, 0); ctx.quadraticCurveTo(96, 0, 96, -10); ctx.quadraticCurveTo(96, -16, 90, -15);
      ctx.moveTo(14, -10); ctx.lineTo(12, 0); ctx.moveTo(60, -10); ctx.lineTo(62, 0);
      ctx.stroke();
      ctx.restore();
    }

    function drawPresent(x, y, size, color, ribbon, scale) {
      if (scale <= 0) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;
      ctx.fillRect(-size / 2, -size, size, size);
      ctx.fillStyle = ribbon;
      ctx.fillRect(-2, -size, 4, size);
      ctx.fillRect(-size / 2, -size * 0.55, size, 3);
      ctx.beginPath(); ctx.ellipse(-4, -size - 2, 4, 2.5, -0.5, 0, 7); ctx.ellipse(4, -size - 2, 4, 2.5, 0.5, 0, 7); ctx.fill();
      ctx.restore();
    }

    // ---------- particles ----------
    function emit(p) { particles.push(p); }
    function stepParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        if (p.kind === "smoke") {   // carried by the same breeze that tilts the snow
          const w = window.QuietWind ? window.QuietWind.at(now) : 0.4;
          p.vx += (8 + w * 48 - p.vx) * Math.min(1, dt * 0.7);
          p.vy += (-14 + w * 4 - p.vy) * Math.min(1, dt * 0.5);
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
      }
    }
    function drawParticles() {
      for (const p of particles) {
        const a = clamp(p.life / p.max, 0, 1);
        if (p.kind === "spark") {
          ctx.fillStyle = `rgba(255, 220, 120, ${a})`;
          const z = 2 + 2 * a; ctx.fillRect(p.x - z / 2, p.y - z / 2, z, z);
        } else if (p.kind === "smoke") {
          ctx.fillStyle = `rgba(200, 208, 222, ${0.1 * a})`;
          const z = (p.r + (1 - a) * 12) * 1.6; ctx.fillRect(Math.round(p.x - z / 2), Math.round(p.y - z / 2), z, z);
        } else {
          ctx.fillStyle = `rgba(235, 242, 250, ${a})`;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
      }
    }

    // ---------- story ----------
    // Where the sleigh parks: runners along the left slope of the cabin roof, nose up toward the ridge.
    // The reindeer stay in the air in front of it, hovering.
    function roofPark() {
      const { cabin, gy } = layout, top = gy - cabin.h;
      return { x: cabin.x - 15, y: top + 3, tilt: -Math.atan2(54, cabin.w / 2 + 16) };
    }
    // where the two reindeer hover while the sleigh is parked: level, to the right of the chimney
    function hoverSpots() {
      const { cabin, gy } = layout, top = gy - cabin.h;
      const x1 = Math.min(cabin.x + cabin.w + 48, W - 75 - 82 * S);   // narrow windows: keep the lead reindeer on screen
      const up = (cabin.x + cabin.w + 48 - x1) * 0.7;              // ...and lift them clear of the chimney
      return [{ x: x1, y: top - 70 - up }, { x: x1 + 82 * S, y: top - 80 - up }];
    }
    function sleighPose(t) {
      if (t < 0) return null;
      const { gy } = layout, park = roofPark();
      if (t < 7) {                     // fly in high, come to a stop just above the roof, then settle down onto it
        const p = easeOut(t / 7);
        const x = lerp(-420, park.x, p);
        const above = park.y - 95;
        // stays up high until the whole team has passed over the big tree, then glides down
        const clear = layout.treeX + 125;
        const h = 1 - easeInOut(clamp((x - clear) / (park.x - clear), 0, 1));
        const settle = easeInOut(seg(t, 5.6, 7));
        const y = above - (above - (gy - 250)) * h + Math.sin(t * 5) * 4 * h + 95 * settle;
        const flare = easeInOut(seg(t, 5.4, 6.9));
        return { x, y, flying: true, moving: true, roof: true, hover: easeInOut(seg(t, 4.8, 6.8)),
                 tilt: 0.22 * Math.sin(h * Math.PI) * (1 - flare) + park.tilt * flare };
      }
      if (t < 21) return { x: park.x, y: park.y, flying: false, moving: false, roof: true, hover: 1, tilt: park.tilt };
      if (t < 28.5) {                  // lift off the roof
        const p = (t - 21) / 7.5;
        const x = lerp(park.x, W + 420, Math.pow(p, 1.7));
        const lift = easeInOut(seg(t, 21.2, 26));
        const y = park.y - lift * 200 + Math.sin(t * 4) * 4 * lift * lift;
        const tilt = lerp(park.tilt, -0.28 * Math.sin(lift * Math.PI), easeInOut(seg(t, 21.4, 23.6)));
        return { x, y, flying: true, moving: true, roof: true, hover: 1 - easeInOut(seg(t, 21, 22.6)), tilt };
      }
      return null;
    }

    // now: seconds since the page opened. st: seconds since Santa was called, or null.
    function draw(now, st, dt) {
      curDt = dt;
      const t = st == null ? -999 : st;
      const { gy, cabin, landX, trees } = layout;
      ctx.setTransform(dpr * K, 0, 0, dpr * K, 0, 0);
      ctx.clearRect(0, 0, W, H);

      drawMountains();
      drawHills();
      drawSledHill();
      for (const tr of trees) drawPine(tr.x, gy + 4 - hillLift(tr.x), tr.s);
      drawOwl();
      drawSledders();
      drawBigTree(layout.treeX, gy + 2, now);
      const doorOpen = easeInOut(seg(t, 12.0, 12.5)) - easeInOut(seg(t, 17.2, 17.7));   // he lets himself out, and back in
      const kidWave = seg(t, 15.0, 15.5) - seg(t, 24, 24.6);
      // late at night the cabin's lights go off one by one; Santa landing in the fireplace wakes someone up
      const hr = clockHour();
      const wake = seg(t, 10.6, 11.2) - seg(t, 24, 26);
      const lightsFor = (offAt) => (hr >= 6 && hr < offAt) ? 1 : 0;
      const L = {
        left: Math.max(follow("lw", lightsFor(22.5), 1.5), wake * 0.9),
        eaves: follow("le", lightsFor(23.25), 1.5),
        right: Math.max(follow("rw", lightsFor(24), 1.5), wake)
      };
      drawCabin(now, seg(t, 10.6, 11.5) - seg(t, 18, 20), doorOpen, Math.max(kidWave, 0) * Math.max(L.left, 0.6), L);
      // a shooting star now and then, at random, but only once it's dark
      if (now > starAt) { if (daylight() < 0.1) starP = 0; starAt = now + 30 + rng() * 60; }
      if (starP >= 0) { starP += dt / 1.1; drawShootingStar(starP); if (starP >= 1) starP = -1; }
      drawLamp(layout.lampX, gy + 2, now);
      drawAngels();
      drawMenorah(layout.treeX - 205, gy + 2, now);
      drawSnowmanStack(layout.snowmanX, gy + 2, now);
      for (const k of [...kids].sort((a, b) => a.y - b.y)) drawKid(k);
      drawDog();
      drawBalls();
      drawCarolers(now, dt);

      // chimney smoke
      const inChimney = t > 9.3 && t < 19;   // no smoke while Santa is in the chimney
      if (!inChimney && Math.random() < dt * 5) emit({ kind: "smoke", x: cabin.x + cabin.w - 31, y: gy - cabin.h - 60, vx: 5 + Math.random() * 8, vy: -16, r: 3 + Math.random() * 3, life: 4.5, max: 4.5 });

      // presents by the door
      const doorX = cabin.x + cabin.w / 2;
      const fadeOut = 1 - seg(t, 33, 35.5);
      const pop = (at) => Math.min(easeOut(seg(t, at, at + 0.35)) * (1 + 0.25 * Math.sin(seg(t, at, at + 0.35) * Math.PI)), 1.2) * fadeOut;
      drawPresent(doorX - 58, gy + 2, 18, "#2f8f5b", "#f2c94c", pop(13.9));
      drawPresent(doorX - 78, gy + 3, 14, "#3d6fd1", "#f4f1ea", pop(14.4));
      drawPresent(doorX - 66, gy - 16, 11, "#e0a634", "#d23a33", pop(14.9));

      // a few footprints from the door (they fill back in before the next visit)
      {
        const reach = t < 12.6 ? 0 : t < 13.4 ? easeInOut(seg(t, 12.6, 13.4)) : 1;
        const fade = 1 - seg(t, 31, 34);
        if (reach > 0 && fade > 0) {
          ctx.fillStyle = `rgba(120, 138, 168, ${0.35 * fade})`;
          for (let fx = doorX - 4, i = 0; fx > lerp(doorX - 4, doorX - 34, reach); fx -= 11, i++) {
            ctx.beginPath(); ctx.ellipse(fx, gy + 9 + (i % 2) * 3, 3.2, 1.3, 0, 0, 7); ctx.fill();
          }
        }
      }

      const santaBehind = (t >= 8.3 && t < 8.45) || (t > 19.3 && t < 19.45);   // still partly inside the sleigh
      // Santa on foot: hop out onto the ridge, onto the chimney, squeeze down it; come out the front door,
      // set down presents, wave, go back in; pop up out of the chimney and hop back into the sleigh.
      // Each moment sets targets; follow() eases arms, turning, crouching and stride between them.
      const drawSantaOnFoot = () => {
      const top = gy - cabin.h;
      const park = roofPark(), cs = Math.cos(park.tilt), sn = Math.sin(park.tilt);
      const seat = { x: park.x + 26 * S * cs + 6 * S * sn, y: park.y + 26 * S * sn - 6 * S * cs };   // his feet when seated
      const ridge = { x: cabin.x + cabin.w / 2 + 6, y: top - 47 };
      const rim = { x: cabin.x + cabin.w - 31, y: top - 59 };
      const front = gy + 8, doorStop = doorX - 32;
      const onFoot = (t >= 8.3 && t < 10.75) || (t >= 12.15 && t < 17.25) || (t >= 17.7 && t < 19.45);
      if (onFoot) {
        let x = rim.x, y = rim.y, tuck = 0, sink = 0;
        let arm = 0.3, wave = 0, crouch = 0, walking = 0, face = 1;
        const jump = (p, x0, y0, x1, y1, hgt) => {
          const e = easeInOut(p);
          x = lerp(x0, x1, e);
          y = lerp(y0, y1, e) - Math.sin(p * Math.PI) * (hgt || 24);
          tuck = Math.sin(p * Math.PI);
          arm = -2.2;
        };
        if (t < 8.8) jump(seg(t, 8.3, 8.8), seat.x, seat.y, ridge.x, ridge.y);              // out of the sleigh onto the ridge
        else if (t < 9.0) { x = ridge.x; y = ridge.y; crouch = 0.6 * Math.sin(seg(t, 8.8, 9.0) * Math.PI); }
        else if (t < 9.45) jump(seg(t, 9.0, 9.45), ridge.x, ridge.y, rim.x, rim.y, 18);       // onto the chimney
        else if (t < 9.8) { arm = -2.3 + Math.sin(t * 30) * 0.25; crouch = 0.2; }            // wiggle: a tight squeeze
        else if (t < 10.75) { sink = easeInOut(seg(t, 9.8, 10.75)); arm = -2.4; }                // down he goes
        else if (t < 13.0) {                                                                  // out the front door
          face = -1; walking = 1;
          const p = easeInOut(seg(t, 12.15, 13.0));
          x = lerp(doorX, doorStop, p); y = lerp(gy + 1, front, p);
        }
        else if (t < 15.0) {
          face = -1; x = doorStop; y = front;
          const k = Math.max(0, Math.sin(seg(t, 13.6, 15.0) * Math.PI * 3)) * (t > 13.6 ? 1 : 0);
          crouch = k; arm = 0.3 + k * 0.9;                                                    // set down the presents
        }
        else if (t < 16.4) { x = doorStop; y = front; face = 1; if (t > 15.2 && t < 16.2) { arm = -2.3; wave = 1; } }   // wave at the kid in the window
        else {                                                                                // back inside
          walking = 1; face = 1;
          const p = easeInOut(seg(t, 16.4, 17.2));
          x = lerp(doorStop, doorX, p); y = lerp(front, gy + 1, p);
        }
        if (t >= 17.7) {                                                                       // up the chimney and back to the sleigh
          x = rim.x; y = rim.y; face = -1; walking = 0; crouch = 0; wave = 0;
          if (t < 18.5) { sink = 1 - easeOut(seg(t, 17.7, 18.5)); arm = -2.4; }
          else if (t < 18.75) { crouch = 0.5 * Math.sin(seg(t, 18.5, 18.75) * Math.PI); arm = 0.3; }
          else if (t < 19.05) jump(seg(t, 18.75, 19.05), rim.x, rim.y, ridge.x, ridge.y, 16);
          else { const p = seg(t, 19.05, 19.45); jump(p, ridge.x, ridge.y, seat.x, seat.y, 20); face = p < 0.4 ? -1 : 1; arm = lerp(-2.2, -1.1, p); }
        }

        const o = {
          walk: t * 9,
          stride: follow("stride", walking, 8),
          face: follow("face", face, 14),
          crouch: follow("crouch", crouch, 16),
          tuck,
          sack: sackLeft
        };
        const waveAmt = follow("wave", wave, 10);
        o.arm = follow("arm", arm - Math.sin(o.walk) * 0.45 * o.stride * (1 - waveAmt), 14) + Math.sin(t * 13) * 0.35 * waveAmt;
        const outside = t >= 12.15 && t < 17.25;
        if (outside) {
          shadow(x, 12 * S, front - y);
          drawSantaFull(x, y, o);
        } else {
          // in the chimney: only what's above the rim shows, with the snowy lip in front of him
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, W, rim.y + 2); ctx.clip();
          drawSantaFull(x, y + sink * 75, o);
          ctx.restore();
          if (sink > 0 || (t > 9.45 && t < 18.75)) { ctx.fillStyle = C.snowLight; ctx.fillRect(cabin.x + cabin.w - 43, top - 57, 24, 3); }
        }
        if ((Math.abs(t - 9.8) < 0.04 || Math.abs(t - 18.1) < 0.04) && Math.random() < 0.5)
          for (let k = 0; k < 4; k++) emit({ kind: "snow", x: rim.x + (Math.random() - 0.5) * 20, y: rim.y, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 40, g: 180, life: 0.8, max: 0.8 });
      } else {
        // keep the smoothed values ready for his next hop out
        follow("face", 1, 9); follow("stride", 0, 8); follow("crouch", 0, 16); follow("arm", -1.1, 14); follow("wave", 0, 10);
      }
    };

      const sp = sleighPose(t);
      const sackLeft = 1 - seg(t, 13.6, 15.0);
      if (sp) {
        const gallop = t * 14;
        const gAmp = follow("gallop", sp.moving ? 1 : 0.3, 5);   // legs paddle gently while they hover
        const above = layout.gy - sp.y;
        const shade = above + (sp.roof ? 60 : 0);                // over the roof: no shadow on the snow
        shadow(sp.x + 45 * S, 55 * S, shade);
        shadow(sp.x + 150 * S, 26 * S, shade);
        shadow(sp.x + 232 * S, 26 * S, shade);
        // idle reindeer life
        const idle = !sp.moving && !sp.roof;
        const graze2 = follow("graze", idle ? clamp(Math.sin((t - 8.2) * 0.75) * 2 + 0.6, 0, 1) : 0, 6);
        const hop1 = idle ? Math.max(0, Math.sin(clamp((t - 11) * Math.PI / 0.6, 0, Math.PI))) * 10 + Math.max(0, Math.sin(clamp((t - 16) * Math.PI / 0.6, 0, Math.PI))) * 10 : 0;
        const dx1 = sp.x + 150 * S, dx2 = sp.x + 232 * S;
        if (idle && (Math.abs(t - 11.6) < 0.05 || Math.abs(t - 16.6) < 0.05)) for (let k = 0; k < 8; k++) emit({ kind: "snow", x: dx1 + (Math.random() - 0.5) * 40, y: gy - 2, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 50, g: 200, life: 0.7, max: 0.7 });
        if (graze2 > 0.95 && Math.random() < dt * 6) emit({ kind: "snow", x: dx2 + 40 * S, y: gy - 2, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 20, g: 150, life: 0.5, max: 0.5 });
        // The team hangs off the sleigh: positions follow the sleigh's tilt, and the reins
        // run from the sleigh to each harness, so nobody comes unhitched in a climb or dive.
        const cs = Math.cos(sp.tilt), sn = Math.sin(sp.tilt);
        // while the sleigh sits on the roof the team hovers level in front of it, clear of the chimney
        const hv = sp.hover || 0, rt = sp.tilt * (1 - hv), rc = Math.cos(rt), rs = Math.sin(rt);
        const along = (off, hx, hy) => ({ x: lerp(sp.x + off * cs, hx, hv), y: lerp(sp.y + off * sn, hy, hv) });
        const localT = (c, s2) => (o, lx, ly, hop) => ({ x: o.x + lx * c - ly * s2, y: o.y - hop + lx * s2 + ly * c });
        const local = localT(cs, sn), localR = localT(rc, rs);
        const air = clamp(above / 40, 0, 1);                       // flying bob fades in, no snap
        const hov = sp.roof ? hoverSpots() : null;
        const d1 = along(150 * S, hov ? hov[0].x : 0, hov ? hov[0].y : 0), d2 = along(232 * S, hov ? hov[1].x : 0, hov ? hov[1].y : 0);
        const hopA = hop1 + Math.sin(t * 7 + 1) * 3 * air, hopB = Math.sin(t * 7) * 3 * air;
        const front = local(sp, 86 * S, -30 * S, 0);                // sleigh's hitch point
        const h1 = localR(d1, -3 * S, -36 * S, hopA), h1b = localR(d1, 16 * S, -34 * S, hopA);
        const h2 = localR(d2, -3 * S, -36 * S, hopB);
        ctx.strokeStyle = "rgba(232, 184, 74, 0.85)"; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(front.x, front.y);
        ctx.quadraticCurveTo((front.x + h1.x) / 2, Math.max(front.y, h1.y) + 6, h1.x, h1.y);
        ctx.moveTo(h1b.x, h1b.y);
        ctx.quadraticCurveTo((h1b.x + h2.x) / 2, Math.max(h1b.y, h2.y) + 5, h2.x, h2.y);
        ctx.stroke();
        drawReindeer(d1.x, d1.y, { gallop: gallop + 1.3, amp: gAmp, time: t, hop: hopA, tilt: rt });
        drawReindeer(d2.x, d2.y, { gallop, amp: gAmp, nose: true, graze: graze2, time: t, hop: hopB, tilt: rt });
        const seated = t < 8.3 || t >= 19.45;
        const waving = 0;
        const waveAmt = follow("seatWave", t > 19.7 && t < 21.3 ? 1 : 0, 7);
        const lean = -0.18 * Math.sin(Math.PI * seg(t, 21.1, 22.9)) + 0.12 * Math.sin(Math.PI * seg(t, 6.2, 7.4));
        if (santaBehind) drawSantaOnFoot();
        drawSleigh(sp.x, sp.y, { seated, sack: seated ? sackLeft : 0, time: t, wave: waving, waveAmt, tilt: sp.tilt, lean });
        if (sp.flying && sp.moving && t > 0.3 && !(t > 6.4 && t < 21.4) && Math.random() < dt * 40) {
          emit({ kind: "spark", x: sp.x + Math.random() * 20, y: sp.y - Math.random() * 10, vx: -20 - Math.random() * 20, vy: 10 + Math.random() * 20, life: 1.4, max: 1.4 });
        }
        if (!sp.flying && sp.moving && Math.random() < dt * 30) {
          emit({ kind: "snow", x: sp.x, y: sp.y - 2, vx: -30 - Math.random() * 40, vy: -40 - Math.random() * 40, g: 160, life: 0.8, max: 0.8 });
        }
        if (t > 6.6 && t < 7.4 && Math.random() < dt * 60) {          // snow kicked off the roof as the runners touch down
          emit({ kind: "snow", x: sp.x + 30 + Math.random() * 50, y: sp.y - 22 - Math.random() * 20, vx: 20 + Math.random() * 60, vy: -50 - Math.random() * 60, g: 200, life: 0.9, max: 0.9 });
        }
      }

      if (!santaBehind) drawSantaOnFoot();

      stepParticles(dt);
      drawParticles();
    }

    // ---------- kids (never loops: they pick what to do at random) ----------
    const KS = 0.95;                                   // kid size, relative to the scene
    const KID_LOOKS = [
      { coat: "#e8833a", hat: "#d23a33", scarf: "#f2c94c" },
      { coat: "#3aa7a0", hat: "#f2c94c", scarf: "#d23a33" },
      { coat: "#8a63d2", hat: "#3d6fd1", scarf: "#f4f1ea" }
    ];
    let rng = Math.random;
    const kids = [];
    const balls = [];      // snowballs in the air
    const angels = [];     // snow angel prints
    const snowman = { b: 0, m: 0, h: 0, acc: 0, rolling: null };
    let starAt = 25, starP = -1;

    function setupKids(seed) {
      rng = seed != null ? rand((seed * 48271) % 2147483646 + 1) : Math.random;
      if (seed != null) for (let i = 0; i < 4; i++) rng();
      kids.length = 0; balls.length = 0; angels.length = 0;
      setupCritters();
      setupSledders();
      const sx = layout.snowmanX;
      const built = rng() < 0.5;
      Object.assign(snowman, built ? { b: 19, m: 14, h: 10, acc: 1 } : { b: 0, m: 0, h: 0, acc: 0 }, { rolling: null });
      for (let i = 0; i < 3; i++) {
        kids.push({
          id: i, look: KID_LOOKS[i],
          x: clamp(sx + (i - 1) * 160 + (rng() - 0.5) * 60, area()[0], area()[1]), y: layout.gy + 4 + i * 3,
          face: rng() < 0.5 ? 1 : -1, act: null, queue: [],
          pose: { stride: 0, crouch: 0, arm: 0.2, arm2: -0.2, lean: 0, lie: 0, sit: 0, hop: 0 },
          phase: rng() * 10, waved: -1
        });
      }
      if (!built) {
        const [a, b] = kids;
        a.queue = [
          { type: "walk", to: Math.max(area()[0], sx - 300) },
          { type: "push", part: "b", from: Math.max(area()[0], sx - 300), to: sx - 26, r0: 4, r1: 19, dur: 9 },
          { type: "walk", to: Math.max(area()[0], sx - 220) },
          { type: "push", part: "h", from: Math.max(area()[0], sx - 220), to: sx - 40, r0: 3, r1: 10, dur: 5 },
          { type: "wait", until: () => snowman.m > 0 },
          { type: "lift", part: "h", dur: 1 }
        ];
        b.queue = [
          { type: "walk", to: sx + 260 },
          { type: "wait", until: () => snowman.b > 0 },
          { type: "push", part: "m", from: sx + 260, to: sx + 45, r0: 4, r1: 14, dur: 7 },
          { type: "lift", part: "m", dur: 1 },
          { type: "wait", until: () => snowman.h > 0 },
          { type: "walk", to: sx + 26 },
          { type: "decorate", dur: 1.4 }
        ];
      }
    }

    const busy = (k) => k.act && ["push", "lift", "decorate", "angel", "hit", "wait"].includes(k.act.type) || k.queue.length > 0;
    const area = () => [Math.max(W * 0.17, layout.hill.xe + 60), layout.treeX - 210];   // kids keep to the left of the tree and carolers

    function pickAct(k) {
      const [lo, hi] = area();
      const others = kids.filter((o) => o !== k && !busy(o) && Math.abs(o.x - k.x) > 90 && Math.abs(o.x - k.x) < 520);
      const r = rng();
      if (r < 0.38 && others.length) return { type: "throw", target: others[Math.floor(rng() * others.length)] };
      if (r < 0.62) return { type: "walk", to: clamp(k.x + (rng() - 0.5) * 500, lo, hi) };
      if (r < 0.72 && Math.abs(k.x - layout.snowmanX) > 70 && angels.length < 4) return { type: "angel", dur: 4.2 };
      if (r < 0.86) return { type: "jump", dur: 1.4 };
      return { type: "idle", dur: 0.8 + rng() * 2.2 };
    }

    function throwBall(k, target) {
      const hx = k.x + k.face * 8 * KS, hy = k.y - 30 * KS;
      const willHit = rng() < 0.6;
      const tx = target.x + (willHit ? 0 : (rng() - 0.5) * 120), ty = willHit ? target.y - 18 * KS : layout.gy + 6;
      balls.push({ x0: hx, y0: hy, x1: tx, y1: ty, e: 0, dur: 0.55 + Math.abs(tx - hx) / 900, target, hit: willHit });
    }

    function poof(x, y, n) {
      for (let i = 0; i < n; i++) emit({ kind: "snow", x, y, vx: (rng() - 0.5) * 90, vy: -30 - rng() * 60, g: 220, life: 0.6, max: 0.6 });
    }

    function updateKids(dt, santaPhase) {
      // snowballs
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.e += dt;
        if (b.e >= b.dur) {
          const tk = b.target;
          if (b.hit && tk.act && ["idle", "walk", "jump", "throw", "wave"].includes(tk.act.type)) {
            tk.queue = []; tk.act = { type: "hit", dur: 1.5, e: 0 };
            tk.face = b.x1 > b.x0 ? -1 : 1;
          }
          poof(b.x1, b.y1, 8);
          balls.splice(i, 1);
        }
      }
      for (const a of angels) a.age += dt;
      for (let i = angels.length - 1; i >= 0; i--) if (angels[i].age > 120) angels.splice(i, 1);

      for (const k of kids) {
        // everyone stops to wave when the sleigh flies over
        if (santaPhase >= 0 && k.waved !== santaPhase && (!k.act || ["idle", "walk", "jump"].includes(k.act.type)) && k.queue.length === 0) {
          k.waved = santaPhase; k.act = { type: "wave", dur: 4.8, e: 0 };
        }
        if (!k.act) {
          k.act = k.queue.length ? k.queue.shift() : pickAct(k);
          k.act.e = 0;
        }
        const a = k.act;
        a.e += dt;
        const p = k.pose;
        let stride = 0, crouch = 0, arm = 0.15 + Math.sin(k.phase) * 0.05, arm2 = -0.15, lean = 0, lie = 0, sit = 0, hop = 0;
        let done = false;
        const walkTo = (to, speed) => {
          const d = to - k.x;
          if (Math.abs(d) < 2) return true;
          k.face = d > 0 ? 1 : -1;
          k.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
          stride = 1;
          return false;
        };
        switch (a.type) {
          case "idle": done = a.e > a.dur; break;
          case "wait": done = a.until(); arm = 0.1; break;
          case "walk": done = walkTo(a.to, 55); arm = 0.2; break;
          case "jump": {
            const q = (a.e % 0.7) / 0.7;
            hop = Math.sin(q * Math.PI) * 12; arm = -2.4; arm2 = 2.4; crouch = q < 0.15 ? 0.5 : 0;
            done = a.e > a.dur; break;
          }
          case "wave": arm = -2.5 + Math.sin(a.e * 13) * 0.35; done = a.e > a.dur; break;
          case "push": {
            const q = clamp(a.e / a.dur, 0, 1);
            k.face = a.to > a.from ? 1 : -1;
            const r = lerp(a.r0, a.r1, q);
            k.x = lerp(a.from, a.to, easeInOut(q));
            snowman.rolling = { part: a.part, x: k.x + k.face * (r + 7), r, spin: k.x / Math.max(r, 1) };
            stride = 0.8; arm = -1.2; arm2 = -1.1; lean = 0.25;
            done = q >= 1;
            if (done && a.part === "b") { snowman.b = a.r1; snowman.rolling = null; }
            if (done && a.part !== "b") snowman.rolling.ready = true;
            break;
          }
          case "lift": {
            const q = clamp(a.e / a.dur, 0, 1);
            const roll = snowman.rolling;
            arm = -2.7; arm2 = -2.6; crouch = q < 0.3 ? 0.6 * (1 - q / 0.3) : 0;
            if (roll) roll.lift = easeInOut(q);
            done = q >= 1;
            if (done && roll) { snowman[a.part] = roll.r; snowman.rolling = null; }
            break;
          }
          case "decorate": {
            k.face = layout.snowmanX > k.x ? 1 : -1;
            arm = -2.2 + Math.sin(a.e * 9) * 0.2;
            snowman.acc = clamp((a.e - 0.4) / 0.6, 0, 1);
            done = a.e > a.dur; break;
          }
          case "throw": {
            const tk = a.target;
            k.face = tk.x > k.x ? 1 : -1;
            if (a.e < 0.7) { crouch = 0.9; arm = 0.9; }                    // scoop up snow
            else if (a.e < 1.05) { arm = 2.3; lean = -0.1; }                 // wind up
            else { arm = -1.7; lean = 0.15; if (!a.thrown) { a.thrown = true; throwBall(k, tk); } }
            done = a.e > 1.5; break;
          }
          case "hit": {
            const q = a.e / a.dur;
            sit = q < 0.75 ? Math.min(1, q * 6) : (1 - q) * 4; arm = -0.9; arm2 = -0.9;
            done = q >= 1; break;
          }
          case "angel": {
            lie = a.e < 0.5 ? easeInOut(a.e / 0.5) : a.e > a.dur - 0.6 ? easeInOut((a.dur - a.e) / 0.6) : 1;
            const flap = lie > 0.95 ? Math.sin(a.e * 7) : 0;
            arm = -1.5 + flap * 0.9; arm2 = -1.5 - flap * 0.9;
            if (a.e > a.dur - 0.6 && !a.printed) { a.printed = true; angels.push({ x: k.x, y: k.y, age: 0 }); }
            done = a.e > a.dur; break;
          }
        }
        k.phase += dt * (stride ? 9 : 2);
        const f = (key, v, rate) => follow("k" + k.id + key, v, rate);
        p.stride = f("st", stride, 10); p.crouch = f("cr", crouch, 14); p.arm = f("a1", arm, 16); p.arm2 = f("a2", arm2, 16);
        p.lean = f("ln", lean, 10); p.lie = f("li", lie, 12); p.sit = f("si", sit, 14); p.hop = hop;
        p.face = f("fc", k.face, 12);
        if (done) k.act = null;
      }
    }

    function drawKid(k) {
      const p = k.pose;
      ctx.save();
      ctx.translate(k.x, k.y - p.hop);
      ctx.scale(KS, KS);
      // shadow
      ctx.fillStyle = "rgba(60, 78, 110, 0.25)";
      ctx.beginPath(); ctx.ellipse(0, 1, 9 + p.lie * 8, 2, 0, 0, 7); ctx.fill();
      ctx.scale(Math.sign(p.face || 1) * Math.max(0.3, Math.abs(p.face)), 1);   // turning, never paper-thin
      if (p.lie > 0) { ctx.translate(0, -2 * p.lie); ctx.rotate(-p.lie * Math.PI / 2); }
      ctx.rotate(p.lean);
      const step = Math.sin(k.phase) * p.stride;
      const hipY = -11 + p.crouch * 4 + p.sit * 7;
      // legs (sitting: stuck out in front)
      ctx.strokeStyle = "#2b3550"; ctx.lineWidth = 4; ctx.lineCap = "butt";
      for (const s of [-1, 1]) {
        const fx = s * 2 + step * 4 * s + p.sit * 9;
        const fy = -3 + p.sit * -1;
        ctx.beginPath(); ctx.moveTo(s * 2, hipY); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.fillStyle = "#1d1b1e"; ctx.fillRect(fx - 2.5, fy - 1, 6, 4);
      }
      const L = k.look;
      // back arm
      const armAt = (ang, shade) => {
        ctx.save(); ctx.translate(shade ? -2 : 2, hipY - 13); ctx.rotate(ang);
        ctx.fillStyle = shade ? "rgba(0,0,0,0.25)" : L.coat; ctx.fillRect(-2, 0, 4, 9);
        if (shade) { ctx.fillStyle = L.coat; ctx.globalAlpha = 0.75; ctx.fillRect(-2, 0, 4, 9); ctx.globalAlpha = 1; }
        ctx.fillStyle = L.hat; ctx.beginPath(); ctx.arc(0, 10, 2.3, 0, 7); ctx.fill();
        ctx.restore();
      };
      armAt(p.arm2, true);
      // coat
      ctx.fillStyle = L.coat;
      ctx.beginPath(); ctx.ellipse(0, hipY - 7, 7, 9.5, 0, 0, 7); ctx.fill();
      ctx.fillRect(-7, hipY - 7, 14, 8);
      // scarf (tail flutters)
      ctx.fillStyle = L.scarf;
      ctx.fillRect(-5, hipY - 16, 10, 3);
      ctx.fillRect(-6 + Math.sin(k.phase * 1.3) * 1.5, hipY - 15, 3, 7);
      // head + beanie
      ctx.fillStyle = C.skin;
      ctx.beginPath(); ctx.arc(0, hipY - 21, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#1a1010"; ctx.fillRect(2.2, hipY - 22.5, 1.4, 1.6);
      ctx.fillStyle = "#e88"; ctx.fillRect(1.5, hipY - 19.5, 2.5, 1.5);
      ctx.fillStyle = L.hat;
      ctx.beginPath(); ctx.arc(0, hipY - 22.5, 5.8, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#f4f1ea"; ctx.fillRect(-6, hipY - 23.5, 12, 2.4);
      ctx.beginPath(); ctx.arc(0, hipY - 29, 2.2, 0, 7); ctx.fill();
      armAt(p.arm, false);
      ctx.restore();
    }

    function drawSnowmanStack(x, base, t) {
      const s = snowman;
      ctx.save();
      ctx.translate(x, base);
      const ball = (y, r, spin) => {
        if (r <= 0) return;
        ctx.fillStyle = C.snowMid; ctx.beginPath(); ctx.arc(0, y, r, 0, 7); ctx.fill();
        ctx.fillStyle = "#f4f7fb"; ctx.beginPath(); ctx.arc(-r * 0.18, y - r * 0.12, r * 0.86, 0, 7); ctx.fill();
        if (spin != null) {   // a few lumps show it rolling
          ctx.fillStyle = C.snowMid;
          for (let i = 0; i < 3; i++) { const a = spin + i * 2.1; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.12, 0, 7); ctx.fill(); }
        }
      };
      if (s.b > 0) {
        ctx.fillStyle = "rgba(20, 28, 45, 0.25)";
        ctx.beginPath(); ctx.ellipse(4, 0, s.b + 7, 5, 0, 0, 7); ctx.fill();
      }
      const yb = -s.b + 1, ym = -2 * s.b - s.m + 6, yh = -2 * s.b - 2 * s.m - s.h + 11;
      ball(yb, s.b); ball(ym, s.m); ball(yh, s.h);
      if (s.h > 0) {
        ctx.fillStyle = "#1d1b1e";
        ctx.beginPath(); ctx.arc(-3.5, yh - 2, 1.4, 0, 7); ctx.arc(3.5, yh - 2, 1.4, 0, 7); ctx.fill();
        ctx.fillStyle = "#f08a24";
        ctx.beginPath(); ctx.moveTo(0, yh + 1); ctx.lineTo(12, yh + 3); ctx.lineTo(0, yh + 4); ctx.fill();
      }
      if (s.m > 0) {
        ctx.fillStyle = "#1d1b1e";
        for (const dy of [-4, 4]) { ctx.beginPath(); ctx.arc(0, ym + dy, 1.8, 0, 7); ctx.fill(); }
      }
      const a = s.acc;
      if (a > 0 && s.h > 0) {
        ctx.save();
        ctx.globalAlpha = a;
        // scarf
        ctx.fillStyle = "#d23a33";
        ctx.fillRect(-11, ym - s.m + 2, 22, 5);
        const f = Math.sin(t * 3) * 3;
        ctx.beginPath(); ctx.moveTo(-8, ym - s.m + 4); ctx.lineTo(-16 + f, ym - s.m + 16); ctx.lineTo(-11 + f, ym - s.m + 17); ctx.lineTo(-3, ym - s.m + 6); ctx.fill();
        // hat drops on
        const drop = (1 - a) * -14;
        ctx.fillStyle = "#1d1b1e";
        ctx.fillRect(-11, yh - s.h - 1 + drop, 22, 3); ctx.fillRect(-7, yh - s.h - 15 + drop, 14, 14);
        // stick arms
        ctx.strokeStyle = "#5b3a26"; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(-12, ym); ctx.lineTo(-30, ym - 12); ctx.moveTo(-24, ym - 8); ctx.lineTo(-28, ym - 16);
        ctx.moveTo(12, ym); ctx.lineTo(30, ym - 8 + Math.sin(t * 2) * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      // a ball being rolled or lifted
      const rl = s.rolling;
      if (rl) {
        let bx = rl.x, by = base - rl.r + 1;
        if (rl.lift != null) {
          const tx = x, ty = base + (rl.part === "m" ? -2 * s.b - rl.r + 6 : -2 * s.b - 2 * s.m - rl.r + 11);
          bx = lerp(rl.x, tx, rl.lift); by = lerp(by, ty, rl.lift) - Math.sin(rl.lift * Math.PI) * 14;
        }
        ctx.save(); ctx.translate(bx, 0); ball(by, rl.r, rl.lift == null ? rl.spin : null); ctx.restore();
      }
    }

    function drawAngels() {
      for (const a of angels) {
        const al = 0.5 * (1 - clamp((a.age - 90) / 30, 0, 1));
        ctx.fillStyle = `rgba(150, 168, 196, ${al})`;
        // the print a snow angel leaves: head, body, and fanned wings
        ctx.beginPath(); ctx.ellipse(a.x - 15, a.y + 2, 4.5, 2.4, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(a.x - 2, a.y + 2, 10, 3, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(a.x - 6, a.y + 0.5, 9, 2.2, -0.25, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(a.x - 6, a.y + 3.5, 9, 2.2, 0.25, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(a.x + 9, a.y + 2, 6, 3.2, 0, 0, 7); ctx.fill();
      }
    }

    function drawBalls() {
      ctx.fillStyle = "#f4f7fb";
      for (const b of balls) {
        const q = b.e / b.dur;
        const x = lerp(b.x0, b.x1, q), y = lerp(b.y0, b.y1, q) - Math.sin(q * Math.PI) * 40;
        ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
      }
    }

    // ---------- the dog and the owl ----------
    const dog = { x: 0, y: 0, face: 1, mode: "idle", t: 0, dur: 1, to: 0, hop: 0, hopV: 0, phase: 0, speed: 0, sit: 0, dig: 0, ball: null };
    const owl = { look: 0, lookTo: 0, nextLook: 3, blinkAt: 2, blink: 0, hootAt: 25, hoot: -1, ruffle: 0 };

    function setupCritters() {
      const [lo, hi] = area();
      Object.assign(dog, { x: lerp(lo, hi, 0.3 + rng() * 0.4), y: layout.gy + 9, face: 1, mode: "idle", t: 0, dur: 1.5, hop: 0, hopV: 0, speed: 0, sit: 0, dig: 0, ball: null });
      Object.assign(owl, { look: 0, lookTo: 0, nextLook: 2 + rng() * 4, blinkAt: 1 + rng() * 3, blink: 0, hootAt: 20 + rng() * 40, hoot: -1, ruffle: 0 });
    }

    function updateDog(dt, santaPhase) {
      const d = dog, [lo, hi] = area();
      d.t += dt;
      let want = 0;                                    // target speed, smoothed below
      const goTo = (x, fast) => {
        const dx = x - d.x;
        if (Math.abs(dx) < 4) return true;
        d.face = Math.sign(dx); want = (fast ? 105 : 40) * Math.min(1, Math.abs(dx) / 40);   // eases in as it arrives
        return false;
      };
      // a snowball in the air? chase where it will land
      if (d.mode !== "chase" && d.mode !== "dig" && balls.length && d.hop === 0) {
        const b = balls.find((b) => !b.hit && b !== d.ball);
        if (b) { d.mode = "chase"; d.ball = b; d.t = 0; }
      }
      if (santaPhase >= 0 && d.mode !== "chase" && d.mode !== "bounce") { d.mode = "bounce"; d.t = 0; d.dur = 3; }
      switch (d.mode) {
        case "chase": {
          const b = d.ball, live = balls.includes(b);
          const tx = clamp(live ? b.x1 : d.to, lo - 40, hi + 40);
          d.to = tx;
          const there = goTo(tx, true);
          if (live && d.hop === 0 && Math.abs(tx - d.x) < 45 && b.dur - b.e < 0.3) { d.hopV = 120; d.hop = 0.01; }   // leap for it
          if (!live && there) { d.mode = "dig"; d.t = 0; d.dur = 1.2; d.ball = null; }
          else if (!live && d.t > 4) { d.mode = "idle"; d.t = 0; d.dur = 1; }
          break;
        }
        case "dig":
          d.dig = 1;
          if (Math.random() < dt * 14) poof(d.x - d.face * 10, layout.gy + 6, 1);
          if (d.t > d.dur) { d.dig = 0; d.mode = "idle"; d.t = 0; d.dur = 0.6 + rng(); }
          break;
        case "trot":
          if (goTo(d.to, false) || d.t > 8) { d.mode = "idle"; d.t = 0; d.dur = 0.8 + rng() * 1.5; }
          break;
        case "zoom":
          if (goTo(d.to, true) || d.t > 6) { d.mode = "idle"; d.t = 0; d.dur = 1.5 + rng() * 2; }   // a short happy run, then rest
          break;
        case "sit":
          d.sit = 1;
          if (d.t > d.dur) { d.sit = 0; d.mode = "idle"; d.t = 0; d.dur = 0.5; }
          break;
        case "bounce":
          if (d.hop === 0 && d.t < d.dur && (d.t % 1.1) < 0.05) { d.hopV = 80; d.hop = 0.01; }
          if (d.t > d.dur && santaPhase < 0) { d.mode = "idle"; d.t = 0; d.dur = 1; }
          break;
        default: {   // idle: pick something to do
          if (d.t > d.dur) {
            const r = rng(), k = kids[Math.floor(rng() * kids.length)];
            d.t = 0;
            if (r < 0.45 && k) { d.mode = "trot"; d.to = clamp(k.x + (rng() < 0.5 ? -28 : 28), lo, hi); }
            else if (r < 0.62) { d.mode = "sit"; d.dur = 3 + rng() * 4; }
            else if (r < 0.72) { d.mode = "zoom"; d.to = clamp(d.x + (rng() < 0.5 ? -1 : 1) * (120 + rng() * 120), lo, hi); }
            else if (r < 0.9) { d.mode = "dig"; d.dur = 1.2; }
            else { d.mode = "trot"; d.to = clamp(d.x + (rng() - 0.5) * 300, lo, hi); }
          }
        }
      }
      d.speed = follow("dogv", want, 2.5);
      d.x += d.face * d.speed * dt;
      d.phase += dt * (2 + d.speed * 0.09);
      if (d.hop > 0) { d.hopV -= 420 * dt; d.hop += d.hopV * dt; if (d.hop <= 0) { d.hop = 0; d.hopV = 0; poof(d.x, layout.gy + 8, 3); } }
    }

    function drawDog() {
      const d = dog;
      const sit = follow("dogsit", d.sit, 8), dig = follow("dogdig", d.dig, 10);
      const face = follow("dogface", d.face, 10);
      const run = clamp(d.speed / 105, 0, 1), trot = clamp(d.speed / 40, 0, 1);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.fillStyle = "rgba(60, 78, 110, 0.25)";
      ctx.beginPath(); ctx.ellipse(0, 1, 12 - Math.min(6, d.hop / 6), 2, 0, 0, 7); ctx.fill();
      ctx.translate(0, -d.hop);
      ctx.scale(Math.sign(face || 1) * Math.max(0.5, Math.abs(face)), 1);
      const tilt = -sit * 0.25 + dig * 0.25 + (d.hop > 0 ? -0.2 * Math.sign(d.hopV) : 0);
      ctx.rotate(tilt);
      const fur = "#c98a4a", dark = "#8a5a2e";
      // legs: a trot or a gallop
      const ph = d.phase, amp = 3 * trot + 3 * run;
      const leg = (lx, s) => {
        const sw = Math.sin(ph + s) * amp;
        ctx.fillStyle = s ? dark : fur;
        ctx.fillRect(lx + sw - 1.2, -6, 2.6, 6 - (s ? 0 : 0));
      };
      leg(-7, Math.PI); leg(6, 0); leg(-5, 0); leg(8, Math.PI);
      // tail, wagging (faster when happy)
      const wag = Math.sin(d.t * (sit ? 6 : 8)) * 0.6;
      ctx.strokeStyle = fur; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-10, -10); ctx.quadraticCurveTo(-15, -14 + wag * 3, -16 + wag * 2, -19); ctx.stroke();
      // body
      ctx.fillStyle = fur;
      ctx.beginPath(); ctx.ellipse(0, -9, 11, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#e8c79a"; ctx.beginPath(); ctx.ellipse(1, -6.5, 7, 2.2, 0, 0, 7); ctx.fill();
      // head (dips to sniff or dig)
      const hx = 11, hy = -15 + dig * 7;
      ctx.fillStyle = "#d23a33"; ctx.fillRect(hx - 4, hy + 3.5, 4, 2);                // collar
      ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(hx, hy, 4.6, 0, 7); ctx.fill();
      ctx.fillRect(hx + 2, hy - 0.5, 5.5, 3.8);                                       // snout
      ctx.fillStyle = "#1d1b1e"; ctx.fillRect(hx + 6.5, hy - 0.8, 1.8, 1.8); ctx.fillRect(hx + 1.2, hy - 2.2, 1.3, 1.3);
      ctx.fillStyle = dark;                                                            // floppy ear flaps as it runs
      ctx.save(); ctx.translate(hx - 2, hy - 3); ctx.rotate(0.3 + run * 0.4 * Math.sin(ph * 2)); ctx.fillRect(-1.5, 0, 3.2, 6); ctx.restore();
      ctx.restore();
    }

    function updateOwl(dt, sleighX) {
      const o = owl;
      o.nextLook -= dt; o.blinkAt -= dt; o.hootAt -= dt;
      if (sleighX != null) o.lookTo = clamp((sleighX - layout.trees[1].x) / 300, -1, 1);   // watches Santa go by
      else if (o.nextLook <= 0) { o.lookTo = [-1, -0.6, 0, 0, 0.6, 1][Math.floor(rng() * 6)]; o.nextLook = 2.5 + rng() * 5; }
      o.look = follow("owlLook", o.lookTo, 7);
      if (o.blinkAt <= 0) { o.blink = 0.16; o.blinkAt = 2.5 + rng() * 4; }
      o.blink = Math.max(0, o.blink - dt);
      if (o.hootAt <= 0) { o.hoot = 0; o.hootAt = 35 + rng() * 60; }
      if (o.hoot >= 0) { o.hoot += dt; if (o.hoot > 2.6) o.hoot = -1; }
    }

    function drawOwl() {
      const tr = layout.trees[1]; if (!tr) return;
      const o = owl, s = tr.s;
      const x = tr.x + 15 * s, y = layout.gy + 4 - hillLift(tr.x) - 36 * s;     // on a branch, right side of the pine
      const puff = o.hoot >= 0 ? Math.sin(Math.min(1, o.hoot / 0.4) * Math.PI) * 0.12 : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1 + puff, 1 + puff);
      ctx.fillStyle = "#5e5244";
      ctx.beginPath(); ctx.ellipse(0, -7, 5.5, 7.5, 0, 0, 7); ctx.fill();            // body
      ctx.fillStyle = "#b8a68a"; ctx.beginPath(); ctx.ellipse(0, -5, 3.4, 4.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#4a4036"; ctx.fillRect(-4.5, -2, 2, 2.5); ctx.fillRect(2.5, -2, 2, 2.5);   // wings tucked
      ctx.fillStyle = "#e0a634"; ctx.fillRect(-2.5, 0, 2, 1.4); ctx.fillRect(0.5, 0, 2, 1.4);  // feet
      // head swivels to look around
      const lx = o.look * 1.8;
      ctx.fillStyle = "#6b5d4d";
      ctx.beginPath(); ctx.arc(lx * 0.4, -15.5, 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx * 0.4 - 5, -17); ctx.lineTo(lx * 0.4 - 4.5, -22.5); ctx.lineTo(lx * 0.4 - 2, -19); ctx.fill();   // ear tufts
      ctx.beginPath(); ctx.moveTo(lx * 0.4 + 5, -17); ctx.lineTo(lx * 0.4 + 4.5, -22.5); ctx.lineTo(lx * 0.4 + 2, -19); ctx.fill();
      for (const ex of [-2.1, 2.1]) {
        const cx = ex + lx;
        if (o.blink > 0) { ctx.fillStyle = "#2a241e"; ctx.fillRect(cx - 1.8, -16, 3.6, 0.9); continue; }
        ctx.fillStyle = "#f4e3a1"; ctx.beginPath(); ctx.arc(cx, -15.8, 1.9, 0, 7); ctx.fill();
        ctx.fillStyle = "#1d1b1e"; ctx.fillRect(cx - 0.6 + o.look * 0.5, -16.4, 1.2, 1.2);
      }
      ctx.fillStyle = "#e0a634";
      ctx.beginPath(); ctx.moveTo(lx - 0.9, -14.2); ctx.lineTo(lx + 0.9, -14.2); ctx.lineTo(lx, -12.4); ctx.fill();   // beak
      ctx.restore();
      if (o.hoot >= 0) {   // a soft "hoo hoo"
        const a = Math.min(1, o.hoot * 3) * (1 - clamp((o.hoot - 1.6) / 1, 0, 1));
        ctx.fillStyle = `rgba(216, 224, 238, ${0.7 * a})`;
        ctx.font = "italic 300 9px Jost, Inter, sans-serif";
        ctx.fillText("hoo", x + 8, y - 24 - o.hoot * 5);
        if (o.hoot > 0.7) ctx.fillText("hoo", x + 16, y - 33 - (o.hoot - 0.7) * 5);
      }
    }

    // ---------- the sledding hill ----------
    // Height of the hill above the flat ground at x (0 off the hill).
    function hillLift(x) {
      const h = layout.hill; if (!h) return 0;
      if (x <= h.xp) { const u = clamp((x - h.xs) / (h.xp - h.xs), 0, 1); return h.h * u * u * (3 - 2 * u); }
      const u = clamp((x - h.xp) / (h.xe - h.xp), 0, 1);
      return h.h * (1 - u * u * (3 - 2 * u));
    }
    const hillSlope = (x) => Math.atan2(hillLift(x - 4) - hillLift(x + 4), 8);   // > 0 going downhill to the right

    function drawSledHill() {
      const h = layout.hill, { gy } = layout;
      ctx.fillStyle = C.snowLight;
      ctx.beginPath(); ctx.moveTo(-10, gy + 20);
      for (let x = -10; x <= h.xe + 40; x += 8) ctx.lineTo(x, gy - 6 - hillLift(x) + Math.sin(x / 67) * 2 * (hillLift(x) > 1 ? 0 : 1));
      ctx.lineTo(h.xe + 40, gy + 20); ctx.closePath(); ctx.fill();
      // sled tracks down the slope
      ctx.strokeStyle = "rgba(140, 158, 188, 0.45)"; ctx.lineWidth = 1.2;
      for (const off of [3, 7]) {
        ctx.beginPath();
        for (let x = h.xp + 10; x <= h.xe + 90; x += 8) { const y = gy + off - hillLift(x); x === h.xp + 10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }

    const SLED_LOOKS = [
      { coat: "#d23a33", hat: "#f2c94c", scarf: "#3aa7a0" },
      { coat: "#2f4a7a", hat: "#4fd18b", scarf: "#f2c94c" }
    ];
    const sledders = [];
    function setupSledders() {
      sledders.length = 0;
      const h = layout.hill;
      SLED_LOOKS.forEach((look, i) => {
        const top = h.xp + 14 + i * 6;
        sledders.push({
          look, x: i ? lerp(top, h.xe + 60, 0.5) : top, y: 0, face: i ? -1 : 1, phase: rng() * 10,
          mode: i ? "trudge" : "wait", t: 0, dur: i ? 0 : 1 + rng() * 2, top, stop: h.xe + 60, x0: 0,
          pose: { stride: 0, crouch: 0, arm: 0.2, arm2: -0.2, lean: 0, lie: 0, sit: i ? 0 : 1, hop: 0, face: i ? -1 : 1 }
        });
      });
    }

    function updateSledders(dt) {
      const h = layout.hill, gy = layout.gy;
      sledders.forEach((k, i) => {
        k.t += dt;
        let sit = 0, stride = 0, arm = 0.2, arm2 = -0.2, lean = 0;
        const f = (key, v, rate) => follow("sl" + i + key, v, rate);
        if (k.mode === "wait") {                         // sitting on the sled at the top, getting ready
          k.x = k.top; k.face = 1; sit = 1; arm = 0.9; arm2 = 0.9;
          if (k.t > k.dur) { k.mode = "ride"; k.t = 0; k.dur = 4 + rng() * 0.8; k.x0 = k.x; k.stop = h.xe + 50 + rng() * 60; }
        } else if (k.mode === "ride") {                  // slow start, speeds up down the slope, glides to a stop
          const p = clamp(k.t / k.dur, 0, 1);
          const e = p < 0.6 ? 0.6 * easeIn(p / 0.6) : 0.6 + 0.4 * easeOut((p - 0.6) / 0.4);
          k.x = lerp(k.x0, k.stop, e); k.face = 1; sit = 1;
          const fast = Math.sin(p * Math.PI);
          arm = 0.9 - fast * 3.0; arm2 = 0.9 - fast * 2.6;   // arms up on the way down
          lean = hillSlope(k.x);
          if (p > 0.45 && p < 0.8 && Math.random() < dt * 30) poof(k.x - 14, gy + 6 - hillLift(k.x - 14), 1);
          if (p >= 1) { k.mode = "getoff"; k.t = 0; }
        } else if (k.mode === "getoff") {
          sit = k.t < 0.6 ? 1 : 0; k.face = k.t < 0.9 ? 1 : -1;
          if (k.t > 1.4) { k.mode = "trudge"; k.t = 0; }
        } else if (k.mode === "trudge") {                // trudge back up, pulling the sled
          k.face = -1; stride = 1; arm2 = 0.9; arm = -0.3;
          const steep = hillSlope(k.x);
          lean = 0.12 + steep * 1.2;
          const v = 26 * (1 - steep * 1.4);
          k.x = Math.max(k.top, k.x - v * dt);
          k.phase += dt * 6;
          if (k.x <= k.top) { k.mode = "turn"; k.t = 0; }
        }
        if (k.mode === "turn") {                         // turn around and sit down on the sled
          k.face = k.t < 0.5 ? -1 : 1; sit = k.t > 0.7 ? 1 : 0;
          if (k.t > 1.2) { k.mode = "wait"; k.t = 0; k.dur = 1.5 + rng() * 4; }
        }
        k.y = gy + 4 - hillLift(k.x);
        const p = k.pose;
        p.sit = f("si", sit, 10); p.stride = f("st", stride, 8); p.arm = f("a1", arm, 9); p.arm2 = f("a2", arm2, 9);
        p.lean = f("ln", lean, 10); p.face = f("fc", k.face, 9);
        // where the sled is: under them when riding or waiting, otherwise trailing on its rope
        const behind = k.mode === "trudge" || (k.mode === "turn" && k.t < 0.7) ? 1 : 0;
        const sb = f("sb", behind, 5);
        k.sledX = k.x + sb * 26;
        k.sledFace = f("sf", behind ? -1 : 1, 6);
      });
    }

    function drawSled(x, face) {
      const y = layout.gy + 6 - hillLift(x), a = hillSlope(x);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a);
      ctx.scale(Math.sign(face || 1) * Math.max(0.4, Math.abs(face)), 1);
      ctx.fillStyle = "#8f1f1f"; ctx.fillRect(-13, -1.5, 26, 1.5);                        // runner
      ctx.strokeStyle = "#8f1f1f"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(12, -0.8); ctx.quadraticCurveTo(17, -1, 16, -6); ctx.stroke();   // curled front
      ctx.fillStyle = "#c8322f"; ctx.fillRect(-12, -5.5, 24, 3.2);                         // deck
      ctx.fillStyle = "#e0a634"; ctx.fillRect(-12, -5.5, 24, 0.9);
      ctx.restore();
    }

    function drawSledders() {
      for (const k of sledders) {
        const riding = k.mode === "ride" || k.mode === "wait" || (k.mode === "getoff" && k.t < 0.6) || (k.mode === "turn" && k.t > 0.7);
        if (!riding) {
          // rope from the hand back to the sled
          const hx = k.x - k.face * 4 * KS, hy = k.y - 16 * KS;
          const sx = k.sledX + k.sledFace * 15, sy = layout.gy + 1 - hillLift(k.sledX + k.sledFace * 15);
          ctx.strokeStyle = "rgba(60, 50, 40, 0.8)"; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + sx) / 2, Math.max(hy, sy) + 3, sx, sy); ctx.stroke();
        }
        drawSled(k.sledX, k.sledFace);
        const save = k.y;
        if (riding) k.y -= 4;
        drawKid(k);
        k.y = save;
      }
    }

    // ---------- run ----------
    const params = new URLSearchParams(location.search);
    const fixedT = params.has("t") ? parseFloat(params.get("t")) : null;      // for previews: jump to this moment
    const fixedS = params.has("s") ? parseFloat(params.get("s")) : null;      // ...with Santa called this long ago
    const seed = params.has("seed") ? parseInt(params.get("seed"), 10) : null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fixedHour = params.has("hour") ? parseFloat(params.get("hour")) : null;   // previews: ?hour=23.5
    function clockHour() {
      if (fixedHour != null) return fixedHour;
      const d = new Date(); return d.getHours() + d.getMinutes() / 60;
    }
    const SANTA_LEN = 36;
    let now = 0, santaT = null, santaRuns = 0, last = null, onChange = null;

    function step(dt) {
      now += dt;
      if (santaT != null) {
        santaT += dt;
        if (santaT > SANTA_LEN) { santaT = null; if (onChange) onChange(false); }
      }
      const phase = santaT == null ? -1 : santaT > 0.5 && santaT < 6.5 ? santaRuns * 2 : santaT > 21.1 && santaT < 26.5 ? santaRuns * 2 + 1 : -1;
      updateKids(dt, phase);
      updateDog(dt, phase);
      updateSledders(dt);
      const sp0 = santaT == null ? null : sleighPose(santaT);
      updateOwl(dt, sp0 ? sp0.x : null);
      draw(now, santaT, dt);
    }

    function callSanta() {
      if (santaT != null) return false;
      santaT = 0; santaRuns++;
      if (onChange) onChange(true);
      return true;
    }

    // Still frame: play the scene forward quietly, then hold.
    function still(t, s) {
      setupKids(seed != null ? seed : 7);
      now = 0; santaT = null; particles.length = 0; notes.length = 0; noteAt = 0; starAt = 25; starP = -1;
      for (const k in sm) delete sm[k];
      const n = Math.round(t * 30);
      for (let i = 0; i < n; i++) {
        if (s != null && santaT == null && (n - i) / 30 <= s) { santaT = 0; santaRuns++; }
        step(1 / 30);
      }
    }

    function frame(ts) {
      const dt = last == null ? 1 / 60 : clamp((ts - last) / 1000, 0, 0.1);
      last = ts;
      step(dt);
      if (!reduce.matches) requestAnimationFrame(frame);
    }

    window.addEventListener("resize", () => {
      resize();
      if (fixedT != null) still(fixedT, fixedS);
      else if (reduce.matches) still(20, null);
      else for (const k of kids) k.x = clamp(k.x, area()[0], area()[1]);
    });
    reduce.addEventListener("change", () => { last = null; if (!reduce.matches) requestAnimationFrame(frame); else still(20, null); });
    resize();
    if (fixedT != null) still(fixedT, fixedS);
    else if (reduce.matches) still(20, null);
    else { setupKids(seed); requestAnimationFrame(frame); }

    return {
      callSanta,
      isSantaHere: () => santaT != null,
      onSantaChange: (cb) => { onChange = cb; }
    };
  }

  global.QuietScene = { start };
})(window);

const quietScene = QuietScene.start(document.getElementById("scene"));

// The Santa button: he only comes when called.
(function () {
  const btn = document.getElementById("santa-btn");
  if (!btn) return;
  btn.addEventListener("click", () => quietScene.callSanta());
  quietScene.onSantaChange((here) => { btn.disabled = here; });
})();

/* Small corrections to ORIGINAL designs the owner chose to keep ("keep mine, but ..."). Runs after keep-mine.js,
 * so a touch-up replaces the restored original. Each entry says what was changed and why. */
(function (root) {
  const P = root.PBArt;

  // Fish tiles: the original had one random fish drawn extra bold and facing the other way. Owner: make every fish
  // identical, and have the direction alternate row by row (as the redraw did), keeping the original's tight tiling.
  P.fix("ichthys", {
    note: "A school of early-church fish symbols, every row swimming the opposite way to the one before.",
    draw(A) {
      const { ctx } = A, ox = 26, oy = 15;
      for (let row = 0; row < 14; row++) for (let col = -1; col < 8; col++) {
        const x = col * ox + (row & 1 ? ox / 2 : 0) + 14, y = row * oy + 10, flip = row % 2 ? -1 : 1;
        ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1); ctx.lineWidth = A.lw(1.0);
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(3, -13, 17, 6); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(3, 13, 17, -6); ctx.stroke();
        ctx.restore();
      }
    },
  });

  // Anchor of hope: owner wanted a real BADGE (banded double ring), obvious water, a small sky, and a much heavier anchor.
  P.fix("anchor-hope", {
    name: "Anchor of hope",
    note: "A badge: dotted band border, a sky with sun, cloud and stars over rolling water, and a heavy anchor.",
    draw(A) {
      const { ctx } = A, T2 = Math.PI * 2, PI2 = Math.PI;
      const c2 = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, T2); };
      ctx.lineWidth = A.lw(2.6); c2(100, 100, 88); ctx.stroke();
      ctx.lineWidth = A.lw(1.4); c2(100, 100, 77); ctx.stroke();
      for (let i = 0; i < 32; i++) { const a = i * T2 / 32; c2(100 + 82.5 * Math.cos(a), 100 + 82.5 * Math.sin(a), i % 8 === 0 ? 2.4 : 1.6); ctx.fill(); }
      ctx.save(); c2(100, 100, 76.4); ctx.clip();
      c2(52, 50, 6.5); ctx.fill();
      ctx.lineWidth = A.lw(1.6);
      for (let i = 0; i < 8; i++) { const a = i * T2 / 8; ctx.beginPath(); ctx.moveTo(52 + 11 * Math.cos(a), 50 + 11 * Math.sin(a)); ctx.lineTo(52 + 16 * Math.cos(a), 50 + 16 * Math.sin(a)); ctx.stroke(); }
      ctx.lineWidth = A.lw(1.8); ctx.beginPath();
      ctx.moveTo(122, 56); ctx.bezierCurveTo(115, 56, 115, 46, 123, 46); ctx.bezierCurveTo(124, 39, 136, 37, 139, 44); ctx.bezierCurveTo(147, 41, 154, 49, 147, 56); ctx.closePath(); ctx.stroke();
      const star = (x, y, s) => { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.closePath(); ctx.fill(); };
      star(150, 40, 4.5); star(72, 36, 3.8); star(66, 96, 4); star(150, 96, 3.5);
      [124, 135, 146, 157, 168].forEach((y0, k) => {
        ctx.lineWidth = A.lw(k === 0 ? 2.2 : 1.8); ctx.beginPath();
        for (let x = 16; x <= 184; x += 1.5) { const y = y0 + (k === 0 ? 1.2 : 2.8) * Math.sin((x - 16) / 8.5 + k * 1.7); x === 16 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      });
      const anchor = (grow, col) => {
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.lineWidth = A.lw(4) + grow; c2(100, 38, 9); ctx.stroke();
        ctx.lineWidth = A.lw(6) + grow;
        ctx.beginPath(); ctx.moveTo(100, 46); ctx.lineTo(100, 141); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(77, 62); ctx.lineTo(123, 62); ctx.stroke();
        c2(75, 62, 4.8 + grow / 2); ctx.fill(); c2(125, 62, 4.8 + grow / 2); ctx.fill();
        ctx.beginPath(); ctx.arc(100, 104, 37, 0.3, PI2 - 0.3, false); ctx.stroke();
        for (const s of [-1, 1]) {
          const a = s > 0 ? 0.3 : PI2 - 0.3, tx = 100 + 37 * Math.cos(a), ty = 104 + 37 * Math.sin(a);
          const dir = a + (s > 0 ? -PI2 / 2 : PI2 / 2), ux = Math.cos(dir), uy = Math.sin(dir), nx = -uy, ny = ux;
          ctx.beginPath(); ctx.moveTo(tx + ux * 17, ty + uy * 17); ctx.lineTo(tx - ux * 3 + nx * 11, ty - uy * 3 + ny * 11); ctx.lineTo(tx - ux * 3 - nx * 11, ty - uy * 3 - ny * 11); ctx.closePath(); ctx.fill();
          if (grow) ctx.stroke();
        }
      };
      ctx.save(); ctx.translate(0, 4); anchor(6, A.bg); anchor(0, A.ink); ctx.restore();
      ctx.restore();
      ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink;
    },
  });

  // Drifting feathers: the owner's original, kept as is, with a few BIGGER and a few SMALLER feathers for variety.
  // (Same filled feather, random angles and line style; the helper below is a copy of the original's closure helper.)
  P.fix("drift", {
    note: "Feathers of mixed sizes, a few large ones and a few small, tumbling through the plate at random angles.",
    draw(A) {
      const { rng } = A, ctx = A.ctx;
      function feather(x, y, len, wid, ang, bend, o) {
        o = o || {}; ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        const pitch = o.pitch || 2.8, start = o.start == null ? 0.14 : o.start;
        const R = t => [len * t, 2 * (1 - t) * t * bend], T = t => { const dx = len, dy = 2 * bend * (1 - 2 * t), l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
        const L = [], Rt = [], n = Math.max(6, Math.floor(len * (1 - start) / pitch));
        for (let k = 0; k <= n; k++) {
          const t = start + (1 - start) * k / n, p = R(t), tg = T(t), nx = -tg[1], ny = tg[0];
          const shape = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)), 0.75) * (1 - 0.22 * t), Lb = wid * shape, sw = o.sweep == null ? 0.9 : o.sweep;
          for (const s of [-1, 1]) { const e = [p[0] + s * nx * Lb + tg[0] * Lb * sw, p[1] + s * ny * Lb + tg[1] * Lb * sw]; (s < 0 ? L : Rt).push({ p, e }); }
        }
        if (o.fill) { ctx.fillStyle = A.bg; ctx.beginPath(); ctx.moveTo(R(start)[0], R(start)[1]); L.forEach(b => ctx.lineTo(b.e[0], b.e[1])); ctx.lineTo(len, 0); for (let k = Rt.length - 1; k >= 0; k--) ctx.lineTo(Rt[k].e[0], Rt[k].e[1]); ctx.closePath(); ctx.fill(); ctx.fillStyle = A.ink; }
        ctx.lineWidth = A.lw(o.barbW || 0.6); ctx.beginPath();
        for (const arr of [L, Rt]) for (const b of arr) { ctx.moveTo(b.p[0], b.p[1]); ctx.lineTo(b.e[0], b.e[1]); }
        ctx.stroke();
        ctx.lineWidth = A.lw(o.shaftW || 1.1); ctx.beginPath();
        for (let k = 0; k <= 30; k++) { const p = R(k / 30); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke();
        ctx.restore();
      }
      // size plan: 3 big, 8 medium (the original range), 5 small
      const plan = [66, 62, 58].concat(Array.from({ length: 8 }, () => 38 + rng() * 14), [28, 26, 30, 27, 29]);
      const spots = [];
      plan.forEach((len) => {
        const wid = len > 56 ? 12 + rng() * 1.5 : len < 32 ? 5.5 + rng() * 1 : 7.5 + rng() * 3, ang = (rng() - 0.5) * 0.4 + (rng() < 0.5 ? 0 : Math.PI) + rng() * 1.2;
        const r = len * 0.5 + 1;
        for (let k = 0; k < 3000; k++) {
          const p = [12 + r + rng() * (176 - 2 * r), 12 + r + rng() * (176 - 2 * r)];
          if (spots.every(q => Math.hypot(q.x - p[0], q.y - p[1]) > (q.r + r) * 0.92 + 3)) { spots.push({ x: p[0], y: p[1], r, len, wid, ang }); break; }
        }
      });
      spots.forEach((s) => {
        const bx = s.x - Math.cos(s.ang) * s.len / 2, by = s.y - Math.sin(s.ang) * s.len / 2;
        feather(bx, by, s.len, s.wid, s.ang, (rng() - 0.5) * 8, { fill: true, pitch: 2.6, barbW: 0.9 });
      });
    },
  });
})(typeof window !== "undefined" ? window : globalThis);

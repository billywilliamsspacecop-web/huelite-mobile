/* Second touch-up file (Weather onward), so two artists never edit the same file. Runs after touchups.js. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;
  function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function poly(ctx, pts) { ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function waves(A, y0, y1, step, amp, ph, lw) {
    const { ctx } = A; for (let k = 0, y = y0; y <= y1; y += step, k++) { ctx.lineWidth = A.lw(lw || [0.9, 1.0][k % 2]); ctx.beginPath(); for (let x = 16; x <= 184; x += 1.5) { const yy = y + amp * Math.sin(x * 0.07 + k * 1.3 + ph); x === 16 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); }
  }

  /* Rainfall: the original streaks, kept inside the margin, landing on a ground line and a puddle with ripples */
  (() => {})("rain", {   /* DISABLED: the owner prefers the original rainfall; re-enable by changing this back to P.fix */ name: "Rainfall", note: "Slanted rain streaks in three weights falling onto a ground line and a rippling puddle.",
    draw(A) {
      const { ctx, rng } = A;
      const GROUND = 162;
      // jittered grid so streaks never clump, all inside the margin
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 15; c++) {
          const x = 20 + c * 11.6 + (r % 2 ? 5.8 : 0) + (rng() - 0.5) * 4;
          if (x > 180) continue;
          const L = 9 + rng() * 6, w = [0.9, 1.2, 1.6][(rng() * 3) | 0];
          const y = 16 + r * 16 + (rng() - 0.5) * 3;
          ctx.lineWidth = A.lw(w); line(ctx, x, y, x - L * 0.22, y + L);
        }
      }
      ctx.lineWidth = A.lw(1.8); line(ctx, 14, GROUND, 186, GROUND);
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.ellipse(100, 176, 74, 8, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = A.lw(1.0);
      for (const [x, y] of [[60, 176], [100, 177], [140, 176]]) {
        for (let r = 1; r <= 2; r++) { ctx.beginPath(); ctx.ellipse(x, y, 3 + r * 6, 0.6 + r * 1.6, 0, 0, TAU); ctx.stroke(); }
      }
    } });

  /* Snowflakes: the original big flakes unchanged, plus small flakes and dots for the rest of the snowfall */
  function flake(A, cx, cy, r) {
    const { ctx } = A; ctx.save(); ctx.translate(cx, cy);
    for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate(k * Math.PI / 3); ctx.lineWidth = A.lw(r > 14 ? 1.2 : 0.9); line(ctx, 0, 0, r, 0);
      [[0.38, 0.3], [0.62, 0.24], [0.82, 0.14]].forEach(([t, f]) => { ctx.lineWidth = A.lw(0.9); ctx.beginPath(); ctx.moveTo(r * t, 0); ctx.lineTo(r * (t + f * 0.9), r * f * 1.1); ctx.moveTo(r * t, 0); ctx.lineTo(r * (t + f * 0.9), -r * f * 1.1); ctx.stroke(); });
      ctx.restore(); }
    ctx.lineWidth = A.lw(0.9); const hx = r * 0.16; poly(ctx, [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * Math.PI / 3) * hx, Math.sin(k * Math.PI / 3) * hx])); ctx.stroke(); ctx.restore();
  }
  function mini(A, cx, cy, r) {
    const { ctx } = A; ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = A.lw(1.0);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; line(ctx, -Math.cos(a) * r, -Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r); }
    ctx.restore();
  }
  P.fix("snow", { name: "Snowflakes", note: "Six-armed flakes in three sizes with branches and hex centers, with small flakes and snow dots between them.",
    draw(A) {
      const { ctx, rng } = A, spots = [[100, 100, 36]];
      for (let k = 0; k < 4000 && spots.length < 10; k++) { const r = spots.length < 3 ? 22 : spots.length < 6 ? 16 : 11, p = [r + 6 + rng() * (188 - 2 * r), r + 6 + rng() * (188 - 2 * r), r]; if (spots.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > q[2] + r + 5)) spots.push(p); }
      spots.forEach(([x, y, r]) => flake(A, x, y, r));
      const smalls = [];
      for (let k = 0; k < 6000 && smalls.length < 14; k++) {
        const r = 4.5 + rng() * 2, p = [14 + rng() * 172, 14 + rng() * 172, r];
        if (spots.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > q[2] + r + 6) && smalls.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > q[2] + r + 8)) smalls.push(p);
      }
      smalls.forEach(([x, y, r]) => mini(A, x, y, r));
      const dots = [];
      for (let k = 0; k < 8000 && dots.length < 45; k++) {
        const r = 0.9 + rng() * 0.7, p = [12 + rng() * 176, 12 + rng() * 176, r];
        if (spots.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > q[2] + r + 4) && smalls.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > q[2] + r + 4) && dots.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 9)) dots.push(p);
      }
      dots.forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); });
    } });

  /* Lightning: the original three forked bolts, each main bolt now a single heavier line (no echo copies) */
  P.fix("lightning", { name: "Lightning", note: "Three forked bolts, each a single bold line, with strike rings.",
    draw(A) {
      const { ctx, rng } = A, segs = [];
      const cross = (p, q, a, b) => {
        const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]);
        if (Math.abs(d) < 1e-9) return false;
        const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d, u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d;
        return t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98;
      };
      const near = (q, d) => segs.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t) < d; });
      function path(x, y, ang, len, d, x0, x1, ylim) {
        const pts = [[x, y]]; let cx = x, cy = y, tot = 0;
        while (tot < len) {
          const s = 7 + rng() * 9, a = ang + (rng() - 0.5) * 1.1, ny = cy + Math.sin(a) * s;
          const nx = Math.max(x0 || 20, Math.min(x1 || 180, cx + Math.cos(a) * s));
          if (ny > (d ? ylim : 176) || ny < 12) break;
          if (d > 0 && (segs.some(([p, q]) => cross([cx, cy], [nx, ny], p, q)) || near([nx, ny], 5))) break;
          segs.push([[cx, cy], [nx, ny]]);
          cx = nx; cy = ny; tot += s; pts.push([cx, cy]);
        }
        return pts;
      }
      const draw = (pts, w) => { if (pts.length < 2) return; ctx.lineWidth = A.lw(w); ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
      const mains = [path(45, 14, Math.PI / 2 + 0.1, 170, 0, 34, 58), path(100, 14, Math.PI / 2 - 0.1, 185, 0, 88, 112), path(155, 14, Math.PI / 2 + 0.05, 165, 0, 142, 168)];
      const lanes = [45, 100, 155];
      mains.forEach((pts) => draw(pts, 2.1));
      // forks branch off after all main bolts exist, and stop before touching anything
      function forks(pts, ang, len, d, ylim) {
        for (let i = 2; i < pts.length - 1; i++) {
          if (rng() > 0.26) continue;
          const f = path(pts[i][0], pts[i][1], ang + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.4), len * 0.4, d + 1, 20, 180, ylim);
          draw(f, 1.1);
          if (d < 1) forks(f, ang, len * 0.4, d + 1, ylim);
        }
      }
      mains.forEach((pts, i) => forks(pts, Math.PI / 2, 170, 0, pts[pts.length - 1][1] - 18));
      mains.forEach((pts, i) => { const e = pts[pts.length - 1], ex = Math.max(lanes[i] - 4, Math.min(lanes[i] + 4, e[0])); for (let r = 1; r <= 3; r++) { ctx.lineWidth = A.lw(0.9); ctx.beginPath(); ctx.ellipse(ex, Math.min(e[1], 174), 5 + r * 5, 1.5 + r * 2, 0, 0, TAU); ctx.stroke(); } });
    } });

  /* Longship: original ship, lowered into the water; the waterline cuts the hull and the oars */
  P.fix("longship", { name: "Longship", note: "A Norse longship sitting in the water: dragon prow, shield row, striped square sail and oars.",
    draw(A) {
      const { ctx } = A, DY = 7, WY = 156, AMP = 1.8, PH = 1.2;
      ctx.save();
      // clip to everything above the first water line
      ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(205, -5);
      for (let x = 205; x >= -5; x -= 1.5) ctx.lineTo(x, WY + AMP * Math.sin(x * 0.07 + PH));
      ctx.closePath(); ctx.clip();
      ctx.translate(0, DY);
      const top = t => [24 + t * 156, 92 + 36 * (1 - Math.pow(2 * t - 1, 2)) + (t > 0.5 ? (t - 0.5) * 12 : 0)], bot = t => [30 + t * 146, 102 + 52 * (1 - Math.pow(2 * t - 1, 2)) + (t > 0.5 ? (t - 0.5) * 8 : 0)];
      for (let s = 0; s <= 3; s++) { ctx.lineWidth = A.lw(s === 0 || s === 3 ? 1.6 : 0.9); ctx.beginPath(); for (let k = 0; k <= 60; k++) { const t = k / 60, a = top(t), b = bot(t), u = s / 3, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); }
      ctx.lineWidth = A.lw(1.6); line(ctx, 24, 92, 30, 102); line(ctx, 180, 98, 176, 106);
      ctx.beginPath(); for (let a = 0; a < 9; a += 0.2) { const r = 11 - a * 1.1, x = 31 - Math.cos(a) * r, y = 82 + Math.sin(a) * r; a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); line(ctx, 24, 92, 30, 83);
      for (let k = 0; k < 9; k++) { const t = 0.14 + k * 0.09, a = top(t), x = a[0], y = a[1] + 6; ctx.fillStyle = A.bg; circ(ctx, x, y, 5.6); ctx.fill(); ctx.lineWidth = A.lw(0.9); ctx.stroke(); circ(ctx, x, y, 1.6); ctx.stroke(); ctx.lineWidth = A.lw(0.9); line(ctx, x - 5.2, y, x + 5.2, y); line(ctx, x, y - 5.2, x, y + 5.2); }
      ctx.fillStyle = A.ink;
      ctx.lineWidth = A.lw(1.6); line(ctx, 102, 128, 102, 22); ctx.fillStyle = A.bg; ctx.beginPath(); ctx.moveTo(56, 30); ctx.lineTo(148, 30); ctx.lineTo(142, 84); ctx.quadraticCurveTo(100, 94, 62, 84); ctx.closePath(); ctx.fill(); ctx.lineWidth = A.lw(1.1); ctx.stroke(); line(ctx, 52, 30, 152, 30);
      ctx.fillStyle = A.ink;
      ctx.lineWidth = A.lw(0.9); for (let k = 1; k < 9; k++) { const t = k / 9, xt = 56 + 92 * t, xb = 62 + 80 * t; if (k % 2) { ctx.beginPath(); ctx.moveTo(xt, 30); ctx.lineTo(xb, 86); ctx.stroke(); } }
      ctx.restore();
      waves(A, WY, 186, 6, AMP, PH);
    } });

  /* Boat wake: the original motorboat and cross-waves, with the V running right up to the stern and tapering in */
  P.fix("wake", { name: "Boat wake", note: "A motorboat seen from above, its V wake tapering in to the stern, with cross-waves trailing behind.",
    draw(A) {
      const { ctx } = A, bx = 100, by = 30;
      ctx.fillStyle = A.bg; ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.quadraticCurveTo(bx + 11, by + 2, bx + 8, by + 22); ctx.lineTo(bx - 8, by + 22); ctx.quadraticCurveTo(bx - 11, by + 2, bx, by - 14); ctx.closePath(); ctx.fill(); ctx.lineWidth = A.lw(1.6); ctx.stroke();
      ctx.fillStyle = A.ink;
      ctx.lineWidth = A.lw(0.9); line(ctx, bx, by - 10, bx, by + 6); ctx.beginPath(); ctx.roundRect(bx - 5, by + 6, 10, 9, 2); ctx.stroke();
      // innermost line runs to a point at the stern; each outer line starts a little lower, spaced so no two ever touch
      for (let k = 0; k < 8; k++) {
        const tk = k * 12;
        ctx.lineWidth = A.lw(k % 4 === 0 ? 1.5 : 1.0);
        for (const s of [-1, 1]) {
          ctx.beginPath();
          for (let t = tk; t <= 130; t += 3) {
            const w = 5.5 + t * 0.1 + k * (4.8 + t * 0.02);
            const x = bx + s * w, y = by + 22 + t; t === tk ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.lineWidth = A.lw(0.9); for (let k = 0; k < 8; k++) { const r = 16 + k * 18; ctx.beginPath(); ctx.arc(bx, by + 22, r, 1.08, Math.PI - 1.08); ctx.stroke(); }
    } });
})(typeof window !== "undefined" ? window : globalThis);

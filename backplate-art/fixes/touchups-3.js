/* Third touch-up file (Bible and Tech), so artists never edit the same file. Runs after touchups-2.js. */
(function (root) {
  const P = root.PBArt;
  void P;

  const TAU = Math.PI * 2;
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  const line = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

  /* Pixel sprites: the old frame was 80 mm wide and ran through the neighbouring sprites; frame each one to its own 39 mm cell */
  P.fix("sprites", { name: "Pixel sprites", note: "Sixteen tiny symmetric pixel creatures, each in its own frame.",
    draw(A) {
      const { ctx, rng } = A, cs = 4;
      for (let g = 0; g < 16; g++) {
        const ox = 12 + (g % 4) * 47, oy = 12 + ((g / 4) | 0) * 47;
        ctx.lineWidth = A.lw(1); ctx.strokeRect(ox - 2.7, oy - 3.85, 39.4, 39.4);
        for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) if (rng() < 0.52 - Math.abs(c - 3) * 0.05)
          for (const m of [c, 7 - c]) { ctx.fillStyle = A.ink; ctx.fillRect(ox + 1 + m * cs, oy + r * cs, cs - 0.6, cs - 0.6); }
      }
    } });

  /* Noah's ark: the rainbow now stays inside the margin and its ends come down onto the water */
  P.fix("ark", { name: "Noah’s ark", note: "The ark under a six-band rainbow whose ends touch the water, with rain, planks and waves.",
    draw(A) {
      const { ctx, rng } = A, wave = (k, x) => 168 + k * 5 + 1.8 * Math.sin(x * 0.07 + k * 1.2);
      for (let k = 0; k < 6; k++) {
        const r = 88 - k * 5.5; ctx.lineWidth = A.lw(k % 2 ? 1.0 : 1.8);
        ctx.beginPath(); ctx.moveTo(100 - r, wave(0, 100 - r)); ctx.lineTo(100 - r, 156); ctx.arc(100, 156, r, Math.PI, TAU); ctx.lineTo(100 + r, wave(0, 100 + r)); ctx.stroke();
      }
      ctx.lineWidth = A.lw(1.0);
      for (let k = 0; k < 34; k++) { const x = 6 + rng() * 188, y = 12 + rng() * 80; if (Math.hypot(x - 100, y - 156) > 108 && x > 14 && x < 186) line(ctx, x, y, x - 3, y + 11); }
      ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.8); poly(ctx, [[34, 132], [166, 132], [148, 164], [52, 164]]); ctx.fill(); ctx.stroke();
      ctx.lineWidth = A.lw(1.0); for (let k = 1; k < 4; k++) line(ctx, 38 + k * 3.3, 132 + k * 8, 162 - k * 3.3, 132 + k * 8);
      ctx.lineWidth = A.lw(1.6); ctx.fillStyle = A.bg; rr(ctx, 66, 100, 68, 32, 2); ctx.fill(); ctx.stroke(); poly(ctx, [[60, 100], [140, 100], [128, 84], [72, 84]]); ctx.fill(); ctx.stroke();
      ctx.lineWidth = A.lw(1.0); rr(ctx, 94, 108, 12, 24, 6); ctx.stroke(); [74, 118].forEach((x) => { circ(ctx, x, 114, 3.2); ctx.stroke(); });
      line(ctx, 100, 84, 100, 74); poly(ctx, [[100, 74], [108, 77], [100, 80]]); ctx.stroke();
      for (let k = 0; k < 7; k++) { ctx.lineWidth = A.lw(k % 2 ? 1.0 : 1.2); ctx.beginPath(); for (let x = 12; x <= 188; x += 1.5) { const y = wave(k, x); x === 12 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
    } });

  /* Burning bush: same branching bush, but the tips now carry real upright flames, with tall flames and sparks above the crown */
  P.fix("bush", { name: "Burning bush", note: "A branching bush alight with tongues of flame at every twig tip, tall flames above and drifting sparks.",
    draw(A) {
      const { ctx, rng } = A, tips = [];
      function br(x, y, a, len, d) {
        const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; ctx.lineWidth = A.lw(d < 2 ? 2.4 : d < 4 ? 1.5 : 1.0); line(ctx, x, y, ex, ey);
        if (d >= 6) { tips.push([ex, ey, a]); return; }
        const n = d < 2 ? 3 : 2; for (let k = 0; k < n; k++) br(ex, ey, a + (k - (n - 1) / 2) * (0.55 + rng() * 0.3) + (rng() - 0.5) * 0.3, len * (0.72 + rng() * 0.08), d + 1);
      }
      br(100, 196, -Math.PI / 2, 34, 0);
      const flame = (x, y, s, lean) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(lean);
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-s * 0.95, -s * 0.35, -s * 0.8, -s * 1.5, -s * 0.15, -s * 2.0);
        ctx.bezierCurveTo(-s * 0.25, -s * 1.5, s * 0.1, -s * 1.5, s * 0.1, -s * 2.9);
        ctx.bezierCurveTo(s * 0.9, -s * 1.9, s * 1.0, -s * 0.6, 0, 0);
        ctx.closePath(); ctx.fillStyle = A.bg; ctx.fill(); ctx.lineWidth = A.lw(1.1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.bezierCurveTo(-s * 0.4, -s * 0.5, -s * 0.2, -s * 1.1, 0, -s * 1.5); ctx.bezierCurveTo(s * 0.35, -s * 1.0, s * 0.3, -s * 0.5, 0, -s * 0.2); ctx.closePath(); ctx.stroke();
        ctx.restore();
      };
      tips.sort((p, q) => q[1] - p[1]);
      const placed = [];
      tips.forEach(([x, y]) => { if (placed.some((q) => Math.hypot(q[0] - x, q[1] - y) < 9)) return; placed.push([x, y]); flame(x, y + 2, 5.5 + rng() * 2.5, (rng() - 0.5) * 0.5); });
      // tall flames rising above the crown, drawn last so they sit in front
      const top = Math.min(...tips.map((t) => t[1]));
      [[78, top + 18, 11, -0.2], [122, top + 16, 11, 0.2], [100, top + 10, 13, 0]].forEach(([x, y, s, l]) => flame(x, y, s, l));
      // sparks
      ctx.lineWidth = A.lw(1.2);
      [[70, top - 6], [132, top - 12], [96, top - 18], [112, top - 4], [58, top + 14], [146, top + 8]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.moveTo(x, y - 2.6); ctx.lineTo(x + 1.8, y); ctx.lineTo(x, y + 2.6); ctx.lineTo(x - 1.8, y); ctx.closePath(); ctx.stroke();
      });
    } });

  // ---- bridge: towers and piers stand in the water ----
  P.fix("bridge", { draw(A) {
    const { ctx } = A;
    ctx.fillStyle = A.bg;
    ctx.lineWidth = A.lw(0.9); for (let k = 0; k < 10; k++) { const x = 10 + k * 20, h = 10 + (k * 37) % 24; ctx.strokeRect(x, 118 - h, 12, h); }
    ctx.lineWidth = A.lw(2.0); line(ctx, 0, 118, 200, 118); line(ctx, 0, 124, 200, 124);
    const TB = 150, TX = [54, 146], PX = [16, 184];
    // water first, broken where it meets a tower, a pier or a ripple
    for (let k = 0; k < 14; k++) {
      const y = 134 + k * 4.8; ctx.lineWidth = A.lw(k % 2 ? 0.9 : 1.2);
      const cuts = [];
      TX.forEach((t) => { if (y < TB - 1) cuts.push([t - 8, t + 8, 0]); else if (y < TB + 7) cuts.push([t - 8, t + 8, 22]); });
      PX.forEach((t) => { if (y < TB) cuts.push([t - 6, t + 6, 0]); });
      let seg = null; const out = [];
      for (let x = -2; x <= 202; x += 2) {
        const blocked = cuts.some(([a, b, e]) => (e ? Math.abs(x - (a + b) / 2) < e : x > a && x < b)) && true;
        if (blocked) { if (seg) { out.push(seg); seg = null; } continue; }
        (seg || (seg = [])).push([x, y + 1.4 * Math.sin(x * 0.09 + k)]);
      }
      if (seg) out.push(seg);
      out.forEach((sg) => { if (sg.length < 2) return; ctx.beginPath(); sg.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); });
    }
    // end piers
    ctx.lineWidth = A.lw(1.8);
    PX.forEach((x) => { rr(ctx, x - 5, 124, 10, 24, 0); ctx.fill(); ctx.stroke(); });
    // towers reach down into the water, with ripples round the base
    for (const x of TX) {
      ctx.lineWidth = A.lw(1.8); rr(ctx, x - 7, 30, 14, TB - 30, 0); ctx.stroke();
      ctx.lineWidth = A.lw(1.2); line(ctx, x - 7, 52, x + 7, 52); line(ctx, x - 7, 76, x + 7, 76); line(ctx, x - 7, 100, x + 7, 100); line(ctx, x - 7, 52, x + 7, 76); line(ctx, x + 7, 52, x - 7, 76);
      ctx.lineWidth = A.lw(1.0);
      [[13, 3.2], [18, 5.6]].forEach(([rx, ry]) => { ctx.beginPath(); ctx.ellipse(x, TB, rx, ry, 0, 0.05, Math.PI - 0.05); ctx.stroke(); });
    }
    const cab = (x0, y0, x1, y1, sag) => { ctx.beginPath(); for (let t = 0; t <= 1; t += 0.02) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
    ctx.lineWidth = A.lw(1.4); cab(54, 32, 146, 32, 62); cab(-2, 118, 54, 32, 0); cab(146, 32, 202, 118, 0);
    ctx.lineWidth = A.lw(0.9);
    for (let x = 60; x < 146; x += 4.6) { const t = (x - 54) / 92, y = 32 + 62 * 4 * t * (1 - t); line(ctx, x, y, x, 118); }
    for (let x = 6; x < 54; x += 6) { const t = (x + 2) / 56; line(ctx, x, 118 - (118 - 32) * t, x, 118); }
    for (let x = 152; x < 200; x += 6) { const t = (x - 146) / 56; line(ctx, x, 32 + (118 - 32) * t, x, 118); }
    ctx.lineWidth = A.lw(1.6); circ(ctx, 168, 18, 8); ctx.stroke();
  } });

  // ---- guitar: whole instrument inside the margin (wraps the original drawing) ----
  { const o = P.designs.find((d) => d.id === "guitar").draw;
    P.fix("guitar", { draw(A) {
      const s = 0.8, dr = 0.17, X = 121.2, Y = 71.4, ctx = A.ctx;
      const B = Object.assign({}, A, { lw: (w) => A.lw(w / s) });
      ctx.save(); ctx.translate(100, 100); ctx.rotate(dr); ctx.scale(s, s); ctx.translate(-X, -Y);
      o(B); ctx.restore();
    } }); }

  // ---- metro: broader pyramid body ----
  P.fix("metro", { draw(A) {
    const { ctx } = A; ctx.save(); ctx.translate(0, -6); ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.8);
    ctx.beginPath(); ctx.moveTo(56, 188); ctx.lineTo(144, 188); ctx.lineTo(124, 28); ctx.lineTo(76, 28); ctx.closePath(); ctx.fill(); ctx.stroke();
    rr(ctx, 48, 186, 104, 10, 3); ctx.fill(); ctx.stroke();
    ctx.lineWidth = A.lw(0.9); ctx.beginPath(); ctx.moveTo(94, 40); ctx.lineTo(106, 40); ctx.lineTo(116, 176); ctx.lineTo(84, 176); ctx.closePath(); ctx.stroke();
    for (let k = 0; k < 14; k++) { const y = 56 + k * 9, hw = 6 + (y - 40) * 0.066; line(ctx, 100 - hw, y, 100 - hw + (k % 2 ? 4 : 8), y); }
    ctx.lineWidth = A.lw(1.8); ctx.save(); ctx.translate(100, 176); ctx.rotate(0.3); line(ctx, 0, 0, 0, -160); ctx.fillStyle = A.bg; poly(ctx, [[-10, -122], [10, -122], [8, -94], [-8, -94]]); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.lineWidth = A.lw(1.4); circ(ctx, 100, 176, 5); ctx.stroke(); ctx.lineWidth = A.lw(1.4); circ(ctx, 140, 120, 7); ctx.stroke(); line(ctx, 134, 120, 146, 120); line(ctx, 140, 114, 140, 126);
    ctx.lineWidth = A.lw(1.0); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(100, 176, 40 + k * 10, -1.9, -1.25); ctx.stroke(); } ctx.restore(); } });
})(typeof window !== "undefined" ? window : globalThis);

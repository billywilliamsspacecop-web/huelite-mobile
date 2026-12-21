/* Sixth touch-up file (Woodland), so artists never edit the same file. Runs after touchups-5.js. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;
  const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const circ = (ctx, x, y, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); };
  const orig = (id) => P.designs.find((x) => x.id === id).draw;

  // thin single-outline pine for background depth
  function thinPine(ctx, x, baseY, h, w) {
    const top = baseY - h, bot = baseY - 0.12 * h, R = bot - top;
    const tb = [0.40, 0.68, 1.0], hw = [0.30 * w, 0.42 * w, 0.5 * w], notch = [0.12 * w, 0.2 * w];
    const r = [[x, top]];
    for (let i = 0; i < 3; i++) { r.push([x + hw[i], top + tb[i] * R]); if (i < 2) r.push([x + notch[i], top + tb[i] * R]); }
    r.push([x + 0.5, bot]); r.push([x + 0.5, baseY]);
    const l = r.slice(1).reverse().map(([px, py]) => [2 * x - px, py]);
    ctx.beginPath(); r.concat(l).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
  }
  function tuft(ctx, x, y, s, lean) {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 1.2 * s + lean, y - 6 * s, x - 4.5 * s + lean, y - 11 * s);
    ctx.moveTo(x + 1.5, y); ctx.quadraticCurveTo(x + 0.5 * s + lean, y - 8 * s, x + lean * 0.5, y - 14 * s);
    ctx.moveTo(x + 3, y); ctx.quadraticCurveTo(x + 3.5 * s + lean, y - 6 * s, x + 6 * s + lean, y - 10 * s);
    ctx.stroke();
  }

  const tube = (A, w, path) => { const { ctx } = A; ctx.lineCap = "round"; ctx.lineWidth = A.lw(w); ctx.strokeStyle = A.ink; path(); ctx.stroke(); ctx.lineWidth = Math.max(A.lw(0.9), A.lw(w) - 2.8); ctx.strokeStyle = A.bg; path(); ctx.stroke(); ctx.strokeStyle = A.ink; ctx.lineCap = "butt"; };
  const unionCircles = (A, circles, w) => { const { ctx } = A; ctx.fillStyle = A.ink; circles.forEach(([x, y, r]) => { circ(ctx, x, y, r + w / 2); ctx.fill(); }); ctx.fillStyle = A.bg; circles.forEach(([x, y, r]) => { circ(ctx, x, y, Math.max(0.1, r - w / 2)); ctx.fill(); }); };
  P.fix("oak", {
    draw(A) {
      const { ctx, rng } = A; const sc = 0.82;
      // background: small thin pines, kept low so they stay clear of the crown outline
      ctx.save(); ctx.lineJoin = "round"; ctx.lineWidth = A.lw(0.9);
      [[27, 184, 46, 10], [48, 184, 36, 8], [152, 184, 36, 8], [173, 184, 46, 10]].forEach(([x, b, h, w]) => thinPine(ctx, x, b, h, w));
      ctx.restore();
      ctx.save(); ctx.translate(100, 184); ctx.scale(sc, sc); ctx.translate(-100, -184);
      const A2 = Object.assign({}, A, { lw: (w) => A.lw(Math.max(w, 0.9) / sc) });
      // the original oak (same random crown), but with the crown circles slightly fattened so no tiny pockets are left
      ctx.fillStyle = A.bg; ctx.lineWidth = A2.lw(1.8); ctx.beginPath(); ctx.moveTo(78, 184); ctx.bezierCurveTo(86, 170, 90, 150, 88, 120); ctx.lineTo(84, 100); ctx.lineTo(116, 100); ctx.bezierCurveTo(110, 130, 112, 160, 122, 184); ctx.bezierCurveTo(112, 180, 106, 180, 100, 184); ctx.bezierCurveTo(94, 180, 86, 182, 78, 184); ctx.stroke();
      ctx.lineWidth = A2.lw(0.9); for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(90 + k * 4, 178); ctx.bezierCurveTo(92 + k * 3, 150, 94 + k * 3, 130, 90 + k * 4, 102); ctx.stroke(); }
      [[90, 108, -2.2, 40], [110, 108, -0.9, 40], [100, 100, -1.57, 38]].forEach(([x, y, a, L]) => { tube(A2, 7, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); }); });
      const cl = []; [[60, 66, 30], [140, 66, 30], [100, 38, 34], [34, 92, 22], [166, 92, 22], [100, 74, 36], [70, 96, 18], [130, 96, 18]].forEach(([x, y, R]) => { for (let k = 0; k < 9; k++) { const a = rng() * TAU, d = rng() * R * 0.8; cl.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 9 + rng() * 9]); } });
      // fill the pockets: extra solid discs where the circles nearly meet, then the fattened union
      const fat = cl.map(([x, y, r]) => [x, y, r + 4.6]);
      unionCircles(A2, fat, 1.6 / sc);
      ctx.lineWidth = A2.lw(0.9); for (let k = 0; k < 30; k++) { const c = cl[(rng() * cl.length) | 0]; ctx.beginPath(); ctx.arc(c[0], c[1], c[2] * 0.5, 0.2, 1.4); ctx.stroke(); }
      ctx.lineWidth = A2.lw(1.1); line(ctx, 0, 184, 200, 184);
      ctx.restore();
      // grass, only in clear spots away from the trunk and the pine bases
      ctx.save(); ctx.lineWidth = A.lw(1.0);
      [16, 62, 71, 129, 138].forEach((x) => tuft(ctx, x + (rng() - 0.5) * 2, 184, 0.8 + rng() * 0.3, (rng() - 0.5) * 3));
      ctx.restore();
    },
  });

  P.fix("shrooms", {
    draw(A) {
      const { ctx, rng } = A;
      ctx.save(); ctx.lineJoin = "round"; ctx.lineWidth = A.lw(0.9);
      // far ground line with a few thin tufts, and tiny mushrooms behind
      // far ground: a short mound with tufts under each tiny back mushroom
      [82, 140, 176].forEach((x, i) => { const y = [150, 152, 150][i]; ctx.beginPath(); ctx.moveTo(x - 13, y + 0.5); ctx.quadraticCurveTo(x, y - 3.5, x + 13, y + 0.5); ctx.stroke(); tuft(ctx, x - 15, y + 0.5, 0.5, -1); tuft(ctx, x + 13, y + 0.5, 0.5, 1); });
      [[82, 150, 14], [140, 152, 12], [176, 150, 14]].forEach(([x, y, w]) => {
        ctx.beginPath(); ctx.moveTo(x - w * 0.5, y - w * 0.8); ctx.bezierCurveTo(x - w * 0.5, y - w * 1.6, x + w * 0.5, y - w * 1.6, x + w * 0.5, y - w * 0.8); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - w * 0.14, y - w * 0.8); ctx.lineTo(x - w * 0.14, y); ctx.moveTo(x + w * 0.14, y - w * 0.8); ctx.lineTo(x + w * 0.14, y); ctx.stroke();
      });
      ctx.restore();
      // the original mushrooms (gills thinned so small ones do not fuse), grass baseline moved inside the margin
      const ms = [[56, 160, 42, 70], [112, 170, 30, 52], [152, 164, 36, 60], [28, 178, 18, 30], [92, 186, 14, 22]];
      ms.sort((a, b) => a[1] - b[1]);
      ms.forEach(([x, y, w, h]) => {
        const cy = y - h; ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.6);
        ctx.beginPath(); ctx.moveTo(x - w * 0.14, y); ctx.bezierCurveTo(x - w * 0.12, y - h * 0.5, x - w * 0.1, cy + 4, x - w * 0.12, cy); ctx.lineTo(x + w * 0.12, cy); ctx.bezierCurveTo(x + w * 0.1, cy + 4, x + w * 0.12, y - h * 0.5, x + w * 0.14, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.lineWidth = A.lw(0.9); ctx.beginPath(); ctx.ellipse(x, cy + h * 0.3, w * 0.15, h * 0.05, 0, 0, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x, cy, w * 0.5, w * 0.12, 0, 0, TAU); ctx.fill(); ctx.lineWidth = A.lw(1.4); ctx.stroke();
        if (w >= 30) { ctx.lineWidth = A.lw(0.9); for (let k = -5; k <= 5; k += 1) { const gx = x + k * w * 0.085; line(ctx, gx, cy + Math.sqrt(Math.max(0, 1 - (k / 6) ** 2)) * w * 0.1, x + k * w * 0.06, cy + 1); } }
        ctx.beginPath(); ctx.moveTo(x - w * 0.5, cy); ctx.bezierCurveTo(x - w * 0.5, cy - w * 0.55, x + w * 0.5, cy - w * 0.55, x + w * 0.5, cy); ctx.bezierCurveTo(x + w * 0.2, cy - w * 0.1, x - w * 0.2, cy - w * 0.1, x - w * 0.5, cy); ctx.closePath(); ctx.fill(); ctx.lineWidth = A.lw(1.6); ctx.stroke();
        const nsp = w >= 30 ? 4 : 2;
        for (let k = 0; k < nsp; k++) { const sx = x + (k / (nsp - 1 || 1) - 0.5) * w * 0.55 + (rng() - 0.5) * 2, sy = cy - w * (0.2 + (k % 2) * 0.12); circ(ctx, sx, sy, Math.max(1.8, w * (0.045 + rng() * 0.03))); ctx.lineWidth = A.lw(1.0); ctx.stroke(); }
      });
      // mounds and side tufts (off the stems), then a light front grass row inside the margins
      ctx.save(); ctx.lineWidth = A.lw(1.0);
      ms.forEach(([x, y, w]) => {
        const mw = Math.max(10, w * 0.4 + 4);
        ctx.beginPath(); ctx.moveTo(x - mw, y + 1.5); ctx.quadraticCurveTo(x, y - 4, x + mw, y + 1.5); ctx.stroke();
        tuft(ctx, x - mw - 1, y + 2, 0.6, -1.5); tuft(ctx, x + mw - 4, y + 2, 0.6, 1.5);
      });
      [46, 132, 172].forEach((x) => tuft(ctx, x + (rng() - 0.5) * 2, 187, 0.7 + rng() * 0.3, (rng() - 0.5) * 2));
      ctx.restore();
    },
  });
})(typeof window !== "undefined" ? window : globalThis);

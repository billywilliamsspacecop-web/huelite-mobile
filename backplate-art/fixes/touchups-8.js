/* Eighth touch-up file (Desert and Dogs), so artists never edit the same file. Runs after touchups-7.js. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;
  const circ = (c, x, y, r) => { c.beginPath(); c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
  const line = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const star = (c, x, y, s) => { c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke(); };
  const tube = (A, w, path) => { const { ctx } = A; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = A.lw(w); ctx.strokeStyle = A.ink; path(); ctx.stroke(); ctx.lineWidth = Math.max(A.lw(0.9), A.lw(w) - 2.8); ctx.strokeStyle = A.bg; path(); ctx.stroke(); ctx.strokeStyle = A.ink; ctx.lineCap = "butt"; ctx.lineJoin = "miter"; };
  const sun = (A, x, y, r) => { const { ctx } = A; ctx.lineWidth = A.lw(1.6); circ(ctx, x, y, r); ctx.stroke(); ctx.lineWidth = A.lw(0.9); for (let k = 0; k < 24; k++) { const a = k * TAU / 24; line(ctx, x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4), x + Math.cos(a) * (r + 8 + (k % 2) * 5), y + Math.sin(a) * (r + 8 + (k % 2) * 5)); } };
  const fillStroke = (A, w) => { const { ctx } = A; ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(w); ctx.stroke(); };
  const ellP = (A, x, y, rx, ry, rot, w) => { const { ctx } = A; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); fillStroke(A, w); };
  const bez = (p, t) => { const u = 1 - t; return [u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0], u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]]; };
  function tuft(A, x, y, s, lean, w) {
    const { ctx } = A; ctx.lineWidth = A.lw(w || 1.0); ctx.beginPath();
    ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 1.2 * s + lean, y - 6 * s, x - 4.5 * s + lean, y - 11 * s);
    ctx.moveTo(x + 1.5, y); ctx.quadraticCurveTo(x + 0.5 * s + lean, y - 8 * s, x + lean * 0.5, y - 14 * s);
    ctx.moveTo(x + 3, y); ctx.quadraticCurveTo(x + 3.5 * s + lean, y - 6 * s, x + 6 * s + lean, y - 10 * s);
    ctx.stroke();
  }
  // a filled dune band: crest sine, closed down to baseY
  function dune(A, y0, amp, freq, ph, baseY, x0, x1, w) {
    const { ctx } = A; ctx.beginPath(); ctx.moveTo(x0, baseY);
    for (let x = x0; x <= x1; x += 3) ctx.lineTo(x, y0 - amp * (0.5 + 0.5 * Math.sin(x * freq + ph)));
    ctx.lineTo(x1, baseY); ctx.closePath(); fillStroke(A, w);
  }
  const clampA = (A, s) => Object.assign({}, A, { lw: (w) => A.lw(Math.max(w, 0.9) / s) });

  /* ================= SCORPION ================= */
  P.fix("scorpion", {
    name: "Scorpion",
    note: "A scorpion from above: two open pincers, segmented body, eight legs and a jointed tail curling over to the stinger.",
    draw(A) {
      const { ctx } = A, cx = 100;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      // legs (four per side), drawn first so the body covers their roots
      ctx.lineWidth = A.lw(1.6);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const y = 96 + k * 11;
        ctx.beginPath(); ctx.moveTo(cx + s * 10, y); ctx.lineTo(cx + s * (30 + k * 1.5), y - 9 + k * 2); ctx.lineTo(cx + s * (43 + k * 3), y + 7 + k * 3.5); ctx.stroke();
      }
      // pincers
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(cx, 0); ctx.scale(s, 1);
        tube(A, 5, () => { ctx.beginPath(); ctx.moveTo(8, 88); ctx.quadraticCurveTo(22, 78, 32, 66); });
        ctx.translate(36, 58); ctx.rotate(-0.5);
        ellP(A, -5.5, -14, 6, 14, 0.26, 1.6);
        ellP(A, 5.5, -14, 6, 14, -0.26, 1.6);
        ellP(A, 0, 0, 12, 10, 0, 1.6);
        ctx.restore();
      }
      // body: carapace with eyes, then overlapping body plates
      ellP(A, cx, 100, 15, 16, 0, 1.7);
      ctx.fillStyle = A.ink; circ(ctx, cx - 5, 94, 1.9); ctx.fill(); circ(ctx, cx + 5, 94, 1.9); ctx.fill();
      [[119, 15, 9], [128, 14.5, 9], [137, 13, 8.5], [145, 11, 8]].forEach(([y, rx, ry]) => ellP(A, cx, y, rx, ry, 0, 1.6));
      // tail: nine segments along a curling spine, tip first so the thicker base sits on top
      const sp1 = [[100, 150], [102, 174], [126, 184], [142, 168]], sp2 = [[142, 168], [166, 152], [170, 126], [156, 104]];
      const at = (t) => (t < 0.5 ? bez(sp1, t * 2) : bez(sp2, (t - 0.5) * 2));
      const N = 15;
      for (let i = N - 1; i >= 0; i--) {
        const t = 0.04 + (i / (N - 1)) * 0.92, p = at(t), q = at(Math.min(1, t + 0.02)), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
        ellP(A, p[0], p[1], 8.4 - i * 0.2, 8 - i * 0.24, a, 1.5);
      }
      // stinger: bulb and a hooked barb
      const e = at(0.96), e2 = at(1), a = Math.atan2(e2[1] - e[1], e2[0] - e[0]);
      ctx.save(); ctx.translate(e2[0], e2[1]); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(6, 0, 7, 5, 0, 0, TAU); fillStroke(A, 1.5);
      ctx.beginPath(); ctx.moveTo(11, -3.5); ctx.quadraticCurveTo(21, -4, 21, 7); ctx.quadraticCurveTo(17, 1, 11, 3.5); ctx.closePath(); fillStroke(A, 1.5);
      ctx.restore();
    },
  });

  /* ================= PRICKLY PEAR ================= */
  const pearDraw = P.designs.find((x) => x.id === "pear").draw;
  P.fix("pear", {
    draw(A) {
      const { ctx, rng } = A;
      // dunes in the background, then the plant lifted onto a ground line
      ctx.save(); ctx.lineJoin = "round";
      ctx.lineWidth = A.lw(1.1);
      dune(A, 150, 26, 0.022, 0.4, 215, -10, 210, 1.1);
      dune(A, 162, 16, 0.035, 2.0, 215, -10, 210, 1.1);
      ctx.restore();
      ctx.save(); ctx.translate(100, 180); ctx.scale(0.78, 0.78); ctx.translate(-100, -200);
      pearDraw(clampA(A, 0.78));
      ctx.restore();
      // ground, grass and small desert plants
      ctx.lineWidth = A.lw(1.6); line(ctx, -10, 177.7, 210, 177.7);
      [18, 34, 168, 182].forEach((x) => tuft(A, x + (rng() - 0.5) * 3, 177.7, 0.8, (rng() - 0.5) * 3));
      // pebbles
      ctx.lineWidth = A.lw(1.1); [[50, 186, 4], [118, 187, 5], [150, 185, 3.4]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.stroke(); });
    },
  });

  /* ================= OASIS ================= */
  P.fix("oasis", {
    draw(A) {
      const { ctx } = A;
      sun(A, 38, 36, 12);
      ctx.lineJoin = "round";
      // dunes all around
      dune(A, 112, 16, 0.034, 1.0, 140, -10, 210, 1.3);
      dune(A, 128, 12, 0.05, 3.2, 150, -10, 210, 1.3);
      // palm: trunk and fronds (as in the original)
      const palm = (x, y, lean, h) => {
        const top = [x + lean, y - h];
        tube(A, 7, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.1, y - h * 0.6, top[0], top[1]); });
        ctx.lineWidth = A.lw(0.9);
        for (let k = 1; k < 9; k++) { const t = k / 9, px = x + (top[0] - x) * t * t * 0.9, py = y - h * t; line(ctx, px - 3, py, px + 3, py + 1); }
        for (let k = 0; k < 9; k++) {
          const a = -Math.PI + (k + 0.5) * Math.PI / 9, L = 32 + (k % 2) * 6;
          ctx.lineWidth = A.lw(1.2); ctx.beginPath(); ctx.moveTo(top[0], top[1]);
          ctx.quadraticCurveTo(top[0] + Math.cos(a) * L * 0.6, top[1] + Math.sin(a) * L * 0.9 - 6, top[0] + Math.cos(a) * L, top[1] + Math.sin(a) * L * 0.5 + 16); ctx.stroke();
          ctx.lineWidth = A.lw(0.9);
          for (let q = 1; q < 6; q++) { const t = q / 6, px = top[0] + Math.cos(a) * L * t, py = top[1] + (Math.sin(a) * L * 0.9 - 6) * 2 * t * (1 - t) + (Math.sin(a) * L * 0.5 + 16) * t * t; line(ctx, px, py, px + Math.cos(a) * 3, py + 6); line(ctx, px, py, px + Math.cos(a) * 3, py - 5); }
        }
      };
      // sandy bank across the middle, palms planted on it, water in front
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.moveTo(-10, 150); ctx.bezierCurveTo(50, 144, 150, 156, 210, 148); ctx.stroke();
      palm(62, 148, -10, 70); palm(142, 150, 10, 82); palm(102, 146, 4, 58);
      [[62, 148], [142, 150], [102, 146]].forEach(([x, y]) => { tuft(A, x - 8, y + 1, 0.7, -1.5); tuft(A, x + 7, y + 1, 0.7, 1.5); });
      // pond in front of the bank
      ctx.fillStyle = A.bg; ctx.beginPath(); ctx.ellipse(100, 170, 72, 15, 0, 0, TAU); fillStroke(A, 1.4);
      ctx.lineWidth = A.lw(0.9);
      for (let k = 0; k < 3; k++) { const y = 165 + k * 5; ctx.beginPath(); for (let x = 58; x <= 142; x += 3) { const hw = Math.sqrt(Math.max(0, 1 - ((y - 170) / 15) ** 2)) * 68; if (Math.abs(x - 100) < hw && A.fbm(x * 0.1, k * 2, 2) > 0.36) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
    },
  });

  /* ================= FETCH ================= */
  P.fix("fetch", {
    draw(A) {
      const { ctx } = A;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // dashed throw arc trailing behind the disc, and speed streaks right behind it
      ctx.setLineDash([3, 4]); ctx.lineWidth = A.lw(0.9);
      ctx.beginPath(); ctx.moveTo(18, 100); ctx.bezierCurveTo(32, 60, 62, 34, 96, 36); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = A.lw(1.2); [[56, 56, 90], [64, 66, 92], [74, 76, 90]].forEach(([x1, y, x2]) => line(ctx, x1, y, x2, y));
      // flying disc
      ctx.save(); ctx.translate(144, 62); ctx.rotate(-0.25);
      ctx.beginPath(); ctx.ellipse(0, 0, 40, 12, 0, 0, TAU); fillStroke(A, 1.6);
      for (const f of [0.78, 0.55, 0.3]) { ctx.lineWidth = A.lw(1.0); ctx.beginPath(); ctx.ellipse(0, -1, 40 * f, 12 * f, 0, 0, TAU); ctx.stroke(); }
      ctx.lineWidth = A.lw(1.0); ctx.beginPath(); ctx.ellipse(0, 6, 40, 10, 0, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.restore();
      // tennis ball with two curved seams
      const bx = 64, by = 134, br = 34;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); fillStroke(A, 1.8);
      ctx.save(); ctx.beginPath(); ctx.arc(bx, by, br - 0.5, 0, TAU); ctx.clip();
      ctx.translate(bx, by); ctx.rotate(-0.5); ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.arc(-1.42 * br, 0, 1.0 * br, -1.0, 1.0); ctx.stroke();
      ctx.beginPath(); ctx.arc(1.42 * br, 0, 1.0 * br, Math.PI - 1.0, Math.PI + 1.0); ctx.stroke();
      ctx.restore();
      // a proper stick: tapered, slightly bent, with a side twig and bark marks
      const sp = [[96, 186], [126, 180], [158, 168], [188, 146]];
      const ribbon = (S, w0, w1) => { const L = [], R = []; S.forEach((p, i) => { const q = S[Math.min(S.length - 1, i + 1)], o = S[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy), h = w0 + (w1 - w0) * i / (S.length - 1); L.push([p[0] - dy / l * h, p[1] + dx / l * h]); R.push([p[0] + dy / l * h, p[1] - dx / l * h]); }); return [L, R]; };
      const sampled = []; for (let i = 0; i <= 30; i++) sampled.push(bez(sp, i / 30));
      // twig first (the stick covers its root)
      const tb = bez(sp, 0.5), twig = [tb, [tb[0] + 4, tb[1] - 9], [tb[0] + 8, tb[1] - 20], [tb[0] + 8, tb[1] - 30]];
      const tS = []; for (let i = 0; i <= 10; i++) tS.push(bez([twig[0], twig[1], twig[2], twig[3]], i / 10));
      const [tL, tR] = ribbon(tS, 2.6, 1.6);
      ctx.beginPath(); tL.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.arc(tS[10][0], tS[10][1], 1.6, Math.atan2(tS[10][1] - tS[9][1], tS[10][0] - tS[9][0]) + Math.PI / 2, Math.atan2(tS[10][1] - tS[9][1], tS[10][0] - tS[9][0]) - Math.PI / 2, true); tR.slice().reverse().forEach((p) => ctx.lineTo(p[0], p[1])); fillStroke(A, 1.5);
      const [L, R] = ribbon(sampled, 4.6, 3.0);
      ctx.beginPath(); L.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.arc(sampled[30][0], sampled[30][1], 3.0, Math.atan2(sampled[30][1] - sampled[29][1], sampled[30][0] - sampled[29][0]) + Math.PI / 2, Math.atan2(sampled[30][1] - sampled[29][1], sampled[30][0] - sampled[29][0]) - Math.PI / 2, true);
      R.slice().reverse().forEach((p) => ctx.lineTo(p[0], p[1]));
      ctx.arc(sampled[0][0], sampled[0][1], 4.6, Math.atan2(sampled[1][1] - sampled[0][1], sampled[1][0] - sampled[0][0]) - Math.PI / 2, Math.atan2(sampled[1][1] - sampled[0][1], sampled[1][0] - sampled[0][0]) + Math.PI / 2, true);
      ctx.closePath(); fillStroke(A, 1.6);
      // bark marks
      ctx.lineWidth = A.lw(0.9); [0.2, 0.34, 0.68, 0.82].forEach((t) => { const p = bez(sp, t), q = bez(sp, t + 0.03); const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); line(ctx, p[0] - dy / l * 1.6, p[1] + dx / l * 1.6, p[0] + dy / l * 1.6, p[1] - dx / l * 1.6); });
    },
  });

  /* ================= DOGHOUSE (set-3 redraw plus detail) ================= */
  const seg = (A, x1, y1, x2, y2, w) => { const c = A.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = A.lw(w); c.stroke(); };
  function bonePts(half, R, d, sh) {
    const a = Math.sqrt(R * R - (d - sh / 2) ** 2), b = Math.sqrt(R * R - d * d), pts = [];
    const f1 = Math.atan2(d - sh / 2, -a), f2 = TAU + Math.atan2(d, b), g1 = -Math.atan2(d, b), g2 = Math.atan2(-(d - sh / 2), -a) + TAU;
    pts.push([half - a, -sh / 2]);
    for (let i = 0; i <= 24; i++) { const t = f1 + (f2 - f1) * i / 24; pts.push([half + Math.cos(t) * R, -d + Math.sin(t) * R]); }
    for (let i = 0; i <= 24; i++) { const t = g1 + (g2 - g1) * i / 24; pts.push([half + Math.cos(t) * R, d + Math.sin(t) * R]); }
    return pts.concat(pts.map((q) => [-q[0], q[1]]).reverse());
  }
  function bone(A, x, y, half, R, d, sh, w) {
    const ctx = A.ctx, pts = bonePts(half, R, d, sh);
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(x + q[0], y + q[1]) : ctx.moveTo(x + q[0], y + q[1]))); ctx.closePath();
    ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(w); ctx.stroke();
  }
  const rrect = (A, x, y, w, h, r, lw) => { const c = A.ctx; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); fillStroke(A, lw); };
  P.fix("doghouse", {
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      const O = [[16, 96], [100, 26], [184, 96]], I = [[28, 104], [100, 44], [172, 104]];
      const roofY = (x) => 44 + Math.abs(x - 100) * (60 / 72);
      seg(A, 36, 98, 36, 176, 1.9); seg(A, 164, 98, 164, 176, 1.9);
      for (const x of [52, 68, 132, 148]) seg(A, x, roofY(x) + 7, x, 176, 1.1);
      ctx.fillStyle = A.ink;
      [44, 60, 140, 156].forEach((x) => { circ(ctx, x, roofY(x) + 16, 1.2); ctx.fill(); circ(ctx, x, 168, 1.2); ctx.fill(); });
      ctx.beginPath(); ctx.moveTo(O[0][0], O[0][1]); ctx.lineTo(O[1][0], O[1][1]); ctx.lineTo(O[2][0], O[2][1]); ctx.lineTo(I[2][0], I[2][1]); ctx.lineTo(I[1][0], I[1][1]); ctx.lineTo(I[0][0], I[0][1]); ctx.closePath();
      fillStroke(A, 2);
      ctx.lineWidth = A.lw(1.1); ctx.beginPath();
      for (const [a, b, c, d] of [[O[0], O[1], I[0], I[1]], [O[2], O[1], I[2], I[1]]]) for (let t = 0.1; t < 0.95; t += 0.1) {
        ctx.moveTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); ctx.lineTo(c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t);
      }
      ctx.stroke();
      [[42, 118], [138, 118]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.rect(x, y, 20, 22); fillStroke(A, 1.5);
        seg(A, x + 10, y, x + 10, y + 22, 1.1); seg(A, x, y + 11, x + 20, y + 11, 1.1);
        seg(A, x - 2, y + 24, x + 22, y + 24, 1.5);
      });
      const door = (r, w) => { ctx.beginPath(); ctx.moveTo(100 - r, 176); ctx.lineTo(100 - r, 142); ctx.arc(100, 142, r, Math.PI, 0); ctx.lineTo(100 + r, 176); ctx.lineWidth = A.lw(w); ctx.stroke(); };
      ctx.beginPath(); ctx.rect(78, 120, 44, 55); ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink;
      door(22, 1.9); door(15, 1.2);
      bone(A, 100, 70, 15, 5.4, 4, 6, 1.5);
      seg(A, 90, 78, 90, 93, 1.0); seg(A, 110, 78, 110, 93, 1.0);
      rrect(A, 80, 93, 40, 17, 3, 1.5);
      seg(A, 88, 99, 112, 99, 1.1); seg(A, 92, 104.5, 108, 104.5, 1.1);
      seg(A, 16, 176, 184, 176, 1.9);
      tuft(A, 24, 176, 0.8, -1); tuft(A, 176, 176, 0.8, 1);
      ctx.beginPath(); ctx.moveTo(138, 162); ctx.quadraticCurveTo(139, 176, 146, 176); ctx.lineTo(166, 176); ctx.quadraticCurveTo(173, 176, 174, 162); ctx.closePath(); fillStroke(A, 1.5);
      ctx.beginPath(); ctx.ellipse(156, 162, 18, 3.6, 0, 0, TAU); fillStroke(A, 1.5);
      seg(A, 141, 169, 171, 169, 1.0);
    },
  });
})(typeof window !== "undefined" ? window : globalThis);

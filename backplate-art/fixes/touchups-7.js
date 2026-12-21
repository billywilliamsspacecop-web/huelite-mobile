/* Seventh touch-up file (Insects), so artists never edit the same file. Runs after touchups-6.js. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;

  /* ---------- helpers (copied: fix files cannot see each other's closures) ---------- */
  function smoothTo(ctx, pts, closed) {
    const n = pts.length, g = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
  }
  function crv(A, pts, w, o) {
    o = o || {}; const ctx = A.ctx;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); smoothTo(ctx, pts, o.closed); if (o.closed) ctx.closePath();
    if (o.halo) { ctx.lineWidth = A.lw(w) + o.halo; ctx.strokeStyle = A.bg; ctx.stroke(); ctx.strokeStyle = A.ink; }
    if (o.fill) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (o.solid) ctx.fill();
    if (w) { ctx.lineWidth = A.lw(w); ctx.stroke(); }
  }
  function shp(A, segs, w, o) {
    o = o || {}; const ctx = A.ctx;
    ctx.beginPath(); ctx.moveTo(segs[0][0][0], segs[0][0][1]);
    for (const s of segs) { if (s.length === 2) ctx.lineTo(s[1][0], s[1][1]); else smoothTo(ctx, s, false); }
    ctx.closePath();
    if (o.halo) { ctx.lineWidth = A.lw(w) + o.halo; ctx.strokeStyle = A.bg; ctx.stroke(); ctx.strokeStyle = A.ink; }
    if (o.fill) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (o.solid) ctx.fill();
    if (w) { ctx.lineWidth = A.lw(w); ctx.stroke(); }
  }
  function ell(A, x, y, rx, ry, rot, w, o) {
    o = o || {}; const ctx = A.ctx; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (o.halo) { ctx.lineWidth = A.lw(w) + o.halo; ctx.strokeStyle = A.bg; ctx.stroke(); ctx.strokeStyle = A.ink; }
    if (o.fill) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (o.solid) ctx.fill();
    if (w) { ctx.lineWidth = A.lw(w); ctx.stroke(); }
  }
  const circ = (A, x, y, r, w, o) => ell(A, x, y, r, r, 0, w, o);
  const dot = (A, x, y, r) => { A.ctx.beginPath(); A.ctx.arc(x, y, r, 0, TAU); A.ctx.fill(); };
  const seg = (A, x1, y1, x2, y2, w) => { const c = A.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = A.lw(w); c.stroke(); };
  const mir = (pts, cx) => pts.map((p) => [2 * (cx === undefined ? 100 : cx) - p[0], p[1]]);
  const both = (f) => { f(1); f(-1); };
  const side = (pts, s, cx) => s > 0 ? pts : mir(pts, cx);

  /* ---------- dragonfly: the original, wings spread well apart ---------- */
  P.fix("dragonfly", {
    name: "Dragonfly",
    note: "A dragonfly from above: segmented abdomen, big eyes, four veined wings spread wide and apart.",
    draw(A) {
      const { ctx } = A;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // [pivot y, rotation, length]; fore wings sweep up, hind wings sweep down
      for (const s of [-1, 1]) for (const [y, rot, L] of [[72, -0.36, 80], [92, 0.3, 74]]) {
        ctx.save(); ctx.translate(100, y); ctx.scale(s, 1); ctx.rotate(rot);
        ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.4);
        ctx.beginPath(); ctx.moveTo(4, 0); ctx.bezierCurveTo(L * 0.3, -14, L * 0.8, -12, L, -2); ctx.bezierCurveTo(L * 0.8, 10, L * 0.3, 10, 4, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.lineWidth = A.lw(0.9);
        for (const o of [-6, -1, 4]) { ctx.beginPath(); ctx.moveTo(6, o * 0.5); ctx.quadraticCurveTo(L * 0.5, o - 4, L * 0.95, o * 0.2 - 1); ctx.stroke(); }
        for (let k = 1; k < 11; k++) { ctx.beginPath(); ctx.moveTo(k * L / 11, -9 + k * 0.4); ctx.lineTo(k * L / 11 + 1.5, 7 - k * 0.4); ctx.stroke(); }
        ctx.restore();
      }
      ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.ellipse(100, 82, 6, 16, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 11; k++) { const y = 96 + k * 8.4; ctx.beginPath(); ctx.ellipse(100, y, 3.4 - k * 0.1, 5.4, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
      seg(A, 100, 186, 100, 194, 1.4);
      for (const s of [-1, 1]) { ctx.fillStyle = A.bg; circ(A, 100 + s * 6.5, 52, 7, 1.6, { fill: true }); circ(A, 100 + s * 6.5, 52, 3.4, 0.9); }
      circ(A, 100, 58, 5, 1.6, { fill: true });
    },
  });

  /* ---------- ladybug: the original composition, the redrawn ladybug ---------- */
  P.fix("ladybug", {
    name: "Ladybugs",
    note: "One large ladybug with split wing cases and seven spots, two small ones, on veined leaves.",
    draw(A) {
      const { ctx } = A;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const leaf = (x, y, L, rot) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.lineWidth = A.lw(1.1);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(L * 0.3, -L * 0.34, L * 0.8, -L * 0.28, L, 0); ctx.bezierCurveTo(L * 0.8, L * 0.28, L * 0.3, L * 0.34, 0, 0); ctx.stroke();
        seg(A, 0, 0, L * 0.96, 0, 1.1);
        for (let k = 1; k < 7; k++) {
          const w = L * 0.14 * Math.sin(k / 7 * Math.PI) + 2;
          seg(A, k * L / 7.4, 0, k * L / 7.4 + L * 0.1, -w, 0.9); seg(A, k * L / 7.4, 0, k * L / 7.4 + L * 0.1, w, 0.9);
        }
        ctx.restore();
      };
      leaf(16, 176, 158, -0.42); leaf(186, 22, 130, 2.5);
      // a ladybug (redraw style) at (cx,cy), size sc (1 = about 45 mm half-height), rotation rot
      const bug = (cx, cy, sc, rot, big) => {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
        const p = (x, y) => [x * sc, y * sc], pp = (a) => a.map((q) => p(q[0], q[1]));
        const lw = (w) => big ? w : Math.max(0.9, w * 0.8);
        ell(A, 0, -3 * sc, 47 * sc, 54 * sc, 0, 0, { fill: true }); // clear knock-out around the bug
        both((s) => { for (const [y, dy] of [[-12, -10], [4, 2], [20, 14]]) crv(A, pp([[s * 22, y], [s * 33, y + dy * 0.2], [s * 39, y + dy]]), lw(1.6)); });
        ell(A, 0, -30 * sc, 14 * sc, 11 * sc, 0, lw(1.6), { fill: true });
        both((s) => crv(A, pp([[s * 5, -39], [s * 11, -48], [s * 19, -50]]), lw(1.2)));
        ell(A, 0, 6 * sc, 33 * sc, 36 * sc, 0, lw(1.8), { fill: true });
        seg(A, 0, -29 * sc, 0, 42 * sc, lw(1.4));
        shp(A, [[p(-17, -24), p(-10, -17), p(10, -17), p(17, -24)], [p(17, -24), p(12, -30), p(0, -33), p(-12, -30), p(-17, -24)]], lw(1.4), { fill: true });
        for (const [x, y, r] of [[-16, -2, 5.2], [16, -2, 5.2], [-20, 18, 4.6], [20, 18, 4.6], [-9, 32, 3.8], [9, 32, 3.8]]) dot(A, x * sc, y * sc, Math.max(1.3, r * sc));
        if (big) { dot(A, -7, -28, 2); dot(A, 7, -28, 2); }
        ctx.restore();
      };
      bug(100, 108, 1.2, 0.15, true);
      bug(166, 164, 0.4, -0.5, false);
      bug(34, 38, 0.36, 2.2, false);
    },
  });

  /* ---------- bee: honeycomb all around, tilted, more detail ---------- */
  P.fix("bee", {
    name: "Bee in the honeycomb",
    note: "A tilted bee with striped body, fuzzy thorax, veined wings, legs and antennae sitting in a honeycomb of hexagon cells that spreads outward.",
    draw(A) {
      const { ctx } = A;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // honeycomb: cells (pointy-top) in rings around the centre, only whole cells
      const s = 14.5, dx = s * Math.sqrt(3), R = 3;
      const hex = (x, y, w, r) => { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.lineWidth = A.lw(w); ctx.stroke(); };
      for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) {
        if (Math.abs(q + r) > R) continue;
        const x = 100 + dx * (q + r / 2), y = 100 + dx * 0.866 * r * 1.0 * (2 / Math.sqrt(3)) * 0.866 / 0.866 * 0 + 1.5 * s * r;
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
        if (ring >= 2) hex(x, y, 1.3, s - 0.4);
        if (ring === R) hex(x, y, 1.3, s - 0.4);
      }
      // body, tilted about the centre
      ctx.save(); ctx.translate(100, 102); ctx.rotate(-0.38); ctx.scale(0.86, 0.86); ctx.translate(-100, -100);
      // wings first, legs after them (with a clear knock-out), then the body on top
      both((sd) => {
        ell(A, 100 + sd * 36, 70, 34, 16, sd * -0.52, 2.0, { fill: true, halo: 6 });
        crv(A, side([[110, 78], [126, 70], [142, 62], [156, 55]], sd), 1.3);
        crv(A, side([[112, 76], [128, 72], [144, 70]], sd), 1.3);
        crv(A, side([[114, 80], [128, 76]], sd), 1.3);
        ell(A, 100 + sd * 34, 100, 26, 11, sd * -0.12, 2.0, { fill: true, halo: 6 });
        crv(A, side([[112, 100], [128, 99], [142, 98]], sd), 1.3);
        crv(A, side([[114, 96], [128, 93], [140, 91]], sd), 1.3);
      });
      both((sd) => {
        for (const pts of [[[110, 96], [136, 110], [158, 120]], [[108, 100], [134, 124], [154, 146]], [[106, 104], [124, 134], [138, 162]]]) {
          crv(A, side(pts, sd), 2.0, { halo: 5 });
          const f = side([pts[2]], sd)[0]; dot(A, f[0], f[1], 1.6);
        }
      });
      // abdomen with bands
      ell(A, 100, 134, 25, 35, 0, 2.2, { fill: true, halo: 6 });
      ctx.save(); ctx.beginPath(); ctx.ellipse(100, 134, 24.5, 34.5, 0, 0, TAU); ctx.clip();
      for (const y of [118, 137, 156]) ctx.fillRect(70, y, 60, 9);
      ctx.restore();
      shp(A, [[[95, 168], [105, 168]], [[105, 168], [100, 182]], [[100, 182], [95, 168]]], 1.4, { solid: true, halo: 8 });
      // thorax with fuzz
      ell(A, 100, 86, 18, 17, 0, 2.2, { fill: true, halo: 6 });
      for (let k = 0; k < 16; k++) { const a = k * TAU / 16; if (Math.sin(a) < -0.7) continue; seg(A, 100 + Math.cos(a) * 18, 86 + Math.sin(a) * 17, 100 + Math.cos(a) * 22.5, 86 + Math.sin(a) * 21.5, 1.2); }
      ell(A, 100, 60, 13, 12, 0, 2.2, { fill: true, halo: 6 });
      ell(A, 93.5, 58, 3.2, 4.4, 0, 0, { solid: true }); ell(A, 106.5, 58, 3.2, 4.4, 0, 0, { solid: true });
      both((sd) => { crv(A, side([[104, 50], [110, 40], [118, 34], [126, 32]], sd), 1.6, { halo: 5 }); dot(A, side([[126, 32]], sd)[0][0], 32, 2.4); });
      ctx.restore();
    },
  });

  /* ---------- firefly jar: standing on real ground ---------- */
  P.fix("jar", {
    name: "Firefly jar",
    note: "A mason jar of fireflies standing on the ground, with a contact shadow, soil, grass behind and in front, and fireflies outside.",
    draw(A) {
      const { ctx } = A;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      let sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      const gy = (x) => 180 + 1.6 * Math.sin(x / 15);
      const blade = (x, y, h, lean, w, halo) => {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
        if (halo) { ctx.lineWidth = A.lw(w) + 2.4; ctx.strokeStyle = A.bg; ctx.stroke(); ctx.strokeStyle = A.ink; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h); }
        ctx.lineWidth = A.lw(w); ctx.stroke();
      };
      // night sky
      for (let k = 0; k < 12; k++) { const x = 16 + r() * 168, y = 14 + r() * 22; const t = 1.3 + r() * 1.3; seg(A, x - t, y, x + t, y, 0.9); seg(A, x, y - t, x, y + t, 0.9); }
      // grass behind the jar
      for (let x = 14; x <= 188; x += 4.2 + r() * 2.6) { const h = 16 + r() * 18; blade(x, gy(x) + 0.5, h, (r() - 0.5) * 12, 1.0); }
      // jar (same shape as before, standing on the ground)
      ctx.save(); ctx.translate(0, -6);
      ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(62, 66); ctx.bezierCurveTo(46, 76, 44, 96, 44, 110); ctx.lineTo(44, 170); ctx.quadraticCurveTo(44, 184, 58, 184); ctx.lineTo(142, 184); ctx.quadraticCurveTo(156, 184, 156, 170); ctx.lineTo(156, 110); ctx.bezierCurveTo(156, 96, 154, 76, 138, 66); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(60, 44, 80, 22, 3); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 8; k++) seg(A, 66 + k * 9.6, 47, 66 + k * 9.6, 63, 0.9);
      for (let k = 0; k < 3; k++) seg(A, 62, 70 + k * 3.6, 138, 70 + k * 3.6, 0.9);
      ctx.lineWidth = A.lw(0.9); ctx.beginPath(); ctx.moveTo(52, 100); ctx.quadraticCurveTo(50, 140, 52, 172); ctx.stroke();
      // fireflies in the jar
      for (const [x, y] of [[66, 106], [100, 98], [134, 110], [82, 134], [120, 140], [64, 160], [100, 164], [140, 162]]) {
        circ(A, x, y, 7, 1.0); ell(A, x, y, 2.2, 3.6, 0.5, 1.2); seg(A, x - 1, y - 2, x - 5, y - 5, 1.0); seg(A, x + 1, y - 2, x + 5, y - 6, 1.0);
      }
      ctx.restore();
      // ground line and soil
      ctx.beginPath(); for (let x = 12; x <= 188; x += 2) { const y = gy(x) + 1; x === 12 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.lineWidth = A.lw(1.6); ctx.stroke();
      ctx.beginPath(); for (let x = 12; x <= 188; x += 2) { const y = gy(x) + 6; x === 12 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.lineWidth = A.lw(1.0); ctx.stroke();
      // contact shadow under the jar
      ell(A, 100, 182, 62, 4.6, 0, 1.4, { fill: true });
      // soil specks
      for (let k = 0; k < 16; k++) { const x = 18 + r() * 164; const y = gy(x) + 3.5; seg(A, x, y, x + 2 + r() * 3, y, 1.0); }
      // grass in front of the jar base, below the shadow
      for (const [x, h, l] of [[22, 12, -3], [28, 9, 2], [172, 9, -2], [178, 13, 3], [184, 8, 2]]) blade(x, 188, h, l, 1.2, true);
      // fireflies outside the jar
      for (const [x, y] of [[24, 66], [22, 104], [176, 72], [178, 108], [32, 124], [168, 124]]) {
        circ(A, x, y, 4.4, 0.9); circ(A, x, y, 1.5, 0.9);
      }
    },
  });
})(typeof window !== "undefined" ? window : globalThis);

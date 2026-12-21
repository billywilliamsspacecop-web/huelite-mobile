/* Redrawn designs, set 3 (PBArt.fix calls): Insects, Desert, Dogs. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;

  /* ---------- helpers ---------- */
  // continue the current path through pts (pts[0] is the current point) with a smooth Catmull-Rom curve
  function smoothTo(ctx, pts, closed) {
    const n = pts.length, g = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
  }
  // smooth open or closed curve through points
  function crv(A, pts, w, o) {
    o = o || {}; const ctx = A.ctx;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); smoothTo(ctx, pts, o.closed); if (o.closed) ctx.closePath();
    if (o.halo) { ctx.lineWidth = A.lw(w) + o.halo; ctx.strokeStyle = A.bg; ctx.stroke(); ctx.strokeStyle = A.ink; }
    if (o.fill) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (o.solid) { ctx.fill(); }
    if (w) { ctx.lineWidth = A.lw(w); ctx.stroke(); }
  }
  // shape made of several smooth pieces joined at sharp corners (each piece starts where the last ended)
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
  const lerp = (a, b, t) => a + (b - a) * t;
  const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; };

  // dense Catmull-Rom sampling through pts (open), `per` samples per span
  function dense(pts, per) {
    const n = pts.length, g = (i) => pts[Math.max(0, Math.min(n - 1, i))], out = [];
    for (let i = 0; i < n - 1; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      for (let k = 0; k < per; k++) out.push(bez(p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2, k / per));
    }
    out.push(pts[n - 1]); return out;
  }
  // tapered ribbon along spine S (dense points) with half-widths hw(i/(n-1)); round caps optional
  function ribbon(A, S, hw, w, o) {
    o = o || {}; const ctx = A.ctx, n = S.length, Lp = [], Rp = [];
    const tg = (i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    for (let i = 0; i < n; i++) { const t = tg(i), h = hw(i / (n - 1)); Lp.push([S[i][0] - t[1] * h, S[i][1] + t[0] * h]); Rp.push([S[i][0] + t[1] * h, S[i][1] - t[0] * h]); }
    ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(Lp[i][0], Lp[i][1]);
    const te = tg(n - 1), ae = Math.atan2(te[1], te[0]), he = hw(1);
    if (o.capEnd !== false && he > 0.3) { for (let k = 1; k <= 10; k++) { const a = ae + Math.PI / 2 - k * Math.PI / 10; ctx.lineTo(S[n - 1][0] + Math.cos(a) * he, S[n - 1][1] + Math.sin(a) * he); } }
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]);
    const ts = tg(0), as = Math.atan2(ts[1], ts[0]), hs = hw(0);
    if (o.capStart !== false && hs > 0.3) { for (let k = 1; k <= 10; k++) { const a = as - Math.PI / 2 - k * Math.PI / 10; ctx.lineTo(S[0][0] + Math.cos(a) * hs, S[0][1] + Math.sin(a) * hs); } }
    ctx.closePath();
    if (o.fill !== false) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (o.solid) ctx.fill();
    ctx.lineWidth = A.lw(w); ctx.stroke();
  }
  // polygon with rounded corners
  function rpoly(A, pts, r, w, o) {
    o = o || {}; const ctx = A.ctx, n = pts.length; ctx.beginPath();
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]); ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ctx.arcTo(p[0], p[1], mid(p, q)[0], mid(p, q)[1], r); }
    ctx.closePath();
    if (o.fill !== false) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (w) { ctx.lineWidth = A.lw(w); ctx.stroke(); }
  }

  // dog bone outline points (centred, along x): shaft half-length `half`, knob circles of radius R at +-d, shaft width sh
  function bonePts(half, R, d, sh) {
    const a = Math.sqrt(R * R - (d - sh / 2) ** 2), b = Math.sqrt(R * R - d * d), pts = [];
    const f1 = Math.atan2(d - sh / 2, -a), f2 = TAU + Math.atan2(d, b), g1 = -Math.atan2(d, b), g2 = Math.atan2(-(d - sh / 2), -a) + TAU;
    pts.push([half - a, -sh / 2]);
    for (let i = 0; i <= 24; i++) { const t = f1 + (f2 - f1) * i / 24; pts.push([half + Math.cos(t) * R, -d + Math.sin(t) * R]); }
    for (let i = 0; i <= 24; i++) { const t = g1 + (g2 - g1) * i / 24; pts.push([half + Math.cos(t) * R, d + Math.sin(t) * R]); }
    const mx = pts.map((p) => [-p[0], p[1]]).reverse();
    return pts.concat(mx);
  }
  function bone(A, x, y, ang, half, R, d, sh, w, o) {
    o = o || {}; const ctx = A.ctx, pts = bonePts(half, R, d, sh), c = Math.cos(ang), sn = Math.sin(ang);
    ctx.beginPath(); pts.forEach((p, i) => { const X = x + p[0] * c - p[1] * sn, Y = y + p[0] * sn + p[1] * c; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath();
    if (o.fill !== false && !o.solid) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    if (o.solid) ctx.fill();
    if (w) { ctx.lineWidth = A.lw(w); ctx.stroke(); }
  }

  /* =================== INSECTS =================== */
  P.fix("butterfly", {
    name: "Butterfly",
    note: "A symmetrical butterfly with veined fore and hind wings, eye spots, a border of dots and curled antennae.",
    draw(A) {
      const { ctx } = A;
      both((s) => {
        const S = (p) => side(p, s);
        // hindwing first (tucks under the forewing)
        const hw = [[102, 102], [132, 103], [155, 116], [163, 140], [153, 163], [133, 171], [117, 158], [107, 134], [102, 122]];
        crv(A, S(hw), 1.6, { closed: true, fill: true });
        const fw = [[102, 96], [122, 64], [146, 40], [167, 30], [177, 41], [176, 66], [160, 88], [138, 100], [116, 104], [102, 103]];
        crv(A, S(fw), 1.6, { closed: true, fill: true });
        // fore wing veins
        for (const v of [[[110, 94], [130, 76], [146, 58], [158, 42]], [[110, 98], [134, 88], [154, 76], [166, 62]], [[108, 101], [128, 98], [146, 92], [158, 84]]]) crv(A, S(v), 1.0);
        // hind wing veins
        for (const v of [[[108, 112], [126, 118], [142, 130], [150, 144]], [[108, 118], [122, 134], [132, 150], [134, 162]]]) crv(A, S(v), 1.0);
        // eye spots
        const e1 = S([[158, 60]])[0], e2 = S([[137, 142]])[0];
        circ(A, e1[0], e1[1], 5.5, 1.3); dot(A, e1[0], e1[1], 2.3);
        circ(A, e2[0], e2[1], 6, 1.3); dot(A, e2[0], e2[1], 2.4);
      });
      // body
      ell(A, 100, 108, 4.4, 24, 0, 1.6, { fill: true });
      ell(A, 100, 76, 5.6, 5.6, 0, 1.6, { fill: true });
      both((s) => {
        crv(A, side([[97.5, 72], [94, 56], [88, 44], [80, 38]], s), 1.2);
        const e = side([[80, 38]], s)[0]; dot(A, e[0], e[1], 2.2);
      });
    },
  });

  P.fix("dragonfly", {
    name: "Dragonfly",
    note: "A dragonfly from above with four large veined wings, big eyes and a segmented tail.",
    draw(A) {
      const { ctx } = A;
      both((s) => {
        const S = (p) => side(p, s);
        const hw = [[106, 76], [136, 74], [160, 80], [178, 94], [172, 106], [146, 108], [120, 98], [106, 90]];
        crv(A, S(hw), 1.5, { closed: true, fill: true });
        for (const v of [[[108, 82], [138, 82], [160, 88], [172, 97]], [[108, 87], [130, 92], [150, 98], [164, 103]]]) crv(A, S(v), 1.0);
        const fw = [[106, 62], [132, 46], [158, 36], [178, 36], [176, 48], [156, 58], [132, 66], [106, 72]];
        crv(A, S(fw), 1.5, { closed: true, fill: true });
        for (const v of [[[108, 62], [134, 51], [156, 44], [168, 41]], [[108, 68], [134, 59], [154, 52], [166, 47]]]) crv(A, S(v), 1.0);
        const t = S([[170, 38.5]])[0]; // pterostigma
        ell(A, t[0], t[1], 4, 1.6, s > 0 ? -0.35 : 0.35, 0, { solid: true });
      });
      // abdomen
      shp(A, [[[95, 86], [96.4, 110], [97.2, 140], [98.2, 170]], [[98.2, 170], [101.8, 170]], [[101.8, 170], [102.8, 140], [103.6, 110], [105, 86]]], 1.5, { fill: true });
      for (let y = 100; y <= 160; y += 12) { const hw = 4.2 - (y - 100) * 0.019; seg(A, 100 - hw + 1.2, y, 100 + hw - 1.2, y, 1.0); }
      ell(A, 100, 72, 9.5, 15, 0, 1.6, { fill: true });
      ell(A, 100, 46, 13, 8.5, 0, 1.6, { fill: true });
      dot(A, 93.5, 46, 2.6); dot(A, 106.5, 46, 2.6);
    },
  });

  P.fix("ladybug", {
    name: "Ladybug on a leaf",
    note: "One large ladybug with split wing cases and seven spots, resting on a veined leaf.",
    draw(A) {
      const { ctx } = A;
      // leaf
      const lf = [[100, 14], [128, 30], [150, 60], [157, 100], [148, 140], [124, 166], [100, 180]];
      shp(A, [lf.concat([]), mir(lf).reverse()], 1.8);
      seg(A, 100, 180, 100, 193, 2.0);
      const hwid = (y) => { for (let i = 1; i < lf.length; i++) if (y <= lf[i][1]) { const t = (y - lf[i - 1][1]) / (lf[i][1] - lf[i - 1][1]); return lerp(lf[i - 1][0], lf[i][0], t) - 100; } return 0; };
      crv(A, [[100, 180], [100, 120], [100, 60], [100, 24]], 1.4);
      for (const y of [52, 176, 162]) both((s) => {
        const ye = y - 22, w = hwid(ye) * 0.74;
        crv(A, side([[101, y], [100 + w * 0.5, y - 12], [100 + w, ye]], s), 1.1);
      });
      ell(A, 100, 102, 47, 47, 0, 0, { fill: true });
      // ladybug
      ctx.save(); ctx.translate(100, 102);
      const L = (x, y) => [x, y];
      // legs
      both((s) => {
        for (const [y, dy] of [[-12, -10], [4, 2], [20, 14]]) {
          crv(A, [[s * 22, y], [s * 33, y + dy * 0.2], [s * 39, y + dy]], 1.6, {});
        }
      });
      ell(A, 0, -30, 14, 11, 0, 1.6, { fill: true });          // head
      both((s) => { crv(A, [[s * 5, -39], [s * 11, -48], [s * 19, -50]], 1.2); });
      ell(A, 0, 6, 33, 36, 0, 1.8, { fill: true });             // wing cases
      seg(A, 0, -29, 0, 42, 1.4);
      // pronotum shield
      shp(A, [[[-17, -24], [-10, -17], [10, -17], [17, -24]], [[17, -24], [12, -30], [0, -33], [-12, -30], [-17, -24]]], 1.4, { fill: true });
      for (const [x, y, r] of [[-16, -2, 5.2], [16, -2, 5.2], [-20, 18, 4.6], [20, 18, 4.6], [-9, 32, 3.8], [9, 32, 3.8], [0, 12, 0]]) { if (r) dot(A, x, y, r); }
      dot(A, -7, -28, 2); dot(A, 7, -28, 2);
      ctx.restore();
    },
  });

  P.fix("bee", {
    name: "Bee in a hexagon",
    note: "A bee seen from above with striped body, round veined wings and curled antennae, framed by a honeycomb hexagon.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; const x = 100 + Math.cos(a) * 88, y = 100 + Math.sin(a) * 88; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.lineWidth = A.lw(2.2); ctx.stroke();
      ctx.save(); ctx.translate(100, 100); ctx.scale(0.84, 0.84); ctx.translate(-100, -100);
      both((s) => {
        ell(A, 100 + s * 36, 70, 34, 16, s * -0.52, 1.6, { fill: true });
        crv(A, side([[110, 78], [126, 70], [142, 62], [156, 55]], s), 1.0);
        ell(A, 100 + s * 34, 100, 26, 11, s * -0.12, 1.6, { fill: true });
        crv(A, side([[112, 100], [128, 99], [142, 98]], s), 1.0);
      });
      ell(A, 100, 134, 25, 35, 0, 1.8, { fill: true });
      ctx.save(); ctx.beginPath(); ctx.ellipse(100, 134, 24.5, 34.5, 0, 0, TAU); ctx.clip();
      for (const y of [118, 137, 156]) ctx.fillRect(70, y, 60, 9);
      ctx.restore();
      shp(A, [[[95, 168], [105, 168]], [[105, 168], [100, 180]], [[100, 180], [95, 168]]], 1.2, { solid: true });
      ell(A, 100, 86, 18, 17, 0, 1.8, { fill: true });
      ell(A, 100, 60, 13, 12, 0, 1.8, { fill: true });
      ell(A, 93.5, 58, 3.2, 4.4, 0, 0, { solid: true }); ell(A, 106.5, 58, 3.2, 4.4, 0, 0, { solid: true });
      both((s) => { crv(A, side([[104, 50], [110, 40], [118, 34], [126, 32]], s), 1.3); dot(A, side([[126, 32]], s)[0][0], 32, 2.2); });
      ctx.restore();
    },
  });

  P.fix("web", {
    name: "Orb web & spider",
    note: "An orb web with twelve spokes and a sagging capture spiral, with a spider hanging below on a thread.",
    draw(A) {
      const { ctx } = A, cx = 100, cy = 76, N = 12, R = 62;
      for (let k = 0; k < N; k++) { const a = -Math.PI / 2 + k * TAU / N; seg(A, cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 1.3); }
      for (const rr of [11, 21, 31, 41, 51, 61]) {
        ctx.beginPath(); ctx.lineWidth = A.lw(1.1);
        for (let k = 0; k < N; k++) {
          const a1 = -Math.PI / 2 + k * TAU / N, a2 = a1 + TAU / N, am = (a1 + a2) / 2, q = rr * 0.93 / Math.cos(TAU / N / 2);
          if (k === 0) ctx.moveTo(cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr);
          ctx.quadraticCurveTo(cx + Math.cos(am) * q, cy + Math.sin(am) * q, cx + Math.cos(a2) * rr, cy + Math.sin(a2) * rr);
        }
        ctx.stroke();
      }
      circ(A, cx, cy, 5, 1.3, { fill: true });
      // spider
      seg(A, 100, cy + R, 100, 150, 1.1);
      both((s) => {
        for (const [st, kn, ft] of [[[104, 156], [114, 146], [124, 150]], [[105, 159], [118, 154], [128, 162]], [[105, 162], [118, 168], [126, 178]], [[103, 165], [112, 176], [116, 188]]])
          crv(A, side([st, kn, ft], s), 1.4);
      });
      ell(A, 100, 174, 9, 12, 0, 1.6, { fill: true });
      ell(A, 100, 157, 6.2, 6.2, 0, 1.6, { fill: true });
      dot(A, 97.5, 155.5, 1.3); dot(A, 102.5, 155.5, 1.3);
    },
  });

  P.fix("beetle", {
    name: "Rhino beetle",
    note: "A horned rhinoceros beetle from above: grooved wing cases, shield, a joined horn and six jointed legs.",
    draw(A) {
      const { ctx } = A;
      both((s) => {
        for (const [st, kn, ft, ts] of [[[72, 92], [50, 84], [38, 64], [30, 56]], [[62, 122], [42, 118], [28, 132], [20, 134]], [[66, 154], [48, 162], [38, 180], [34, 188]]]) {
          crv(A, side([st, kn, ft], s), 2.8);
          const k = side([kn], s)[0]; dot(A, k[0], k[1], 2.6);
          const a = side([ft], s)[0], b = side([ts], s)[0]; seg(A, a[0], a[1], b[0], b[1], 1.6);
        }
      });
      shp(A, [[[94, 62], [87, 54], [90, 47], [96, 44]], [[96, 44], [96, 28], [97, 16], [100, 10]], [[100, 10], [103, 16], [104, 28], [104, 44]], [[104, 44], [110, 47], [113, 54], [106, 62]]], 1.8, { fill: true });
      dot(A, 91, 54, 1.7); dot(A, 109, 54, 1.7);
      ell(A, 100, 130, 40, 50, 0, 1.8, { fill: true });
      seg(A, 100, 100, 100, 179, 1.4);
      for (const a of [13, 26]) both((s) => crv(A, side([[100 + a, 104], [103 + a, 130], [100 + a - 1, 156], [100 + a * 0.55, 173]], s), 1.2));
      crv(A, [[67, 94], [70, 76], [84, 64], [100, 60], [116, 64], [130, 76], [133, 94], [116, 100], [100, 101], [84, 100]], 1.8, { closed: true, fill: true });
    },
  });

  P.fix("snail", {
    name: "Snail",
    note: "A garden snail with a round shell and spiral whorls, a smiling face, two eye stalks and a smooth foot.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, -8);
      for (const [a, b, c] of [[[162, 94], [158, 78], [154, 62]], [[176, 96], [180, 80], [182, 64]]]) { crv(A, [a, b, c], 1.8); circ(A, c[0], c[1] - 2, 4.2, 1.5, { fill: true }); }
      crv(A, [[58, 171], [84, 162], [114, 154], [146, 136], [158, 108], [166, 92], [180, 94], [186, 108], [182, 128], [180, 148], [172, 168], [150, 175], [100, 176]], 1.8, { closed: true, fill: true });
      dot(A, 172, 106, 2.6); dot(A, 182, 106, 2.6);
      crv(A, [[170, 118], [177, 123], [184, 118]], 1.4);
      const cx = 92, cy = 104, R = 46;
      circ(A, cx, cy, R, 1.9, { fill: true });
      ctx.beginPath();
      const T = 2.2 * TAU;
      for (let i = 0; i <= 200; i++) { const t = i / 200 * T, r = 5 + 27 * t / T, a = t - 0.5; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.lineWidth = A.lw(1.7); ctx.stroke();
      circ(A, cx, cy, 36, 1.4);
      ctx.restore();
    },
  });

  P.fix("jar", {
    name: "Firefly jar",
    note: "A mason jar glowing with five fireflies, with grass behind it and a few fireflies outside.",
    draw(A) {
      const { ctx } = A;
      seg(A, 22, 170, 178, 170, 1.4);
      for (const [x, h, l] of [[26, 46, -10], [36, 64, -6], [45, 34, -4], [155, 34, 4], [164, 64, 6], [174, 46, 10]]) crv(A, [[x, 170], [x + l * 0.2, 170 - h * 0.55], [x + l, 170 - h]], 1.5);
      const L = [[66, 56], [63, 67], [55, 80], [54, 100], [54, 148], [59, 162], [74, 169]];
      shp(A, [L, [[74, 169], [126, 169]], mir(L).reverse()], 1.9, { fill: true });
      ctx.beginPath(); ctx.roundRect(60, 34, 80, 22, 4); ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(1.9); ctx.stroke();
      for (let x = 70; x <= 130; x += 10) seg(A, x, 40, x, 50, 1.2);
      crv(A, [[63, 90], [61, 104], [61, 124]], 1.3);
      const fly = (x, y, glow) => {
        circ(A, x, y, glow, 1.1);
        ell(A, x - 5.2, y - 3.6, 6.2, 2.9, -0.65, 1.1);
        ell(A, x + 5.2, y - 3.6, 6.2, 2.9, 0.65, 1.1);
        ell(A, x, y + 1.5, 3.2, 5, 0, 0, { solid: true });
      };
      for (const [x, y] of [[80, 98], [119, 92], [99, 126], [76, 148], [122, 144]]) fly(x, y, 13);
      for (const [x, y] of [[30, 62], [172, 80], [166, 36]]) fly(x, y, 12);
    },
  });

  P.fix("moth", {
    name: "Caterpillar on a leaf",
    note: "A fat segmented caterpillar arching over a pointed leaf, with a smiling face and antennae.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, -9);
      const top = [[20, 174], [50, 162], [100, 156], [150, 162], [180, 174]], bot = [[180, 174], [150, 188], [100, 192], [50, 188], [20, 174]];
      shp(A, [top, bot], 1.8, { fill: true });
      seg(A, 20, 174, 180, 174, 1.4);
      for (const x of [58, 88, 118]) { crv(A, [[x, 174], [x + 6, 168], [x + 12, 164]], 1.1); crv(A, [[x, 174], [x + 6, 180], [x + 12, 184]], 1.1); }
      ctx.restore();
      // centres at equal spacing along a bezier arch
      const B = [[34, 146], [30, 54], [126, 40], [158, 136]], N = 800, cum = [0], P0 = [];
      for (let i = 0; i <= N; i++) { const p = bez(B[0], B[1], B[2], B[3], i / N); P0.push(p); if (i) cum.push(cum[i - 1] + Math.hypot(p[0] - P0[i - 1][0], p[1] - P0[i - 1][1])); }
      const L = cum[N], sp = L / 9.3, at = (d) => { let i = 0; while (i < N && cum[i] < d) i++; return P0[i]; };
      const pts = []; for (let i = 0; i < 9; i++) pts.push(at(i * sp)); pts.push(at(L));
      const r = sp * 0.72, last = pts.length - 1;
      // legs
      for (let i = 0; i < last; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty);
        let nx = -ty / l, ny = tx / l; if (ny < 0) { nx = -nx; ny = -ny; }
        const [x, y] = pts[i];
        for (const k of [-1, 1]) seg(A, x + k * 5 * (tx / l) + nx * (r - 3), y + k * 5 * (ty / l) + ny * (r - 3), x + k * 5 * (tx / l) + nx * (r + 5), y + k * 5 * (ty / l) + ny * (r + 5), 1.8);
      }
      for (let i = 0; i < last; i++) { const [x, y] = pts[i]; circ(A, x, y, r, 1.8, { fill: true }); circ(A, x, y - 1, 2.3, 0, { solid: true }); }
      const [hx, hy] = pts[last];
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(0.2);
      for (const [a, b, c] of [[[0, -17], [4, -29], [14, -35]], [[9, -14], [18, -23], [28, -25]]]) { crv(A, [a, b, c], 1.3); dot(A, c[0], c[1], 2.2); }
      circ(A, 0, 0, r * 1.2, 1.9, { fill: true });
      dot(A, -6, -3, 2.6); dot(A, 6, -3, 2.6);
      crv(A, [[-6, 6], [0, 10], [6, 6]], 1.3);
      ctx.restore();
    },
  });

  P.fix("ants", {
    name: "Ant",
    note: "One large ant from above: three clean body parts in a line, six equal jointed legs and two matching elbowed antennae.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, 8);
      both((s) => {
        for (const [st, kn, ft] of [[[93, 58], [68, 42], [46, 56]], [[91, 68], [60, 68], [38, 92]], [[93, 78], [66, 96], [50, 128]]]) crv(A, side([st, kn, ft], s), 2.0);
        crv(A, side([[94, 30], [84, 14], [66, 10], [52, 22]], s), 1.6);
      });
      ell(A, 100, 128, 23, 33, 0, 1.9, { fill: true });
      for (const y of [112, 128, 144]) crv(A, [[80, y - 2], [100, y + 6], [120, y - 2]], 1.3);
      circ(A, 100, 92, 4.6, 1.7, { fill: true });
      ell(A, 100, 70, 12, 17, 0, 1.9, { fill: true });
      ell(A, 100, 40, 16, 14, 0, 1.9, { fill: true });
      dot(A, 91, 36, 2.6); dot(A, 109, 36, 2.6);
      both((s) => { crv(A, side([[93, 28], [91, 21], [96, 18]], s), 1.6); });
      ctx.restore();
    },
  });

  /* =================== DESERT =================== */
  // tube-style cactus: all ink strokes first, then all bg strokes, so joins merge into one outline
  function cactus(A, parts, lwOut) {
    const ctx = A.ctx;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const [pts, w] of parts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.lineWidth = w; ctx.strokeStyle = A.ink; ctx.stroke(); }
    for (const [pts, w] of parts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.lineWidth = w - 2 * A.lw(lwOut); ctx.strokeStyle = A.bg; ctx.stroke(); }
    ctx.strokeStyle = A.ink;
  }

  P.fix("saguaro", {
    name: "Saguaro",
    note: "Three separate saguaro cacti with raised arms, ribs, a low sun and a ground line.",
    draw(A) {
      const { ctx } = A, ink = 1.8;
      A.lw(ink);
      const big = [[[[100, 186], [100, 34]], 24], [[[100, 112], [72, 112], [72, 76]], 16], [[[100, 98], [128, 98], [128, 62]], 16]];
      const left = [[[[34, 186], [34, 100]], 18], [[[34, 140], [52, 140], [52, 112]], 12]];
      const right = [[[[166, 186], [166, 108]], 18], [[[166, 134], [148, 134], [148, 116]], 12]];
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 200, 170); ctx.clip();
      cactus(A, left, ink); cactus(A, right, ink); cactus(A, big, ink);
      ctx.restore();
      for (const x of [94, 106]) { seg(A, x, 38, x, 82, 1.1); seg(A, x, 128, x, 160, 1.1); }
      seg(A, 72, 82, 72, 104, 1.1); seg(A, 128, 68, 128, 90, 1.1);
      seg(A, 34, 106, 34, 160, 1.1); seg(A, 166, 114, 166, 160, 1.1);
      seg(A, 52, 118, 52, 132, 1.1);
      seg(A, 14, 170, 186, 170, 1.8);
      // sun
      circ(A, 158, 50, 12, 1.5);
      for (let k = 0; k < 12; k++) { const a = k * TAU / 12; seg(A, 158 + Math.cos(a) * 17, 50 + Math.sin(a) * 17, 158 + Math.cos(a) * 22, 50 + Math.sin(a) * 22, 1.3); }
    },
  });

  P.fix("dunes", {
    name: "Dunes",
    note: "Layered sand dunes under a pale sun, framed in a round window, with rippled shading on the leeward slopes.",
    draw(A) {
      const { ctx } = A, cx = 100, cy = 100, R = 84;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
      circ(A, 132, 62, 15, 1.5);
      const layers = [[100, 8, 26, 0.5, 66, 130], [120, 9, 28, 1.5, 36, 100], [140, 10, 26, 2.4, 92, 160], [160, 8, 30, 3.3, 0, 0], [178, 6, 24, 4.1, 0, 0]];
      const f = (k, x) => { const [y, a, l, ph] = layers[k]; return y + a * Math.sin(x / l + ph); };
      layers.forEach((L, k) => {
        const pts = []; for (let x = 10; x <= 190; x += 6) pts.push([x, f(k, x)]);
        ctx.beginPath(); ctx.moveTo(10, 200); ctx.lineTo(10, pts[0][1]); smoothTo(ctx, pts, false); ctx.lineTo(190, 200); ctx.closePath();
        ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); smoothTo(ctx, pts, false); ctx.lineWidth = A.lw(1.7); ctx.stroke();
        if (k < 3) for (const d of [7]) {
          const q = []; for (let x = 10; x <= 190; x += 6) q.push([x, f(k, x) + d]);
          ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); smoothTo(ctx, q, false); ctx.lineWidth = A.lw(1.1); ctx.stroke();
        }
      });
      ctx.restore();
      circ(A, cx, cy, R, 2.2);
    },
  });

  P.fix("mesa", {
    name: "Mesa country",
    note: "Three flat-topped buttes with rock strata lines, a low sun and a ground line.",
    draw(A) {
      const { ctx } = A;
      circ(A, 150, 50, 14, 1.5);
      const butte = (pts, r, strata) => {
        rpoly(A, pts, r, 1.9);
        ctx.save(); rpoly(A, pts, r, 0, { fill: false }); ctx.clip();
        for (const y of strata) seg(A, 0, y, 200, y, 1.2);
        ctx.restore();
        rpoly(A, pts, r, 1.9, { fill: false });
      };
      butte([[150, 116], [182, 116], [186, 172], [138, 172]], 3, [128, 140, 154]);
      butte([[22, 92], [50, 92], [52, 112], [60, 172], [16, 172], [20, 112]], 3, [108, 122, 138, 154]);
      butte([[78, 58], [128, 58], [130, 92], [146, 102], [152, 172], [48, 172], [56, 102], [76, 92]], 4, [74, 90, 116, 132, 148]);
      seg(A, 14, 172, 188, 172, 1.8);
    },
  });

  P.fix("agave", {
    name: "Potted agave",
    note: "A side-view agave rosette of nine plain pointed leaves with midribs, growing from a clay pot.",
    draw(A) {
      const { ctx } = A;
      const leaves = [[-84, 60], [84, 60], [-62, 74], [62, 74], [-42, 88], [42, 88], [-22, 100], [22, 100], [0, 116]];
      for (const [deg, L] of leaves) {
        const th = deg * Math.PI / 180, d = [Math.sin(th), -Math.cos(th)], bx = 100 + Math.sin(th) * 9, by = 148;
        const tip = [bx + d[0] * L, by + d[1] * L + Math.abs(Math.sin(th)) * L * 0.28];
        const ctl = [bx + d[0] * L * 0.55, by + d[1] * L * 0.62];
        const S = []; for (let i = 0; i <= 28; i++) { const t = i / 28, u = 1 - t; S.push([u * u * bx + 2 * u * t * ctl[0] + t * t * tip[0], u * u * by + 2 * u * t * ctl[1] + t * t * tip[1]]); }
        ribbon(A, S, (t) => 9.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8), 1.7, { capStart: false, capEnd: false });
        crv(A, S.filter((_, i) => i >= 2 && i <= 22), 1.0);
      }
      // pot
      rpoly(A, [[66, 150], [134, 150], [134, 164], [66, 164]], 4, 1.9);
      rpoly(A, [[72, 164], [128, 164], [118, 192], [82, 192]], 4, 1.9);
      seg(A, 76, 176, 124, 176, 1.2);
    },
  });


  P.fix("skull", {
    name: "Cow skull",
    note: "A bleached cow skull seen from the front: sweeping horns, deep eye sockets, nostrils, cheek lines and a forehead crack.",
    draw(A) {
      const { ctx } = A;
      both((s) => {
        const sp = dense(side([[78, 70], [50, 68], [30, 72], [18, 58], [15, 38]], s), 10);
        ribbon(A, sp, (t) => 8 * Math.pow(1 - t, 0.8) + 0.7, 1.8);
        // horn grooves
        const g = dense(side([[66, 68], [46, 67], [30, 70], [21, 60]], s), 8);
        crv(A, g.filter((_, i) => i % 2 === 0), 1.0);
      });
      const R = [[120, 36], [132, 56], [130, 80], [121, 100], [115, 118], [118, 138], [118, 154], [108, 166]];
      crv(A, [[100, 32]].concat(R, [[100, 169]], mir(R).reverse()), 1.9, { closed: true, fill: true });
      ell(A, 84, 86, 8, 10.5, 0.15, 0, { solid: true }); ell(A, 116, 86, 8, 10.5, -0.15, 0, { solid: true });
      ell(A, 92, 148, 3.6, 7, -0.2, 0, { solid: true }); ell(A, 108, 148, 3.6, 7, 0.2, 0, { solid: true });
      crv(A, [[100, 38], [97, 49], [102, 58], [99, 70]], 1.3);
      crv(A, [[99.5, 52], [92, 56]], 1.1);
      both((s) => { crv(A, side([[88, 104], [90, 120], [93, 132]], s), 1.3); });
      seg(A, 50, 178, 150, 178, 1.6);
    },
  });

  P.fix("rattler", {
    name: "Rattlesnake",
    note: "A coiled rattlesnake with diamond markings, a raised head with an eye and nostril, and a segmented rattle at the centre of the coil.",
    draw(A) {
      const { ctx } = A, cx = 80, cy = 118, ry = 1, r0 = 22, k = 3.2, Th = 1.8 * TAU;
      const spiral = (th) => { const r = r0 + k * th, f = Th - th; return [cx + Math.cos(f) * r, cy + Math.sin(f) * r * ry]; };
      const S = []; for (let i = 0; i <= 240; i++) S.push(spiral(i / 240 * Th));
      const E = S[S.length - 1];
      const neck = []; for (let i = 1; i <= 20; i++) neck.push(bez(E, [E[0], E[1] - 20], [E[0] - 8, E[1] - 30], [E[0] + 4, E[1] - 46], i / 20));
      const body = S.concat(neck);
      let L = 0; const cum = [0]; for (let i = 1; i < body.length; i++) { L += Math.hypot(body[i][0] - body[i - 1][0], body[i][1] - body[i - 1][1]); cum.push(L); }
      const hwf = (t) => { const s = t * L; return s < 40 ? 2.6 + (6 - 2.6) * s / 40 : (s > L - 40 ? 6 - 0.8 * (s - (L - 40)) / 40 : 6); };
      // rattle beads on the inward continuation of the spiral
      for (const [th, a, b] of [[-1.35, 4.2, 3.4], [-0.9, 5.2, 4.2], [-0.45, 6.2, 5]]) {
        const p = [cx + Math.cos(Th - th) * (r0 + k * th), cy + Math.sin(Th - th) * (r0 + k * th) * ry];
        const q = [cx + Math.cos(Th - th - 0.05) * (r0 + k * (th + 0.05)), cy + Math.sin(Th - th - 0.05) * (r0 + k * (th + 0.05)) * ry];
        ell(A, p[0], p[1], a, b, Math.atan2(q[1] - p[1], q[0] - p[0]) * -1 + Math.atan2(q[1] - p[1], q[0] - p[0]) * 2, 1.4, { fill: true });
      }
      ribbon(A, body, hwf, 1.8);
      for (let s = 30; s < L - 26; s += 15.5) {
        let i = 1; while (cum[i] < s) i++;
        const p = body[i], a = body[i - 1], b = body[Math.min(i + 1, body.length - 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty), ux = tx / l, uy = ty / l;
        ctx.beginPath(); ctx.moveTo(p[0] + ux * 5, p[1] + uy * 5); ctx.lineTo(p[0] - uy * 3.1, p[1] + ux * 3.1); ctx.lineTo(p[0] - ux * 5, p[1] - uy * 5); ctx.lineTo(p[0] + uy * 3.1, p[1] - ux * 3.1); ctx.closePath(); ctx.fill();
      }
      // head
      const hx = E[0] + 8, hy = E[1] - 50;
      crv(A, [[hx - 8, hy + 8], [hx - 6, hy - 6], [hx + 6, hy - 11], [hx + 20, hy - 7], [hx + 30, hy + 2], [hx + 20, hy + 10], [hx + 4, hy + 14]], 1.9, { closed: true, fill: true });
      dot(A, hx + 8, hy - 2, 2.2); dot(A, hx + 23, hy - 1, 1.5);
    },
  });


  P.fix("scorpion", {
    name: "Scorpion",
    note: "A scorpion from above: segmented body, two big pincers, eight angled legs and a tail arched around to a hooked stinger.",
    draw(A) {
      const { ctx } = A, X = 82, m = (p) => mir([p], X)[0];
      const M = (pts) => mir(pts, X);
      // legs (behind the body)
      both((s) => {
        for (const [st, kn, ft] of [[[70, 86], [52, 78], [40, 64]], [[70, 94], [48, 90], [32, 86]], [[70, 102], [48, 104], [32, 114]], [[72, 110], [52, 120], [40, 138]]])
          crv(A, s > 0 ? st.length ? [st, kn, ft] : [] : M([st, kn, ft]), 2.2);
      });
      // tail, drawn before the body
      const tail = dense([[82, 148], [88, 170], [112, 184], [144, 176], [162, 148], [164, 114], [150, 88]], 12);
      ribbon(A, tail, (t) => 7 - 1.6 * t, 1.8);
      for (let i = 14; i < tail.length - 8; i += 14) {
        const a = tail[i - 1], b = tail[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty), hw = 7 - 1.6 * i / (tail.length - 1);
        seg(A, tail[i][0] - ty / l * hw, tail[i][1] + tx / l * hw, tail[i][0] + ty / l * hw, tail[i][1] - tx / l * hw, 1.3);
      }
      ribbon(A, dense([[150, 88], [145, 76], [134, 68], [124, 72]], 10), (t) => 5.4 * (1 - t) + 0.5, 1.7);
      // abdomen plates, back to front
      [[148, 10, 5.6], [140, 11.5, 6.2], [131, 13, 6.8], [122, 14.5, 7.2], [112, 16, 7.6]].forEach(([y, rx, ry]) => ell(A, X, y, rx, ry, 0, 1.8, { fill: true }));
      // pincers
      both((s) => {
        const S = (p) => s > 0 ? p : M(p);
        const arm = dense(S([[76, 82], [60, 70], [50, 56]]), 10);
        ribbon(A, arm, () => 4.2, 1.7);
        const hand = S([[46, 46]])[0]; ell(A, hand[0], hand[1], 11, 9, s > 0 ? -0.9 : 0.9, 1.8, { fill: true });
        ribbon(A, dense(S([[42, 38], [32, 28], [36, 12]]), 10), (t) => 5.2 * (1 - t) + 1.0, 1.7);
        ribbon(A, dense(S([[53, 36], [50, 24], [43, 12]]), 10), (t) => 4.6 * (1 - t) + 1.0, 1.7);
      });
      // head shield
      ell(A, X, 90, 20, 22, 0, 1.9, { fill: true });
      dot(A, X - 6, 82, 2); dot(A, X + 6, 82, 2);
    },
  });

  P.fix("pear", {
    name: "Prickly pear",
    note: "A prickly pear cactus of six oval pads dotted with spine clusters and three ripe fruits.",
    draw(A) {
      const { ctx } = A;
      const pads = [
        [100, 64, 15, 21, 0],
        [46, 56, 17, 24, -0.5], [154, 56, 17, 24, 0.5],
        [66, 106, 22, 29, -0.42], [134, 106, 22, 29, 0.42], [100, 108, 18, 25, 0], [100, 152, 30, 34, 0],
      ];
      const fruit = (x, y, rot) => {
        ell(A, x, y, 7, 10, rot, 1.6, { fill: true });
        ell(A, x + Math.sin(rot) * 10, y - Math.cos(rot) * 10, 4.2, 2, rot, 1.4, { fill: true });
        dot(A, x, y + 1, 1.3);
      };
      fruit(26, 36, -0.8); fruit(174, 38, 0.8); fruit(100, 30, 0);
      pads.forEach(([x, y, rx, ry, rot], i) => {
        ell(A, x, y, rx, ry, rot, 1.9, { fill: true });
        const c = Math.cos(rot), sn = Math.sin(rot);
        for (let v = -ry; v <= ry; v += 10) for (let u = -rx; u <= rx; u += 10) {
          const uu = u + ((Math.round(v / 10) & 1) ? 5 : 0);
          if ((uu / (rx - 7)) ** 2 + (v / (ry - 7)) ** 2 > 1) continue;
          dot(A, x + uu * c - v * sn, y + uu * sn + v * c, 1.4);
        }
      });
    },
  });

  P.fix("oasis", {
    name: "Oasis",
    note: "Two date palms with bold curved fronds beside a clear pool, with a long dune ridge and sun behind.",
    draw(A) {
      const { ctx } = A;
      circ(A, 150, 40, 13, 1.5);
      ell(A, 100, 168, 72, 15, 0, 1.8);
      crv(A, [[70, 168], [82, 164], [94, 168]], 1.3); crv(A, [[108, 172], [120, 168], [132, 172]], 1.3);
      const palm = (base, ctl, crown, scale, tw) => {
        const trunk = []; for (let i = 0; i <= 30; i++) trunk.push(bez(base, [base[0] + (ctl[0] - base[0]) * 0.6, base[1] + (ctl[1] - base[1]) * 0.9], [crown[0] + (ctl[0] - crown[0]) * 0.5, crown[1] + 24], crown, i / 30));
        ribbon(A, trunk, (t) => tw * (1 - 0.35 * t), 1.8, { capEnd: false });
        for (let i = 4; i < trunk.length - 3; i += 4) {
          const a = trunk[i - 1], b = trunk[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty), h = tw * (1 - 0.35 * i / 30) * 0.7;
          seg(A, trunk[i][0] - ty / l * h, trunk[i][1] + tx / l * h, trunk[i][0] + ty / l * h, trunk[i][1] - tx / l * h, 1.1);
        }
        const fr = scale > 0.7 ? [[180, 50], [145, 56], [105, 52], [75, 52], [35, 56], [0, 50]] : [[175, 54], [125, 56], [90, 58], [55, 56], [5, 54]];
        fr.forEach(([deg, L]) => {
          const th = deg * Math.PI / 180, d = [Math.cos(th), -Math.sin(th)], l = L * scale;
          const tip = [crown[0] + d[0] * l, crown[1] + d[1] * l + (Math.abs(Math.cos(th)) * l * 0.55)];
          const c1 = [crown[0] + d[0] * l * 0.55, crown[1] + d[1] * l * 0.55 - l * 0.32];
          const S = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; S.push([u * u * crown[0] + 2 * u * t * c1[0] + t * t * tip[0], u * u * crown[1] + 2 * u * t * c1[1] + t * t * tip[1]]); }
          ribbon(A, S, (t) => 6.4 * scale * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.9) + 0.3, 1.7, { capStart: false, capEnd: false });
          crv(A, S.filter((_, i) => i >= 2 && i <= 20), 1.0);
        });
        circ(A, crown[0], crown[1] + 2, 4.5, 1.6, { fill: true });
      };
      palm([156, 156], [164, 128], [152, 98], 0.66, 4);
      palm([48, 155], [40, 112], [60, 72], 0.82, 5);
    },
  });

  P.fix("pawtrail", {
    name: "Paw trail",
    note: "Six solid paw prints in a steady left-right stride up the canvas.",
    draw(A) {
      const { ctx } = A, N = 6;
      for (let i = 0; i < N; i++) {
        const side = i % 2 ? 1 : -1, t = i / (N - 1);
        const x = 40 + 118 * t + side * 8, y = 158 - 118 * t + side * 8;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.scale(1.2, 1.2);
        rpoly(A, [[-15, 15], [0, -4], [15, 15]], 7, 0, { fill: false }); ctx.fill();
        for (const [tx, ty, a] of [[-12.5, -7, -0.6], [-4.4, -14.5, -0.2], [4.4, -14.5, 0.2], [12.5, -7, 0.6]]) { ctx.beginPath(); ctx.ellipse(tx, ty, 3.4, 4.7, a, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    },
  });

  P.fix("bones", {
    name: "Bones",
    note: "Six whole dog bones with smooth knobs, in two tidy columns tilted in alternation.",
    draw(A) {
      const tilt = 0.2;
      [[52, 36, -1], [52, 100, 1], [52, 164, -1], [148, 36, 1], [148, 100, -1], [148, 164, 1]].forEach(([x, y, s]) => {
        bone(A, x, y, s * tilt, 27, 10, 7.5, 12, 1.9);
      });
    },
  });

  P.fix("bowl", {
    name: "Dog bowl",
    note: "A heaped dog bowl with a bone emblem on a placemat, with biscuits and kibble piled in a neat pyramid.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, -6);
      ell(A, 100, 178, 70, 11, 0, 1.7);
      ctx.beginPath(); ctx.moveTo(48, 122); ctx.bezierCurveTo(52, 150, 60, 166, 70, 176); ctx.ellipse(100, 176, 30, 6, 0, Math.PI, 0, true);
      ctx.bezierCurveTo(140, 166, 148, 150, 152, 122); ctx.closePath();
      ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(1.9); ctx.stroke();
      ell(A, 100, 122, 52, 11, 0, 0, { fill: true });
      ctx.lineWidth = A.lw(1.9);
      for (const [a, b] of [[0, Math.PI], [Math.PI, Math.PI + 0.72], [TAU - 0.72, TAU]]) { ctx.beginPath(); ctx.ellipse(100, 122, 52, 11, 0, a, b); ctx.stroke(); }
      bone(A, 100, 152, 0, 13, 5.2, 3.8, 5.6, 0, { solid: true });
      const r = 5.6;
      [5, 4, 3, 2, 1].forEach((n, k) => { for (let j = 0; j < n; j++) {
        const x = 100 + (j - (n - 1) / 2) * 14.5, y = 117 - k * 12.6, ty = (j + k) % 3;
        if (ty === 0) { circ(A, x, y, r, 1.5, { fill: true }); dot(A, x, y, 1.3); }
        else if (ty === 1) rpoly(A, [[x, y - 6.6], [x + 6.4, y + 4.6], [x - 6.4, y + 4.6]], 2.6, 1.5);
        else ell(A, x, y, 6.4, 4.6, 0.5, 1.5, { fill: true });
      } });
      ctx.restore();
    },
  });

  P.fix("doghead", {
    name: "Dog portrait",
    note: "A friendly dog facing front: floppy ears, bright eyes, a nose, a smile with a tongue, and a collar with a tag.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, -4);
      // ears (behind head)
      both((s) => {
        crv(A, side([[126, 40], [148, 36], [164, 54], [168, 84], [160, 112], [148, 114], [142, 92], [138, 62]], s), 1.9, { closed: true, fill: true });
        crv(A, side([[150, 52], [158, 70], [156, 96]], s), 1.2);
      });
      // neck and collar
      both((s) => crv(A, side([[72, 126], [68, 138], [66, 148]], s), 1.9));
      circ(A, 100, 178, 9, 1.7, { fill: true }); dot(A, 100, 178, 2);
      shp(A, [[[66, 146], [100, 156], [134, 146]], [[134, 146], [134, 160]], [[134, 160], [100, 170], [66, 160]], [[66, 160], [66, 146]]], 1.9, { fill: true });
      crv(A, [[72, 153], [100, 162], [128, 153]], 1.0);
      // head
      crv(A, [[100, 34], [126, 38], [140, 56], [142, 82], [134, 112], [122, 134], [100, 142], [78, 134], [66, 112], [58, 82], [60, 56], [74, 38]], 1.9, { closed: true, fill: true });
      // muzzle
      ell(A, 100, 112, 25, 21, 0, 1.7, { fill: true });
      // tongue
      crv(A, [[91, 126], [91, 138], [100, 146], [109, 138], [109, 126]], 1.7, { fill: true });
      seg(A, 100, 130, 100, 140, 1.1);
      crv(A, [[100, 112], [100, 118], [94, 126], [84, 124]], 1.7);
      crv(A, [[100, 118], [106, 126], [116, 124]], 1.7);
      ell(A, 100, 100, 11, 7.5, 0, 0, { solid: true });
      dot(A, 84, 76, 4.4); dot(A, 116, 76, 4.4);
      crv(A, [[75, 64], [84, 59], [93, 63]], 1.3); crv(A, [[107, 63], [116, 59], [125, 64]], 1.3);
      ctx.restore();
    },
  });

  P.fix("doghouse", {
    name: "Doghouse",
    note: "A front-view doghouse with a gabled roof, an arched door, plank walls and a bone sign.",
    draw(A) {
      const { ctx } = A;
      const O = [[16, 96], [100, 26], [184, 96]], I = [[28, 104], [100, 44], [172, 104]];
      // walls
      seg(A, 36, 98, 36, 176, 1.9); seg(A, 164, 98, 164, 176, 1.9);
      const roofY = (x) => 44 + Math.abs(x - 100) * (60 / 72);
      for (const x of [52, 68, 132, 148]) seg(A, x, roofY(x) + 7, x, 176, 1.1);
      // roof band
      ctx.beginPath(); ctx.moveTo(O[0][0], O[0][1]); ctx.lineTo(O[1][0], O[1][1]); ctx.lineTo(O[2][0], O[2][1]); ctx.lineTo(I[2][0], I[2][1]); ctx.lineTo(I[1][0], I[1][1]); ctx.lineTo(I[0][0], I[0][1]); ctx.closePath();
      ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(2); ctx.lineJoin = "round"; ctx.stroke();
      // door
      const door = (r, w) => { ctx.beginPath(); ctx.moveTo(100 - r, 176); ctx.lineTo(100 - r, 142); ctx.arc(100, 142, r, Math.PI, 0); ctx.lineTo(100 + r, 176); ctx.lineWidth = A.lw(w); ctx.stroke(); };
      ctx.beginPath(); ctx.rect(76, 120, 48, 55); ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink;
      door(22, 1.9); door(15, 1.2);
      seg(A, 20, 176, 180, 176, 1.9);
      bone(A, 100, 76, 0, 15, 5.4, 4, 6, 1.5);
    },
  });

  P.fix("collar", {
    name: "Dog collar",
    note: "A stitched leather collar in a ring with a buckle, a D-ring and a round name tag.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, -2);
      ell(A, 100, 86, 70, 62, 0, 1.9);
      ell(A, 100, 86, 54, 47, 0, 1.9);
      ctx.setLineDash([8, 5.5]); ell(A, 100, 86, 62, 54.5, 0, 1.1); ctx.setLineDash([]);
      // buckle
      rpoly(A, [[86, 12], [114, 12], [114, 40], [86, 40]], 5, 1.9);
      rpoly(A, [[92, 18], [108, 18], [108, 34], [92, 34]], 3, 1.5, { fill: false });
      seg(A, 92, 26, 108, 26, 1.4);
      // tag + D ring
      circ(A, 100, 176, 14, 1.8, { fill: true });
      circ(A, 100, 176, 9, 1.1);
      bone(A, 100, 176, 0, 4.6, 2.4, 1.7, 2.6, 0, { solid: true });
      circ(A, 100, 152, 8, 2.2, { fill: true });
      ctx.restore();
    },
  });

  P.fix("hydrant", {
    name: "Fire hydrant",
    note: "A fire hydrant with a domed cap, two matching side outlets, a front port and a base plate.",
    draw(A) {
      const { ctx } = A;
      // side outlets
      both((s) => {
        const S = (x) => 100 + s * (x - 100);
        const r = (a, b, c, d, rad, w) => rpoly(A, [[S(a), b], [S(c), b], [S(c), d], [S(a), d]], rad, w);
        r(76, 100, 52, 128, 3, 1.9);
        r(54, 94, 42, 134, 3, 1.9);
        circ(A, S(48), 114, 3, 1.3);
      });
      // barrel
      rpoly(A, [[72, 78], [128, 78], [128, 162], [72, 162]], 4, 1.9);
      seg(A, 72, 92, 128, 92, 1.3); seg(A, 72, 148, 128, 148, 1.3);
      // front port
      circ(A, 100, 120, 14, 1.9, { fill: true }); circ(A, 100, 120, 8, 1.3); dot(A, 100, 120, 2);
      // cap
      rpoly(A, [[66, 66], [134, 66], [134, 80], [66, 80]], 4, 1.9);
      ctx.beginPath(); ctx.moveTo(70, 66); ctx.bezierCurveTo(70, 42, 130, 42, 130, 66); ctx.closePath(); ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(1.9); ctx.stroke();
      rpoly(A, [[92, 30], [108, 30], [108, 44], [92, 44]], 3, 1.7);
      circ(A, 100, 37, 2.2, 0, { solid: true });
      // base
      rpoly(A, [[62, 162], [138, 162], [138, 176], [62, 176]], 4, 1.9);
      seg(A, 24, 176, 176, 176, 1.9);
    },
  });

  P.fix("fetch", {
    name: "Ball and bone",
    note: "A big dog bone resting diagonally beside a tennis ball with curved seams.",
    draw(A) {
      const { ctx } = A;
      bone(A, 90, 88, -0.5, 48, 18, 13.5, 20, 2.0);
      const bx = 140, by = 148, br = 34;
      circ(A, bx, by, br, 2.0, { fill: true });
      ctx.save(); ctx.beginPath(); ctx.arc(bx, by, br - 1, 0, TAU); ctx.clip();
      for (const dx of [-39, 39]) { ctx.beginPath(); ctx.arc(bx + dx, by, 35, 0, TAU); ctx.lineWidth = A.lw(1.7); ctx.stroke(); }
      ctx.restore();
    },
  });

  P.fix("curled", {
    name: "Dog in a bandana",
    note: "A dog's head in profile facing right with a floppy ear, bright eye, nose, smiling mouth and a spotted bandana.",
    draw(A) {
      const { ctx } = A;
      crv(A, [[100, 40], [126, 50], [138, 70], [160, 78], [176, 86], [178, 98], [164, 108], [140, 112], [126, 124], [122, 142], [72, 142], [72, 126], [58, 108], [54, 82], [64, 56], [80, 44]], 1.9, { closed: true, fill: true });
      ell(A, 176, 88, 6, 7, 0.2, 0, { solid: true });
      crv(A, [[178, 100], [162, 101], [148, 93]], 1.5);
      dot(A, 130, 68, 3.6);
      crv(A, [[120, 58], [130, 56], [138, 60]], 1.4);
      crv(A, [[84, 58], [102, 60], [110, 80], [104, 102], [90, 104], [78, 86], [76, 68]], 1.9, { closed: true, fill: true });
      rpoly(A, [[52, 136], [128, 132], [124, 152], [92, 190], [56, 154]], 5, 1.9);
      crv(A, [[56, 143], [92, 148], [124, 141]], 1.2);
      for (const [x, y] of [[76, 160], [100, 162], [88, 176], [70, 150], [110, 152]]) dot(A, x, y, 1.9);
    },
  });

  P.fix("canyon", {
    name: "Barrel cactus in bloom",
    note: "A round ribbed barrel cactus with spine tufts and a flower on top, with a low sun and pebbles on the ground.",
    draw(A) {
      const { ctx } = A;
      circ(A, 152, 48, 14, 1.5);
      for (let k = 0; k < 10; k++) { const a = k * TAU / 10; seg(A, 152 + Math.cos(a) * 19, 48 + Math.sin(a) * 19, 152 + Math.cos(a) * 24, 48 + Math.sin(a) * 24, 1.3); }
      const cx = 100, cy = 124, rx = 54, ry = 52;
      ell(A, cx, cy, rx, ry, 0, 1.9, { fill: true });
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx - 0.5, ry - 0.5, 0, 0, TAU); ctx.clip();
      for (const k of [-3, -2, -1, 0, 1, 2, 3]) crv(A, [[cx + k * 5, cy - ry], [cx + k * 22, cy], [cx + k * 5, cy + ry]], 1.3);
      ctx.restore();
      for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) for (const y of [106, 130, 152]) {
        const x = cx + k * 19 * (1 - Math.pow((y - cy) / ry, 2) * 0.2), r = 3.6;
        for (const a of [0, 1.05, 2.1]) seg(A, x - Math.sin(a) * 2.8, y + Math.cos(a) * 2.8, x + Math.sin(a) * 2.8, y - Math.cos(a) * 2.8, 1.2);
      }
      // flower
      for (let k = 0; k < 8; k++) { const a = k * TAU / 8; ell(A, cx + Math.cos(a) * 11, 70 + Math.sin(a) * 11, 4.2, 9, a + Math.PI / 2, 1.3, { fill: true }); }
      circ(A, cx, 70, 5.2, 1.4, { fill: true }); dot(A, cx, 70, 1.6);
      seg(A, 16, 176, 184, 176, 1.9);
      ell(A, 34, 172, 9, 4.5, 0, 1.4); ell(A, 164, 172, 7, 3.6, 0, 1.4);
    },
  });

})(typeof window !== "undefined" ? window : globalThis);

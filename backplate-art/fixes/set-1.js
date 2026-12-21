/* Redrawn designs, set 1 (PBArt.fix calls). */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2, PI = Math.PI;

  /* ---------- helpers ---------- */
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function seg(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  /* smooth Catmull-Rom path through points (path only, caller strokes/fills) */
  function smooth(ctx, pts, closed, t) {
    t = t === undefined ? 0.5 : t;
    const n = pts.length;
    ctx.moveTo(pts[0][0], pts[0][1]);
    const g = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t / 3 * 2 * 0.5 * 1, p1[1] + (p2[1] - p0[1]) * t / 3 * 2 * 0.5,
        p2[0] - (p3[0] - p1[0]) * t / 3 * 2 * 0.5, p2[1] - (p3[1] - p1[1]) * t / 3 * 2 * 0.5, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  function plus(ctx, A, x, y, s, w) {
    ctx.lineWidth = A.lw(w || 1.4);
    seg(ctx, x - s, y, x + s, y); seg(ctx, x, y - s, x, y + s);
  }

  /* deterministic scatter of small stars: ok(x,y) says where one may go */
  function sky(ctx, A, ok, count, minGap, seed, bigEvery) {
    let t = seed | 0; const rnd = () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    const got = []; let tries = 0;
    while (got.length < count && tries++ < 4000) {
      const x = 14 + rnd() * 172, y = 14 + rnd() * 172;
      if (!ok(x, y) || got.some(q => Math.hypot(q[0] - x, q[1] - y) < minGap)) continue;
      got.push([x, y]);
    }
    got.forEach((p, i) => {
      if (bigEvery && i % bigEvery === 0) plus(ctx, A, p[0], p[1], 3.2, 1.3);
      else { circ(ctx, p[0], p[1], i % 3 ? 1.5 : 2.1); ctx.fill(); }
    });
  }
  function distSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
    let t = ((px - x1) * dx + (py - y1) * dy) / L; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function bigRect(ctx) { ctx.rect(-400, -400, 800, 800); }

  /* ================= SPACE ================= */
  P.fix("saturn", { name: "Saturn", note: "Ringed planet with banded globe, the ring passing behind and in front, and a few sparkles.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      ctx.translate(100, 100); ctx.rotate(-0.3);
      const R = 38, RX1 = 88, RY1 = 24, RX2 = 66, RY2 = 17.5;
      // planet (hidden where the front of the ring crosses it)
      ctx.save();
      ctx.beginPath(); bigRect(ctx);
      ctx.moveTo(RX1, 0); ctx.ellipse(0, 0, RX1, RY1, 0, 0, PI);
      ctx.lineTo(-RX2, 0); ctx.ellipse(0, 0, RX2, RY2, 0, PI, 0, true); ctx.closePath();
      ctx.clip("evenodd");
      ctx.lineWidth = A.lw(2); circ(ctx, 0, 0, R); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      for (const yk of [-28, -19, -10]) {
        const rx = Math.sqrt(R * R - yk * yk);
        ctx.beginPath(); ctx.ellipse(0, yk, rx, rx * 0.3, 0, 0, PI); ctx.stroke();
      }
      ctx.restore();
      // back of the ring, outside the planet only
      ctx.save();
      ctx.beginPath(); bigRect(ctx); ctx.arc(0, 0, R + 1, 0, TAU); ctx.clip("evenodd");
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.ellipse(0, 0, RX1, RY1, 0, PI, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, RX2, RY2, 0, PI, TAU); ctx.stroke();
      ctx.restore();
      // front of the ring
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.ellipse(0, 0, RX1, RY1, 0, 0, PI); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, RX2, RY2, 0, 0, PI); ctx.stroke();
      ctx.restore();
      for (const [x, y, s] of [[36, 40, 7], [160, 36, 5], [168, 160, 7], [40, 164, 5]]) plus(ctx, A, x, y, s, 1.6);
    } });

  P.fix("moon", { name: "Moon", note: "The full moon: dark maria shown as hatched seas, rimmed craters of several sizes, a shaded right limb and a few stars.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, cy = 100, R = 68;
      ctx.lineJoin = "round";
      ctx.lineWidth = A.lw(2.4); circ(ctx, cx, cy, R); ctx.stroke();
      // shaded right limb: two widely spaced arcs, well inside the outline
      ctx.lineWidth = A.lw(1.4);
      for (const [rr, half] of [[R - 8, 0.95]]) { ctx.beginPath(); ctx.arc(cx, cy, rr, -half, half); ctx.stroke(); }
      // maria: smooth seas outlined, each filled with a few spaced strokes held clear of the outline
      const maria = [
        [[-34, -40], [-12, -47], [8, -38], [6, -18], [-14, -9], [-33, -20]],
        [[12, -28], [28, -32], [39, -20], [31, -6], [15, -8]],
        [[-42, 8], [-22, 2], [-7, 14], [-14, 30], [-36, 30]]
      ];
      for (const m of maria) {
        const mx = m.reduce((t, q) => t + q[0], 0) / m.length, my = m.reduce((t, q) => t + q[1], 0) / m.length;
        const pts = m.map(([x, y]) => [cx + x, cy + y]);
        const inner = m.map(([x, y]) => [cx + mx + (x - mx) * 0.66, cy + my + (y - my) * 0.66]);
        ctx.lineWidth = A.lw(1.8); ctx.beginPath(); smooth(ctx, pts, true, 0.5); ctx.stroke();
        ctx.save(); ctx.beginPath(); smooth(ctx, inner, true, 0.5); ctx.clip(); ctx.lineWidth = A.lw(1.4);
        ctx.translate(cx, cy); ctx.rotate(-0.6);
        const ca = Math.cos(-0.6), sa = Math.sin(-0.6);
        const inPoly = (px, py) => { let c = false; for (let i = 0, j = inner.length - 1; i < inner.length; j = i++) { const [xi, yi] = inner[i], [xj, yj] = inner[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; };
        for (let y = -90; y <= 90; y += 7.5) {
          let n = 0; for (let x = -90; x <= 90; x += 1) { const wx = cx + x * ca - y * sa, wy = cy + x * sa + y * ca; if (inPoly(wx, wy)) n++; }
          if (n >= 11) seg(ctx, -90, y, 90, y);
        }
        ctx.restore();
      }
      // craters of several sizes, each with a rim
      for (const [x, y, r] of [[30, 28, 11], [-6, 46, 8], [40, 4, 5.5], [-50, -8, 6.5], [20, 50, 5]]) {
        ctx.lineWidth = A.lw(1.6); circ(ctx, cx + x, cy + y, r); ctx.stroke();
        if (r >= 8) { ctx.lineWidth = A.lw(1.2); circ(ctx, cx + x, cy + y, r * 0.45); ctx.stroke(); }
      }
      for (const [x, y, sz] of [[26, 28, 5.5], [176, 30, 5], [174, 172, 6], [28, 170, 4.5]]) plus(ctx, A, x, y, sz, 1.4);
    } });

  P.fix("constel", { name: "Constellations", note: "The Big Dipper pointing to Polaris, with Cassiopeia.",
    draw(A) {
      const { ctx } = A;
      const D = [[26, 128], [52, 112], [78, 106], [108, 118], [112, 154], [160, 160], [166, 120]];
      const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]];
      const pol = [166, 66];
      const cas = [[30, 54], [50, 30], [74, 48], [94, 26], [120, 42]];
      ctx.lineWidth = A.lw(1.4);
      const joint = (a, b, ra, rb) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        seg(ctx, a[0] + ux * ra, a[1] + uy * ra, b[0] - ux * rb, b[1] - uy * rb);
      };
      for (const [i, j] of links) joint(D[i], D[j], 7, 7);
      for (let i = 0; i < cas.length - 1; i++) joint(cas[i], cas[i + 1], 7, 7);
      ctx.setLineDash([3.5, 3.5]); joint(D[6], pol, 8, 9); ctx.setLineDash([]);
      for (const p of D) { circ(ctx, p[0], p[1], 4); ctx.fill(); }
      for (const p of cas) { circ(ctx, p[0], p[1], 3.4); ctx.fill(); }
      ctx.lineWidth = A.lw(1.4); circ(ctx, pol[0], pol[1], 6); ctx.stroke(); circ(ctx, pol[0], pol[1], 2.2); ctx.fill();
      const marks = [[160, 28], [24, 168], [100, 176], [136, 80]];
      for (const [x, y, s] of [[160, 28, 6], [24, 168, 6], [100, 176, 6], [136, 80, 5]]) plus(ctx, A, x, y, s, 1.4);
      const segs = links.map(([i, j]) => [D[i], D[j]]).concat(cas.slice(0, -1).map((p, i) => [p, cas[i + 1]]), [[D[6], pol]]);
      const nodes = D.concat(cas, [pol], marks);
      sky(ctx, A, (x, y) => nodes.every(p => Math.hypot(p[0] - x, p[1] - y) > 15) && segs.every(([a, b]) => distSeg(x, y, a[0], a[1], b[0], b[1]) > 10), 26, 17, 7, 6);
    } });

  P.fix("orbits", { name: "Orbits", note: "A sun with five concentric orbits and their planets.",
    draw(A) {
      const { ctx } = A;
      const sun = 9; circ(ctx, 100, 100, sun); ctx.fill();
      ctx.lineWidth = A.lw(1.4); circ(ctx, 100, 100, sun + 5); ctx.stroke();
      const orb = [[28, 4, -2.2], [43, 5, 0.6], [58, 5.5, 2.4], [72, 4.5, -0.7], [82, 4.5, 0.5]];
      orb.forEach(([R, pr, ang], k) => {
        const gap = (pr + 3.4) / R;
        ctx.lineWidth = A.lw(1.4);
        ctx.beginPath(); ctx.arc(100, 100, R, ang + gap, ang + TAU - gap); ctx.stroke();
        const px = 100 + R * Math.cos(ang), py = 100 + R * Math.sin(ang);
        circ(ctx, px, py, pr); ctx.fill();
      });
    } });

  P.fix("rocket", { name: "Rocket", note: "Classic finned rocket with a porthole and flame, flying up and to the right.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(100, 102); ctx.rotate(0.42); ctx.translate(-100, -102);
      ctx.lineWidth = A.lw(2);
      // body
      ctx.beginPath();
      ctx.moveTo(100, 16);
      ctx.bezierCurveTo(114, 32, 126, 58, 126, 88);
      ctx.lineTo(126, 130);
      ctx.quadraticCurveTo(100, 138, 74, 130);
      ctx.lineTo(74, 88);
      ctx.bezierCurveTo(74, 58, 86, 32, 100, 16);
      ctx.closePath(); ctx.stroke();
      // fins
      ctx.lineJoin = "round";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(100 + s * 26, 88);
        ctx.quadraticCurveTo(100 + s * 40, 108, 100 + s * 54, 142);
        ctx.lineTo(100 + s * 26, 125);
        ctx.stroke();
      }
      // nozzle
      ctx.beginPath(); ctx.moveTo(90, 134.5); ctx.lineTo(88, 146); ctx.lineTo(112, 146); ctx.lineTo(110, 134.5); ctx.stroke();
      // porthole
      ctx.lineWidth = A.lw(1.8); circ(ctx, 100, 78, 13); ctx.stroke();
      ctx.lineWidth = A.lw(1.4); circ(ctx, 100, 78, 8); ctx.stroke();
      // body band
      ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.moveTo(74, 108); ctx.quadraticCurveTo(100, 114, 126, 108); ctx.stroke();
      // flame
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(90, 152); ctx.bezierCurveTo(88, 166, 96, 176, 100, 188);
      ctx.bezierCurveTo(104, 176, 112, 166, 110, 152); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.moveTo(96, 156); ctx.bezierCurveTo(95, 164, 98, 169, 100, 176);
      ctx.bezierCurveTo(102, 169, 105, 164, 104, 156); ctx.stroke();
      ctx.restore();
      for (const [x, y, s] of [[34, 40, 7], [172, 168, 7], [28, 150, 4.5], [168, 30, 4.5]]) plus(ctx, A, x, y, s, 1.4);
    } });

  P.fix("galaxy", { name: "Spiral Galaxy", note: "Three identical swept spiral arms around a ringed core.",
    draw(A) {
      const { ctx } = A;
      const T = 1.1 * PI, r0 = 24, r1 = 84, k = Math.log(r1 / r0) / T, N = 3, M = 90;
      for (let a = 0; a < N; a++) {
        const off = a * TAU / N - PI / 2, left = [], right = [];
        for (let i = 0; i <= M; i++) {
          const u = i / M, th = u * T, r = r0 * Math.exp(k * th);
          const h = 7.5 * Math.pow(Math.sin(PI * Math.pow(u, 0.8)), 0.75);
          const ang = th + off, tx = Math.cos(ang), ty = Math.sin(ang);
          const dx = r * k * tx - r * ty, dy = r * k * ty + r * tx, L = Math.hypot(dx, dy);
          const nx = -dy / L, ny = dx / L, cx = 100 + r * tx, cy = 100 + r * ty;
          left.push([cx + nx * h, cy + ny * h]); right.push([cx - nx * h, cy - ny * h]);
        }
        ctx.lineWidth = A.lw(1.8);
        ctx.beginPath(); left.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
        ctx.closePath(); ctx.stroke();
      }
      ctx.lineWidth = A.lw(1.8); circ(ctx, 100, 100, 13); ctx.stroke();
      circ(ctx, 100, 100, 6); ctx.fill();
      for (const [x, y] of [[26, 28], [174, 28], [26, 172], [174, 172]]) plus(ctx, A, x, y, 5.5, 1.4);
    } });

  P.fix("eclipse", { name: "Total Eclipse", note: "The moon covering the sun, with a ring of alternating long and short corona rays.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(2.4); circ(ctx, 100, 100, 37); ctx.stroke();
      ctx.lineWidth = A.lw(1.4); circ(ctx, 100, 100, 31); ctx.stroke();
      const N = 24;
      for (let i = 0; i < N; i++) {
        const a = i * TAU / N + TAU / 48, long = i % 2 === 0, r1 = 46, r2 = long ? 88 : 64, hw = long ? 3.4 : 3;
        const ca = Math.cos(a), sa = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(100 + r1 * ca - hw * sa, 100 + r1 * sa + hw * ca);
        ctx.lineTo(100 + r2 * ca, 100 + r2 * sa);
        ctx.lineTo(100 + r1 * ca + hw * sa, 100 + r1 * sa - hw * ca);
        ctx.closePath(); ctx.fill();
      }
    } });

  P.fix("comets", { name: "Comets", note: "Four comets streaking across the sky with matching three-line tails.",
    draw(A) {
      const { ctx } = A;
      const ang = 0.5, d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
      // (offset across, position along, tail length, head radius)
      const C = [[-52, 55, 80, 7], [-17, 28, 96, 8], [17, 50, 84, 7.5], [52, 10, 60, 6.5]];
      for (const [sv, tv, L, r] of C) {
        const hx = 100 + tv * d[0] + sv * n[0], hy = 100 + tv * d[1] + sv * n[1];
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
        circ(ctx, 0, 0, r); ctx.fill();
        ctx.lineWidth = A.lw(1.6);
        const x0 = -r - 4;
        ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 - L, 0); ctx.stroke();
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(x0, s * r * 0.8);
          ctx.quadraticCurveTo(x0 - L * 0.35, s * (r * 0.8 + 1.5), x0 - L * 0.7, s * (r * 0.8 + 4)); ctx.stroke();
        }
        ctx.restore();
      }
      for (const [x, y, s] of [[172, 30, 5.5], [182, 118, 5], [150, 176, 5.5], [50, 174, 5], [60, 26, 4.5]]) plus(ctx, A, x, y, s, 1.4);
    } });

  P.fix("phases", { name: "Moon Phases", note: "The eight phases of the moon in a ring around a little Earth.",
    draw(A) {
      const { ctx } = A;
      const R = 62, mr = 16;
      for (let i = 0; i < 8; i++) {
        const a = -PI / 2 + i * TAU / 8, x = 100 + R * Math.cos(a), y = 100 + R * Math.sin(a);
        ctx.lineWidth = A.lw(1.4); circ(ctx, x, y, mr + 3); ctx.stroke();
        const f = i <= 4 ? i : 8 - i; // 0 new .. 4 full
        if (f === 0) continue;
        const k = Math.cos(f * PI / 4); // terminator x radius factor (>0 crescent, <0 gibbous)
        ctx.save(); ctx.translate(x, y); if (i > 4) ctx.scale(-1, 1);
        ctx.beginPath();
        if (f === 4) ctx.arc(0, 0, mr, 0, TAU);
        else { ctx.arc(0, 0, mr, -PI / 2, PI / 2, false); ctx.ellipse(0, 0, Math.abs(k) * mr + 0.001, mr, 0, PI / 2, -PI / 2, k > 0); }
        ctx.fill(); ctx.restore();
      }
      // little Earth in the middle
      ctx.lineWidth = A.lw(1.6); circ(ctx, 100, 100, 22); ctx.stroke();
      ctx.lineWidth = A.lw(1.3);
      ctx.beginPath(); ctx.ellipse(100, 100, 10, 22, 0, 0, TAU); ctx.stroke();
      seg(ctx, 78, 100, 122, 100); seg(ctx, 100, 78, 100, 122);
      const cs = [];
      for (let i = 0; i < 8; i++) { const a = -PI / 2 + i * TAU / 8; cs.push([100 + R * Math.cos(a), 100 + R * Math.sin(a)]); }
      sky(ctx, A, (x, y) => cs.every(p => Math.hypot(p[0] - x, p[1] - y) > 27) && Math.hypot(x - 100, y - 100) > 32, 14, 18, 11, 4);
    } });


  /* ================= NORDIC ================= */
  function segInt(a, b, c, d) {
    const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]];
    const den = r[0] * q[1] - r[1] * q[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    const p = [a[0] + t * r[0], a[1] + t * r[1]];
    p.sin = Math.abs(den) / (Math.hypot(r[0], r[1]) * Math.hypot(q[0], q[1]));
    return p;
  }
  /* run fn with the drawing clipped to everything except discs at the given points */
  function withoutDiscs(ctx, pts, r, fn) {
    ctx.save();
    ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000);
    for (const p of pts) { const rr = p.r || r; ctx.moveTo(p[0] + rr, p[1]); ctx.arc(p[0], p[1], rr, 0, TAU); }
    ctx.clip("evenodd");
    fn();
    ctx.restore();
  }

  P.fix("valknut", { name: "Valknut", note: "Three identical triangles turned 120 degrees about the centre, woven over and under.",
    draw(A) {
      const { ctx } = A;
      const Lw = 4.4, gap = 1.5, hwid = Lw / 2 + gap;
      // base triangle (equilateral) offset from the centre; copies rotated by 120 degrees about (100,100)
      const side = 100, Rc = side / Math.sqrt(3), d = 0.33 * side, tw = -0.2;
      const base = [[0, -Rc], [side / 2, Rc / 2], [-side / 2, Rc / 2]].map(([x, y]) => [d * 0 + x * Math.cos(tw) - y * Math.sin(tw), -d + x * Math.sin(tw) + y * Math.cos(tw)]);
      let far = 0; for (const p of base) far = Math.max(far, Math.hypot(p[0], p[1]));
      const sc = 78 / far, tris = [];
      for (let k = 0; k < 3; k++) {
        const c = Math.cos(k * TAU / 3), sn = Math.sin(k * TAU / 3);
        tris.push(base.map(([x, y]) => [100 + (x * c - y * sn) * sc, 100 + (x * sn + y * c) * sc]));
      }
      { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const t of tris) for (const p of t) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        const f = 156 / Math.max(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        for (const t of tris) for (const p of t) { p[0] = 100 + (p[0] - mx) * f; p[1] = 100 + (p[1] - my) * f; } }
      const under = [[], [], []];
      for (let k = 0; k < 3; k++) {
        const j = (k + 1) % 3, hits = [];
        for (let e = 0; e < 3; e++) for (let f = 0; f < 3; f++) {
          const p = segInt(tris[k][e], tris[k][(e + 1) % 3], tris[j][f], tris[j][(f + 1) % 3]);
          if (p) hits.push({ p, ek: [tris[k][e], tris[k][(e + 1) % 3]], ej: [tris[j][f], tris[j][(f + 1) % 3]] });
        }
        const gx = tris.reduce((q, t) => q + t[0][0] + t[1][0] + t[2][0], 0) / 9, gy = tris.reduce((q, t) => q + t[0][1] + t[1][1] + t[2][1], 0) / 9;
        hits.sort((a, b) => Math.hypot(a.p[0] - gx, a.p[1] - gy) - Math.hypot(b.p[0] - gx, b.p[1] - gy));
        const dirOf = (e) => { const dx = e[1][0] - e[0][0], dy = e[1][1] - e[0][1], L = Math.hypot(dx, dy); return [dx / L, dy / L]; };
        if (hits[0]) under[j].push({ p: hits[0].p, dir: dirOf(hits[0].ek) });
        if (hits[1]) under[k].push({ p: hits[1].p, dir: dirOf(hits[1].ej) });
      }
      ctx.lineWidth = A.lw(Lw); ctx.lineJoin = "round";
      for (let k = 0; k < 3; k++) {
        ctx.save();
        ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000);
        for (const u of under[k]) {
          const [dx, dy] = u.dir, nx = -dy, ny = dx, hl = 12;
          ctx.moveTo(u.p[0] - dx * hl - nx * hwid, u.p[1] - dy * hl - ny * hwid);
          ctx.lineTo(u.p[0] + dx * hl - nx * hwid, u.p[1] + dy * hl - ny * hwid);
          ctx.lineTo(u.p[0] + dx * hl + nx * hwid, u.p[1] + dy * hl + ny * hwid);
          ctx.lineTo(u.p[0] - dx * hl + nx * hwid, u.p[1] - dy * hl + ny * hwid);
          ctx.closePath();
        }
        ctx.clip("evenodd");
        ctx.beginPath(); ctx.moveTo(tris[k][0][0], tris[k][0][1]); ctx.lineTo(tris[k][1][0], tris[k][1][1]); ctx.lineTo(tris[k][2][0], tris[k][2][1]); ctx.closePath(); ctx.stroke();
        ctx.restore();
      }
    } });

  P.fix("yggdrasil", { name: "Yggdrasil", note: "The world tree: a full crown above and mirrored roots below, inside a ring.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(2.4); circ(ctx, 100, 100, 87); ctx.stroke();
      const SIDE = [{ rel: [-0.75, 0, 0.75], len: [18, 22, 18] }, { rel: [-0.5, 0.5], len: [12, 12] }];
      const CEN = [{ rel: [0], len: [20] }, { rel: [-0.5, 0.5], len: [14, 14] }];
      function tree(y0, dir, leaves) {
        const tips = [];
        function go(x, y, ang, len, lv, plan, w) {
          const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
          const ctl = Math.abs(Math.cos(ang)) < 0.12 ? 0 : 0.12 * len * (Math.cos(ang) >= 0 ? 1 : -1) * dir;
          const mx = (x + x2) / 2 - Math.sin(ang) * ctl, my = (y + y2) / 2 + Math.cos(ang) * ctl;
          ctx.lineWidth = A.lw(w);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
          if (lv >= plan.length) { tips.push([x2, y2]); return; }
          const pl = plan[lv];
          pl.rel.forEach((r, i) => go(x2, y2, ang + r * dir, pl.len[i], lv + 1, plan, Math.max(1.8, w - 0.9)));
        }
        const a0 = dir * -PI / 2;
        go(100, y0, a0 - 0.95 * dir, 28, 0, SIDE, 3.4);
        go(100, y0, a0 + 0.95 * dir, 28, 0, SIDE, 3.4);
        go(100, y0, a0, 26, 0, CEN, 3.4);
        if (leaves) for (const t of tips) { circ(ctx, t[0], t[1], 2.8); ctx.fill(); }
      }
      ctx.lineWidth = A.lw(5); seg(ctx, 100, 82, 100, 118);
      tree(82, 1, true);
      tree(118, -1, false);
    } });


  P.fix("mjolnir", { name: "Mjolnir", note: "Thor's hammer, tilted, with a braided knotwork head, a wrapped handle and jagged lightning either side.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      ctx.save(); ctx.translate(100, 106); ctx.rotate(-0.22); ctx.translate(-100, -106);
      // head
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath();
      ctx.moveTo(48, 32); ctx.lineTo(152, 32); ctx.lineTo(164, 44); ctx.lineTo(164, 78); ctx.lineTo(152, 90);
      ctx.lineTo(48, 90); ctx.lineTo(36, 78); ctx.lineTo(36, 44); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = A.lw(1.3);
      ctx.beginPath();
      ctx.moveTo(52, 40); ctx.lineTo(148, 40); ctx.lineTo(156, 48); ctx.lineTo(156, 74); ctx.lineTo(148, 82);
      ctx.lineTo(52, 82); ctx.lineTo(44, 74); ctx.lineTo(44, 48); ctx.closePath(); ctx.stroke();
      // carved end panels: chevrons
      for (const s of [-1, 1]) {
        const x = 100 + s * 48;
        ctx.lineWidth = A.lw(1.5);
        ctx.beginPath(); ctx.moveTo(x + s * -2, 48); ctx.lineTo(x + s * 4, 61); ctx.lineTo(x + s * -2, 74); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + s * -8, 48); ctx.lineTo(x + s * -2, 61); ctx.lineTo(x + s * -8, 74); ctx.stroke();
        seg(ctx, 100 + s * 34, 42, 100 + s * 34, 80);
      }
      // braided knotwork band along the head
      ctx.lineWidth = A.lw(1.6);
      for (const sg of [1, -1]) {
        ctx.beginPath();
        for (let x = 70; x <= 130; x += 1) { const y = 61 + sg * 9 * Math.sin((x - 70) / 60 * TAU * 2); x > 70 ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      // handle with a diagonal leather wrap
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath(); ctx.moveTo(91, 90); ctx.lineTo(91, 166); ctx.moveTo(109, 90); ctx.lineTo(109, 166); ctx.stroke();
      ctx.lineWidth = A.lw(1.6);
      for (let y = 96; y <= 146; y += 10) seg(ctx, 91, y, 109, y + 8);
      // pommel and thong loop
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath(); ctx.moveTo(87, 166); ctx.lineTo(113, 166); ctx.lineTo(113, 174); ctx.lineTo(87, 174); ctx.closePath(); ctx.stroke();
      circ(ctx, 100, 181.5, 7.5); ctx.stroke();
      // jagged lightning, mirrored, with a carved tick line
      for (const s of [-1, 1]) {
        const X = (x) => 100 + s * x;
        ctx.lineWidth = A.lw(1.8);
        ctx.beginPath();
        ctx.moveTo(X(34), 100); ctx.lineTo(X(58), 100); ctx.lineTo(X(46), 124); ctx.lineTo(X(64), 124); ctx.lineTo(X(32), 168);
        ctx.lineTo(X(40), 138); ctx.lineTo(X(24), 138); ctx.closePath(); ctx.stroke();
        ctx.lineWidth = A.lw(1.2);
        ctx.beginPath(); ctx.moveTo(X(47), 107); ctx.lineTo(X(42), 116); ctx.stroke();
      }
      ctx.restore();
    } });

  P.fix("knot", { name: "Celtic Knot", note: "Two woven bands plaiting around a ring, a plain over-and-under knot, with a smaller plait inside.",
    draw(A) {
      const { ctx } = A;
      function plait(R, Aamp, n, w, gap) {
        const cut = [[], []];
        for (let k = 0; k < 2 * n; k++) {
          const th = k * PI / n, p = [100 + R * Math.cos(th), 100 + R * Math.sin(th)];
          cut[k % 2].push(p);
        }
        for (let st = 0; st < 2; st++) {
          const sg = st ? -1 : 1;
          withoutDiscs(ctx, cut[st], w / 2 + gap, () => {
            ctx.lineWidth = A.lw(w);
            ctx.beginPath();
            for (let i = 0; i <= 720; i++) {
              const th = i / 720 * TAU, r = R + sg * Aamp * Math.sin(n * th);
              const x = 100 + r * Math.cos(th), y = 100 + r * Math.sin(th);
              i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.stroke();
          });
        }
      }
      plait(66, 15, 6, 5.5, 2.8);
      plait(31, 9, 4, 4.6, 2.6);
    } });


  P.fix("stave", { name: "Longship", note: "A Viking longship with a dragon prow, striped sail, a row of round shields along the side, and waves.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const top = [[30, 102], [70, 124], [120, 124], [160, 104]];
      const hull = () => {
        ctx.beginPath(); ctx.moveTo(30, 102); ctx.bezierCurveTo(70, 124, 120, 124, 160, 104);
        ctx.bezierCurveTo(158, 132, 134, 154, 100, 154); ctx.bezierCurveTo(60, 154, 34, 134, 30, 102); ctx.closePath();
      };
      // sail first so the mast sits in front
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.rect(58, 38, 84, 62); ctx.stroke();
      ctx.lineWidth = A.lw(1.6);
      for (const x of [79, 100, 121]) seg(ctx, x, 38, x, 100);
      // yard
      ctx.lineWidth = A.lw(2.6); seg(ctx, 50, 38, 150, 38);
      // mast
      ctx.lineWidth = A.lw(2.6); seg(ctx, 100, 22, 100, 116);
      ctx.lineWidth = A.lw(2); ctx.beginPath(); ctx.moveTo(100, 22); ctx.lineTo(112, 28); ctx.lineTo(100, 32); ctx.stroke();
      // hull
      ctx.lineWidth = A.lw(2.4); hull(); ctx.stroke();
      // plank line, clipped to the hull
      ctx.save(); hull(); ctx.clip(); ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.moveTo(24, 126); ctx.bezierCurveTo(70, 148, 120, 148, 166, 128); ctx.stroke();
      ctx.restore();
      // round shields along the gunwale
      for (let i = 0; i < 7; i++) {
        const t = 0.1 + i * 0.133, p = bz(...top, t);
        ctx.lineWidth = A.lw(1.6); circ(ctx, p[0], p[1] + 10, 5.6); ctx.stroke();
        circ(ctx, p[0], p[1] + 10, 1.8); ctx.fill();
      }
      // dragon prow
      ctx.lineWidth = A.lw(2.6);
      ctx.beginPath(); ctx.moveTo(160, 104); ctx.bezierCurveTo(172, 98, 176, 80, 168, 66); ctx.stroke();
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.moveTo(168, 66); ctx.bezierCurveTo(168, 56, 180, 54, 186, 62); ctx.lineTo(178, 64); ctx.stroke();
      circ(ctx, 172, 62, 1.8); ctx.fill();
      // stern post with a curl
      ctx.lineWidth = A.lw(2.6);
      ctx.beginPath(); ctx.moveTo(30, 102); ctx.bezierCurveTo(24, 92, 26, 80, 34, 76); ctx.bezierCurveTo(40, 74, 42, 80, 38, 83); ctx.stroke();
      // waves
      ctx.lineWidth = A.lw(1.8);
      wave(ctx, 24, 84, 170, 2.4, 20); wave(ctx, 96, 176, 170, 2.4, 20); wave(ctx, 50, 150, 184, 2.4, 25);
    } });

  P.fix("fjord", { name: "Fjord", note: "Snow-capped mountains either side of a still fjord with the sun reflected in the water.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const yH = 128;
      const FL = [[12, yH], [16, 108], [36, 80], [46, 58], [56, 76], [64, 70], [72, 96], [78, yH]];
      const FR = [[188, yH], [184, 106], [166, 76], [154, 50], [144, 70], [134, 62], [126, 94], [122, yH]];
      const FAR = [[60, yH], [76, 110], [88, 98], [100, 84], [112, 98], [124, 110], [140, yH]];
      const outside = (poly) => { ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000); ctx.moveTo(poly[0][0], poly[0][1]); for (const p of poly.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.clip("evenodd"); };
      const ridge = (pts, w) => { ctx.lineWidth = A.lw(w); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.stroke(); };
      // sun
      ctx.lineWidth = A.lw(2); circ(ctx, 100, 50, 14); ctx.stroke();
      ctx.save(); outside(FL.concat([[78, yH + 1]])); outside(FR); ridge(FAR, 2); ctx.restore();
      ridge(FL, 2.4); ridge(FR, 2.4);
      // snow caps
      const snow = (ridgePts, i, h) => {
        const pk = ridgePts[i], l = ridgePts[i - 1], r = ridgePts[i + 1];
        const tl = Math.min(1, h / Math.abs(l[1] - pk[1])), tr = Math.min(1, h / Math.abs(r[1] - pk[1]));
        const xl = pk[0] + (l[0] - pk[0]) * tl, xr = pk[0] + (r[0] - pk[0]) * tr, y0 = pk[1] + h;
        const n = 4; ctx.lineWidth = A.lw(1.6); ctx.beginPath();
        for (let k = 0; k <= n; k++) { const x = xl + (xr - xl) * k / n, y = y0 + (k % 2 ? 5 : -1); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      };
      snow(FL, 3, 11); snow(FL, 5, 8); snow(FR, 3, 11); snow(FR, 5, 8);
      // water
      ctx.lineWidth = A.lw(2); seg(ctx, 12, yH, 188, yH);
      ctx.lineWidth = A.lw(1.8);
      [[64, 140], [50, 150], [38, 160], [26, 170], [16, 180]].forEach(([len, y]) => seg(ctx, 100 - len / 2, y, 100 + len / 2, y));
      for (const [y, a, b] of [[146, 22, 44], [160, 28, 56], [174, 30, 48]]) { seg(ctx, a, y, b, y); seg(ctx, 200 - b, y, 200 - a, y); }
    } });

  P.fix("vegvisir", { name: "Vegvisir", note: "The Viking compass: eight staves around a hub, inside a ring.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(2.4); circ(ctx, 100, 100, 88); ctx.stroke();
      ctx.lineWidth = A.lw(1.5); circ(ctx, 100, 100, 82); ctx.stroke();
      ctx.lineWidth = A.lw(2.4); circ(ctx, 100, 100, 12); ctx.stroke();
      circ(ctx, 100, 100, 4); ctx.fill();
      for (let k = 0; k < 8; k++) {
        ctx.save(); ctx.translate(100, 100); ctx.rotate(k * PI / 4 - PI / 2);
        ctx.lineWidth = A.lw(2.4);
        seg(ctx, 12, 0, k % 2 ? 67 : 70, 0);
        if (k % 2 === 0) { // arrow staves
          ctx.beginPath(); ctx.moveTo(54, -9); ctx.lineTo(70, 0); ctx.lineTo(54, 9); ctx.stroke();
          seg(ctx, 34, -7, 34, 7);
        } else { // spear staves
          seg(ctx, 56, -10, 56, 10);
          seg(ctx, 44, -7, 44, 7); seg(ctx, 34, -7, 34, 7);
          ctx.lineWidth = A.lw(2.4); circ(ctx, 72, 0, 5); ctx.stroke();
        }
        ctx.restore();
      }
    } });

  P.fix("shields", { name: "Shield Wall", note: "Nine Viking round shields in a 3 by 3 wall, alternating spoked and quartered faces.",
    draw(A) {
      const { ctx } = A;
      for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++) {
        const x = 38 + gx * 62, y = 38 + gy * 62, R = 28, kind = (gx + gy) % 2;
        ctx.lineWidth = A.lw(2.2); circ(ctx, x, y, R); ctx.stroke();
        ctx.lineWidth = A.lw(1.4); circ(ctx, x, y, R - 4.5); ctx.stroke();
        if (kind === 0) {
          ctx.lineWidth = A.lw(1.8); circ(ctx, x, y, 7); ctx.stroke();
          for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8; seg(ctx, x + 10 * Math.cos(a), y + 10 * Math.sin(a), x + 19.5 * Math.cos(a), y + 19.5 * Math.sin(a)); }
        } else {
          for (let k = 0; k < 4; k += 2) {
            ctx.beginPath(); ctx.arc(x, y, 19.4, k * PI / 2 + PI / 2, k * PI / 2 + PI); ctx.arc(x, y, 10, k * PI / 2 + PI, k * PI / 2 + PI / 2, true); ctx.closePath(); ctx.fill();
          }
          ctx.lineWidth = A.lw(1.4); circ(ctx, x, y, 19.4); ctx.stroke();
          // boss in the centre drawn as a ring cut out of the quarters
          ctx.lineWidth = A.lw(1.8); circ(ctx, x, y, 6.5); ctx.stroke();
          circ(ctx, x, y, 2.4); ctx.fill();
        }
      }
    } });


  /* ================= SEA LIFE ================= */
  function bz(p0, p1, p2, p3, t) { const u = 1 - t; return [u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0], u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]; }
  function wave(ctx, x0, x1, y, amp, wl) {
    ctx.beginPath(); ctx.moveTo(x0, y);
    for (let x = x0; x <= x1 + 0.01; x += 1) ctx.lineTo(x, y + amp * Math.sin((x - x0) / wl * TAU));
    ctx.stroke();
  }
  function ring(ctx, A, x, y, r, w) { ctx.lineWidth = A.lw(w || 1.4); circ(ctx, x, y, r); ctx.stroke(); }

  P.fix("whale", { name: "Whale", note: "A whale in profile with a raised tail, belly grooves, a flipper, a spout and calm water.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const flipper = (nb) => { if (!nb) ctx.beginPath(); ctx.moveTo(98, 116); ctx.bezierCurveTo(100, 136, 92, 156, 76, 166); ctx.bezierCurveTo(78, 148, 76, 132, 82, 118); ctx.closePath(); };
      // body outline: nose at left, tail stock rising to the right, symmetrical fluke on top
      const outline = () => {
        ctx.beginPath(); ctx.moveTo(18, 108);
        ctx.bezierCurveTo(30, 74, 76, 66, 118, 84);
        ctx.bezierCurveTo(136, 90, 150, 88, 156, 74);
        ctx.bezierCurveTo(146, 68, 134, 60, 134, 48);
        ctx.bezierCurveTo(146, 44, 156, 48, 160, 58);
        ctx.bezierCurveTo(164, 48, 174, 44, 186, 48);
        ctx.bezierCurveTo(186, 60, 176, 68, 166, 74);
        ctx.bezierCurveTo(164, 104, 148, 132, 118, 142);
        ctx.bezierCurveTo(80, 154, 34, 140, 18, 108);
        ctx.closePath();
      };
      ctx.save();
      ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000); flipper(true); ctx.clip("evenodd");
      ctx.lineWidth = A.lw(2.2); outline(); ctx.stroke();
      // belly grooves following the underside
      ctx.lineWidth = A.lw(1.5);
      const B0 = [118, 142], B1 = [80, 154], B2 = [34, 140], B3 = [18, 108];
      [[7, 0.0, 0.62], [14, 0.04, 0.55], [21, 0.1, 0.5]].forEach(([d, t0, t1]) => {
        ctx.beginPath();
        for (let i = 0; i <= 30; i++) { const p = bz(B0, B1, B2, B3, t0 + (t1 - t0) * i / 30); i ? ctx.lineTo(p[0], p[1] - d) : ctx.moveTo(p[0], p[1] - d); }
        ctx.stroke();
      });
      ctx.restore();
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.moveTo(96, 121); ctx.bezierCurveTo(100, 138, 92, 156, 76, 166); ctx.bezierCurveTo(78, 148, 76, 132, 82, 119); ctx.stroke();
      // mouth
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(19.5, 111); ctx.bezierCurveTo(38, 110, 54, 112, 70, 120); ctx.stroke();
      circ(ctx, 50, 100, 2.8); ctx.fill();
      // spout rising from the blowhole
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.moveTo(78, 68); ctx.lineTo(78, 46); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(78, 46); ctx.bezierCurveTo(78, 36, 66, 34, 62, 40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(78, 46); ctx.bezierCurveTo(78, 36, 90, 34, 94, 40); ctx.stroke();
      circ(ctx, 56, 52, 2.2); ctx.fill(); circ(ctx, 100, 52, 2.2); ctx.fill(); circ(ctx, 78, 28, 2.2); ctx.fill();
      // water
      ctx.lineWidth = A.lw(1.8);
      wave(ctx, 36, 96, 178, 2.2, 20); wave(ctx, 108, 168, 178, 2.2, 20); wave(ctx, 64, 136, 189, 2.2, 24);
    } });

  P.fix("jelly", { name: "Jellyfish", note: "A large jellyfish with ribbed bell and flowing tentacles, flanked by two small ones.",
    draw(A) {
      const { ctx } = A;
      function jelly(cx, top, w, h, tl, tn, sc) {
        const hw = w / 2, base = top + h;
        ctx.lineWidth = A.lw(2.2);
        ctx.beginPath(); ctx.moveTo(cx - hw, base);
        ctx.bezierCurveTo(cx - hw, top - h * 0.12, cx + hw, top - h * 0.12, cx + hw, base);
        // scalloped lower edge, 5 scallops
        const n = 5, sw = w / n;
        for (let i = 0; i < n; i++) ctx.quadraticCurveTo(cx + hw - sw * (i + 0.5), base + sw * 0.34, cx + hw - sw * (i + 1), base);
        ctx.closePath(); ctx.stroke();
        // ribs
        ctx.lineWidth = A.lw(1.5);
        for (const f of [-0.5, 0, 0.5]) {
          ctx.beginPath(); ctx.moveTo(cx + f * hw * 0.12, top + h * 0.3);
          ctx.quadraticCurveTo(cx + f * hw * 1.0, top + h * 0.5, cx + f * hw * 0.98, base - 1);
          ctx.stroke();
        }
        // tentacles
        ctx.lineWidth = A.lw(1.8);
        for (let i = 0; i < tn; i++) {
          const x0 = cx - hw + sw * 0.5 + sw * i * (n - 1) / (tn - 1) , L = tl * (i % 2 ? 0.72 : 1) * (i === 2 && tn === 5 ? 1.0 : 1);
          ctx.beginPath(); ctx.moveTo(x0, base + sw * 0.3);
          for (let y = 0; y <= L; y += 1) ctx.lineTo(x0 + Math.sin(y / (10 * sc) * TAU / 1.6 + i) * 3.2 * sc, base + sw * 0.3 + y);
          ctx.stroke();
        }
      }
      jelly(100, 18, 84, 46, 92, 5, 1);
      jelly(33, 98, 38, 22, 46, 3, 0.55);
      jelly(167, 112, 38, 22, 44, 3, 0.55);
      for (const [x, y, r] of [[160, 40, 4], [172, 66, 2.6], [28, 64, 3.6], [44, 40, 2.4], [172, 94, 3]]) ring(ctx, A, x, y, r, 1.4);
    } });


  P.fix("octopus", { name: "Octopus", note: "A friendly octopus with a domed head, two eyes and eight symmetrically curled arms.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      // head / mantle
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath(); ctx.moveTo(62, 96);
      ctx.bezierCurveTo(52, 60, 70, 20, 100, 20);
      ctx.bezierCurveTo(130, 20, 148, 60, 138, 96);
      ctx.bezierCurveTo(126, 106, 74, 106, 62, 96);
      ctx.closePath(); ctx.stroke();
      // eyes
      for (const s of [-1, 1]) {
        ctx.lineWidth = A.lw(1.8); circ(ctx, 100 + s * 17, 70, 8.5); ctx.stroke();
        circ(ctx, 100 + s * 17 + s * 1, 71, 3.6); ctx.fill();
      }
      // smile
      ctx.lineWidth = A.lw(1.8); ctx.beginPath(); ctx.moveTo(92, 90); ctx.quadraticCurveTo(100, 96, 108, 90); ctx.stroke();
      // spots on the head
      for (const [x, y, r] of [[100, 36, 3.4], [84, 42, 2.6], [116, 42, 2.6]]) { circ(ctx, x, y, r); ctx.fill(); }
      // arms (left side, mirrored for the right)
      const arms = [
        [[66, 98], [44, 106], [26, 122], [22, 142], [32, 154], [42, 150], [41, 141]],
        [[75, 102], [57, 122], [45, 146], [47, 166], [57, 173], [64, 166], [60, 159]],
        [[85, 104], [73, 130], [69, 154], [76, 173], [86, 177], [90, 169], [85, 164]],
        [[95, 105], [94, 126], [93, 142], [91, 152]]
      ];
      ctx.lineWidth = A.lw(4.2);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const pts = arms[k].map(p => [100 + s * (p[0] - 100), p[1]]);
        ctx.beginPath(); smooth(ctx, pts, false, 0.5); ctx.stroke();
      }
    } });


  /* sample a Catmull-Rom spline through pts, n samples per span; returns [{x,y,u}] where u runs 0..(pts.length-1) */
  function crSample(pts, n) {
    const out = [], N = pts.length, g = (i) => pts[Math.max(0, Math.min(N - 1, i))];
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < n; k++) {
      const t = k / n, p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]), u: i + t });
    }
    const l = pts[N - 1]; out.push({ x: l[0], y: l[1], u: N - 1 });
    return out;
  }
  function interp(arr, u) { const i = Math.max(0, Math.min(arr.length - 2, Math.floor(u))); return arr[i] + (arr[i + 1] - arr[i]) * (u - i); }

  P.fix("seahorse", { name: "Seahorse", note: "A seahorse in profile: horse-like head with a short snout and crown, curved neck, round banded belly, small dorsal fin and a spiral tail.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      const cl = [[74, 52], [88, 49], [100, 44], [112, 52], [114, 72], [106, 96], [104, 118], [112, 138], [126, 154], [134, 170], [126, 184], [112, 182], [108, 170], [116, 164]];
      const hw = [3.4, 4.6, 9.5, 10, 8.5, 17, 19.5, 12, 7.5, 5.5, 4.4, 3.8, 3.4, 3.0];
      const NS = 14, S = crSample(cl, NS), N = S.length;
      const FR = [], BK = [], NR = [], CUM = [0];
      for (let i = 0; i < N; i++) {
        const a = S[Math.max(0, i - 1)], b = S[Math.min(N - 1, i + 1)];
        let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const w = interp(hw, S[i].u);
        BK.push([S[i].x + dy * w, S[i].y - dx * w]); FR.push([S[i].x - dy * w, S[i].y + dx * w]);
        NR.push([dy, -dx, dx, dy]);
        if (i) CUM.push(CUM[i - 1] + Math.hypot(S[i].x - S[i - 1].x, S[i].y - S[i - 1].y));
      }
      // outline
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.moveTo(FR[0][0], FR[0][1]);
      for (const p of FR) ctx.lineTo(p[0], p[1]);
      const e = S[N - 1], ne = NR[N - 1], tang = Math.atan2(ne[3], ne[2]);
      ctx.arc(e.x, e.y, hw[hw.length - 1], tang + PI / 2, tang - PI / 2, true);
      for (let i = N - 1; i >= 0; i--) ctx.lineTo(BK[i][0], BK[i][1]);
      const h0 = S[0], t0 = Math.atan2(NR[0][3], NR[0][2]);
      ctx.arc(h0.x, h0.y, hw[0], t0 - PI / 2, t0 + PI / 2 - TAU, true);
      ctx.closePath(); ctx.stroke();
      // crown: three rounded spikes along the top of the head
      ctx.lineWidth = A.lw(2.2);
      for (const u of [2.15, 2.65, 3.15]) {
        const i = Math.round(u * NS), p = BK[i], n = NR[i];
        seg(ctx, p[0], p[1], p[0] + n[0] * 6.5 - 1.5, p[1] + n[1] * 6.5);
      }
      // eye
      ring(ctx, A, 99, 42, 3.4, 1.6); circ(ctx, 99, 42, 1.3); ctx.fill();
      // belly plates: level bands across the belly
      const xAt = (arr, y, i0, i1) => { for (let i = i0; i < i1; i++) { const p = arr[i], q = arr[i + 1]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) return p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); } return null; };
      ctx.lineWidth = A.lw(1.5);
      for (let y = 84; y <= 128; y += 8.7) {
        const xf = xAt(FR, y, 4 * NS, 8 * NS), xb = xAt(BK, y, 4 * NS, 8 * NS);
        if (xf === null || xb === null) continue;
        ctx.beginPath(); ctx.moveTo(xf, y); ctx.quadraticCurveTo((xf + xb) / 2, y + 4, xb, y); ctx.stroke();
      }
      // tail plates: across the tail at equal spacing
      const i8 = Math.round(7.3 * NS);
      for (let len = CUM[i8] + 3; len < CUM[N - 1] - 9; len += 6.4) {
        let i = i8; while (i < N - 2 && CUM[i] < len) i++;
        const a = FR[i], b = BK[i], m = S[i], t = NR[i];
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m.x + t[2] * 1.8, m.y + t[3] * 1.8, b[0], b[1]); ctx.stroke();
      }
      // small dorsal fin on the back, closed, with rays
      const ia = Math.round(5.0 * NS), ib = Math.round(6.9 * NS), pa = BK[ia], pb = BK[ib];
      const c1 = [pa[0] + 26, pa[1] - 6], c2 = [pb[0] + 26, pb[1] + 6];
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], pb[0], pb[1]); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      for (let r = 1; r <= 4; r++) {
        const f = r / 5, q = bz(pa, c1, c2, pb, f), ix = ia + Math.round((ib - ia) * f), p = BK[ix];
        seg(ctx, p[0] + 1.5, p[1], q[0] - 0.5, q[1]);
      }
      ring(ctx, A, 46, 80, 3.6); ring(ctx, A, 34, 62, 2.4); ring(ctx, A, 52, 102, 2.2);
    } });

  P.fix("coral", { name: "Clownfish", note: "A clownfish nestled in the tentacles of its sea anemone (replaces the tangled coral).",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const sc = 0.92, tx = 98, ty = 72;
      const F = (x, y) => [tx + (x - 100) * sc, ty + (y - 80) * sc];
      const path = (cmds, nb) => {
        if (!nb) ctx.beginPath();
        for (const c of cmds) {
          const k = c[0], v = c.slice(1), m = [];
          for (let i = 0; i < v.length; i += 2) m.push(...F(v[i], v[i + 1]));
          if (k === "M") ctx.moveTo(...m); else if (k === "L") ctx.lineTo(...m);
          else if (k === "C") ctx.bezierCurveTo(...m); else if (k === "Q") ctx.quadraticCurveTo(...m); else ctx.closePath();
        }
      };
      const BODY = [["M", 38, 82], ["C", 42, 60, 70, 44, 104, 46], ["C", 124, 47, 134, 60, 140, 74], ["L", 140, 92], ["C", 132, 104, 112, 114, 90, 114], ["C", 62, 114, 40, 104, 38, 82], ["Z"]];
      const TAIL = [["M", 140, 74], ["C", 152, 66, 160, 58, 170, 58], ["C", 178, 72, 178, 90, 170, 104], ["C", 160, 104, 152, 98, 140, 92], ["Z"]];
      const b1 = [[38, 82], [42, 60], [70, 44], [104, 46]], b2 = [[104, 46], [124, 47], [134, 60], [140, 74]];
      const pa = bz(...b1, 0.78), pb = bz(...b2, 0.7);
      const fa = [pa[0] - 4, pa[1] - 22], fb = [pb[0] - 4, pb[1] - 18];
      const DORS = [["M", pa[0], pa[1]], ["C", pa[0] - 6, pa[1] - 24, pb[0] - 12, pb[1] - 28, pb[0], pb[1]]];
      // anemone behind the fish
      ctx.save();
      for (const cmds of [BODY, TAIL, DORS.concat([["Z"]])]) { ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000); path(cmds, true); ctx.clip("evenodd"); }
      const rimY = (x) => 162 - 7 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 100) / 38, 2)));
      ctx.lineWidth = A.lw(2.8);
      for (let i = 0; i < 15; i++) {
        const x0 = 66 + i * 4.9, dxo = (x0 - 100) / 36, len = (i % 2 ? 44 : 64) - Math.abs(dxo) * 10;
        const ang = -PI / 2 + dxo * 0.28, y0 = rimY(x0) + 1;
        ctx.beginPath();
        for (let t = 0; t <= len; t += 1) {
          const wob = Math.sin(t / 6.5 + i * 1.3) * 1.8 * Math.min(1, t / 14);
          const x = x0 + Math.cos(ang) * t - Math.sin(ang) * wob, y = y0 + Math.sin(ang) * t + Math.cos(ang) * wob;
          t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.ellipse(100, 162, 36, 7, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(84, 168); ctx.bezierCurveTo(87, 178, 87, 183, 74, 190); ctx.moveTo(116, 168); ctx.bezierCurveTo(113, 178, 113, 183, 126, 190); ctx.moveTo(74, 190); ctx.lineTo(126, 190); ctx.stroke();
      // fish
      ctx.lineWidth = A.lw(2.4);
      path(BODY); ctx.stroke();
      ctx.save(); path(BODY); ctx.clip();
      for (const [x, w] of [[78, 13], [116, 11]]) path([["M", x, 30], ["Q", x - 12, 82, x, 130], ["L", x + w, 130], ["Q", x - 12 + w, 82, x + w, 30], ["Z"]]), ctx.fill();
      ctx.restore();
      path(TAIL); ctx.stroke();
      ctx.lineWidth = A.lw(1.5);
      for (const [ex, ey] of [[171, 67], [175, 81], [171, 95]]) { const p = F(146, 82), q = F(ex, ey); seg(ctx, p[0], p[1], q[0], q[1]); }
      // dorsal fin, closed by the back, with rays
      ctx.lineWidth = A.lw(2.2); path(DORS); ctx.stroke();
      ctx.lineWidth = A.lw(1.5);
      for (let r = 1; r <= 3; r++) {
        const f = r / 4, q = bz(pa, [pa[0] - 6, pa[1] - 24], [pb[0] - 12, pb[1] - 28], pb, f);
        const base = f < 0.5 ? bz(...b1, 0.78 + 0.22 * (f / 0.5)) : bz(...b2, 0.7 * ((f - 0.5) / 0.5));
        { const bb = F(base[0], base[1]), qq = F(q[0], q[1]); seg(ctx, bb[0] + (qq[0] - bb[0]) * 0.18, bb[1] + (qq[1] - bb[1]) * 0.18 - 2, qq[0], qq[1] + 2.5); }
      }
      // pelvic and pectoral fins
      ctx.lineWidth = A.lw(2.2);
      path([["M", 92, 90], ["C", 104, 86, 112, 96, 104, 106], ["C", 98, 102, 94, 96, 92, 90], ["Z"]]); ctx.stroke();
      // eye and mouth
      const e = F(56, 74); ring(ctx, A, e[0], e[1], 4.8, 1.8); circ(ctx, e[0] + 1, e[1], 2.4); ctx.fill();
      ctx.lineWidth = A.lw(1.6); path([["M", 40, 90], ["Q", 46, 94, 52, 92]]); ctx.stroke();
      for (const [x, y, r] of [[172, 34, 3.4], [183, 54, 2.4], [28, 98, 3.4], [38, 120, 2.4]]) ring(ctx, A, x, y, r, 1.4);
    } });

  P.fix("nautilus", { name: "Nautilus", note: "A chambered nautilus shell: one smooth logarithmic spiral with evenly stepped chamber walls.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const cx = 106, cy = 98, g = 2.0, b = Math.log(g) / TAU, T = 2.35 * TAU, Rmax = 80, r0 = Rmax / Math.exp(b * T);
      const S = (th) => { const r = r0 * Math.exp(b * th); return [cx + r * Math.cos(th), cy + r * Math.sin(th), r]; };
      // chamber walls
      ctx.lineWidth = A.lw(1.6);
      for (let th = T - 0.62; th > TAU + 0.3; th -= 0.5) {
        const o = S(th), i = S(th - TAU), rc = (o[2] + i[2]) / 2 * 1.04, a = th - 0.42;
        ctx.beginPath(); ctx.moveTo(i[0], i[1]);
        ctx.quadraticCurveTo(cx + rc * Math.cos(a), cy + rc * Math.sin(a), o[0], o[1]); ctx.stroke();
      }
      // shell outline
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath();
      for (let th = -0.4 * PI, k = 0; th <= T + 0.0001; th += 0.04, k++) { const p = S(th); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      const e = S(T), i = S(T - TAU); ctx.lineTo(e[0], e[1]); ctx.lineTo(i[0], i[1]); ctx.stroke();
      // aperture lip: second line just inside the opening
      for (const [x, y, r] of [[26, 52, 3.6], [36, 34, 2.4], [20, 72, 2.4]]) ring(ctx, A, x, y, r, 1.4);
    } });


  P.fix("school", { name: "School of Fish", note: "Three rings of identical fish all swimming the same way round, in three sizes.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      function fish(x, y, ang, L) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.lineWidth = A.lw(1.7);
        ctx.beginPath(); ctx.moveTo(L * 0.5, 0);
        ctx.bezierCurveTo(L * 0.3, -L * 0.3, -L * 0.05, -L * 0.28, -L * 0.2, -L * 0.07);
        ctx.lineTo(-L * 0.5, -L * 0.22); ctx.quadraticCurveTo(-L * 0.4, 0, -L * 0.5, L * 0.22); ctx.lineTo(-L * 0.2, L * 0.07);
        ctx.bezierCurveTo(-L * 0.05, L * 0.28, L * 0.3, L * 0.3, L * 0.5, 0);
        ctx.closePath(); ctx.stroke();
        circ(ctx, L * 0.28, -L * 0.05, Math.max(1.5, L * 0.06)); ctx.fill();
        ctx.restore();
      }
      [[74, 9, 30, 0.2], [50, 7, 25, 0.5], [26, 4, 19, 0.1]].forEach(([R, n, L, off]) => {
        for (let k = 0; k < n; k++) { const th = off + k * TAU / n; fish(100 + R * Math.cos(th), 100 + R * Math.sin(th), th + PI / 2, L); }
      });
    } });

  P.fix("turtle", { name: "Sea Turtle", note: "A sea turtle from above with a seven-scute shell, a head and four matching flippers.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const cx = 100, cy = 106, rx = 40, ry = 48;
      const shell = () => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); };
      const head = () => { ctx.beginPath(); ctx.ellipse(100, 38, 12, 14, 0, 0, TAU); };
      const flip = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); ctx.quadraticCurveTo(pts[3][0], pts[3][1], pts[4][0], pts[4][1]); ctx.closePath(); };
      // flippers, hidden where the shell covers them
      ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.clip("evenodd");
      ctx.lineWidth = A.lw(2.2);
      for (const s of [-1, 1]) {
        const X = (x) => 100 + s * x;
        flip([[X(30), 72], [X(52), 40], [X(82), 36], [X(66), 66], [X(36), 84]]); ctx.stroke();
        flip([[X(30), 138], [X(46), 150], [X(62), 160], [X(50), 138], [X(34), 126]]); ctx.stroke();
      }
      ctx.restore();
      // tail
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.moveTo(94, 152); ctx.lineTo(100, 172); ctx.lineTo(106, 152); ctx.stroke();
      // shell, hidden behind the head
      ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, 1000, 1000); ctx.ellipse(100, 38, 12, 14, 0, 0, TAU); ctx.clip("evenodd");
      ctx.lineWidth = A.lw(2.4); shell(); ctx.stroke();
      ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.ellipse(cx, cy, rx - 6, ry - 6, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      // head
      ctx.lineWidth = A.lw(2.2); head(); ctx.stroke();
      for (const s of [-1, 1]) { circ(ctx, 100 + s * 5.5, 36, 1.8); ctx.fill(); }
      // scutes: centre hexagon with spokes to the inner rim
      const hr = 15, hv = [];
      for (let k = 0; k < 6; k++) { const a = -PI / 2 + k * PI / 3; hv.push([cx + hr * Math.cos(a), cy + hr * 1.1 * Math.sin(a)]); }
      ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); hv.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = -PI / 2 + k * PI / 3, ex = cx + (rx - 6) * Math.cos(a), ey = cy + (ry - 6) * Math.sin(a);
        seg(ctx, hv[k][0], hv[k][1], ex, ey);
      }
    } });

  P.fix("shark", { name: "Shark", note: "A shark in profile with dorsal, pectoral and tail fins, gills, an eye and a toothy mouth.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const T1 = [[16, 106], [34, 80], [78, 70], [112, 74]], T2 = [[112, 74], [134, 77], [150, 90], [160, 96]];
      const B1 = [[158, 108], [130, 124], [70, 138], [40, 126]];
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.moveTo(16, 106);
      ctx.bezierCurveTo(...T1[1], ...T1[2], ...T1[3]); ctx.bezierCurveTo(...T2[1], ...T2[2], ...T2[3]);
      ctx.bezierCurveTo(166, 84, 176, 68, 184, 56);
      ctx.bezierCurveTo(176, 76, 172, 92, 172, 100);
      ctx.bezierCurveTo(172, 110, 176, 122, 180, 134);
      ctx.bezierCurveTo(172, 128, 166, 116, 158, 108);
      ctx.bezierCurveTo(...B1[1], ...B1[2], ...B1[3]);
      ctx.bezierCurveTo(26, 120, 18, 112, 16, 106);
      ctx.closePath(); ctx.stroke();
      // dorsal fin
      const a = bz(...T1, 0.6), b = bz(...T2, 0.3);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]);
      ctx.bezierCurveTo(a[0] + 4, a[1] - 14, a[0] + 14, a[1] - 30, a[0] + 28, a[1] - 38);
      ctx.bezierCurveTo(b[0] - 2, b[1] - 20, b[0] - 2, b[1] - 8, b[0], b[1]); ctx.stroke();
      // pectoral fin
      const c = bz(...B1, 0.3), d = bz(...B1, 0.55);
      ctx.beginPath(); ctx.moveTo(c[0], c[1]);
      ctx.quadraticCurveTo(c[0] - 6, c[1] + 24, c[0] - 38, c[1] + 32);
      ctx.quadraticCurveTo(d[0] + 4, d[1] + 14, d[0], d[1]); ctx.stroke();
      // gills, eye
      ctx.lineWidth = A.lw(1.6);
      for (let i = 0; i < 3; i++) { const x = 58 + i * 7; ctx.beginPath(); ctx.moveTo(x, 96); ctx.quadraticCurveTo(x + 5, 105, x, 114); ctx.stroke(); }
      circ(ctx, 38, 98, 2.8); ctx.fill();
      // mouth and teeth
      ctx.lineWidth = A.lw(1.8);
      const M = [[17, 108], [30, 118], [46, 120], [58, 118]];
      ctx.beginPath(); ctx.moveTo(M[0][0], M[0][1]); ctx.bezierCurveTo(...M[1], ...M[2], ...M[3]); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const t = 0.25 + i * 0.2, p = bz(...M, t), q = bz(...M, t + 0.1);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 7); ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = A.lw(1.8);
      wave(ctx, 30, 90, 176, 2.2, 20); wave(ctx, 102, 164, 176, 2.2, 20); wave(ctx, 60, 130, 188, 2.2, 24);
    } });

  P.fix("starfish", { name: "Starfish", note: "One large five-armed starfish with a dotted ridge down each arm.",
    draw(A) {
      const { ctx } = A;
      const pts = [];
      for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? 36 : 84; pts.push([100 + r * Math.cos(a), 104 + r * Math.sin(a)]); }
      ctx.lineWidth = A.lw(2.4); ctx.lineJoin = "round";
      ctx.beginPath(); smooth(ctx, pts, true, 0.5); ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const a = -PI / 2 + k * TAU / 5;
        for (const r of [28, 44, 60]) { circ(ctx, 100 + r * Math.cos(a), 104 + r * Math.sin(a), 2.8); ctx.fill(); }
      }
      ctx.lineWidth = A.lw(1.8); circ(ctx, 100, 104, 9); ctx.stroke();
    } });

})(typeof window !== "undefined" ? window : globalThis);

/* Redrawn designs, set 6 (PBArt.fix calls): Angels, Tech, Cities. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2, PI = Math.PI;

  /* ---------- helpers ---------- */
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function seg(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function smooth(ctx, pts, closed, t) {
    t = t === undefined ? 0.5 : t;
    const n = pts.length;
    ctx.moveTo(pts[0][0], pts[0][1]);
    const g = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t / 3, p1[1] + (p2[1] - p0[1]) * t / 3,
        p2[0] - (p3[0] - p1[0]) * t / 3, p2[1] - (p3[1] - p1[1]) * t / 3, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  /* stroke the current path; optionally fill it with the background first so it hides what is behind */
  function inked(A, w, fill) {
    const { ctx } = A;
    if (fill !== false) { ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    ctx.lineWidth = A.lw(w); ctx.stroke();
  }
  /* rounded-tip feather from base (x,y) pointing at angle a, length L, half-width w */
  function featherPath(ctx, x, y, a, L, w) {
    const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const P0 = (u, v) => [x + dx * u + nx * v, y + dy * u + ny * v];
    const b = P0(0, 0), t = P0(L, 0);
    const c1 = P0(L * 0.25, w * 1.05), c2 = P0(L * 1.0, w * 1.0);
    const d1 = P0(L * 1.0, -w * 1.0), d2 = P0(L * 0.25, -w * 1.05);
    ctx.beginPath(); ctx.moveTo(b[0], b[1]);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], t[0], t[1]);
    ctx.bezierCurveTo(d1[0], d1[1], d2[0], d2[1], b[0], b[1]);
    ctx.closePath();
  }
  /* a wing: an arched arm with three tiers of rounded feathers hanging from it.
     (sx,sy) is the shoulder, dir +1 right / -1 left, sc scales, o tweaks. */
  function wing(A, sx, sy, dir, sc, o) {
    const { ctx } = A;
    o = o || {};
    const S = (x, y) => [sx + dir * x * sc, sy + y * sc];
    const p = [[0, 0], [0, -34], [12, -62], [40, -62]];
    const bz = (u) => {
      const m = 1 - u;
      return [m * m * m * p[0][0] + 3 * m * m * u * p[1][0] + 3 * m * u * u * p[2][0] + u * u * u * p[3][0],
        m * m * m * p[0][1] + 3 * m * m * u * p[1][1] + 3 * m * u * u * p[2][1] + u * u * u * p[3][1]];
    };
    const tiers = [
      { n: 8, L: 80, w: 11, u0: 0.3 },
      { n: 6, L: 54, w: 10, u0: 0.4 },
      { n: 4, L: 32, w: 8.4, u0: 0.5 },
    ];
    for (const t of tiers) {
      for (let i = 0; i < t.n; i++) {
        // outer feather first so inner ones overlap it
        const u = 1 - (1 - t.u0) * (i / (t.n - 1));
        const b = bz(u);
        const ang = deg(100 - 76 * u);
        const len = t.L * (0.55 + 0.45 * u);
        const base = S(b[0], b[1]);
        const a2 = dir > 0 ? ang : PI - ang;
        featherPath(ctx, base[0], base[1], a2, len * sc, t.w * sc);
        inked(A, 1.5);
      }
    }
    // the arm on top
    ctx.beginPath();
    const q = [0, 0.25, 0.5, 0.75, 1].map((u) => S(...bz(u)));
    ctx.moveTo(q[0][0], q[0][1]);
    const s1 = S(p[1][0], p[1][1]), s2 = S(p[2][0], p[2][1]), s3 = S(p[3][0], p[3][1]);
    ctx.bezierCurveTo(s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]);
    ctx.lineWidth = A.lw(2.2); ctx.stroke();
  }
  const deg = (d) => d * PI / 180;
  function sparkle(A, x, y, r, w) {
    const { ctx } = A;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r);
    ctx.closePath();
    ctx.lineWidth = A.lw(w || 1.3); ctx.stroke();
  }
  /* union-outline cloud from puff circles [x,y,r], flat base at by from bx0 to bx1 */
  function cloud(A, puffs, by, bx0, bx1, w) {
    const { ctx } = A;
    ctx.lineWidth = A.lw(w);
    puffs.forEach(([x, y, r], i) => {
      let open = false;
      ctx.beginPath();
      for (let d = 0; d <= 720; d++) {
        const a = d * PI / 360, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        let vis = py <= y + 0.001 || (py <= by + 0.01 && (i === 0 ? px <= x : i === puffs.length - 1 ? px >= x : false));
        for (let j = 0; vis && j < puffs.length; j++) {
          if (j === i) continue;
          const q = puffs[j];
          if (Math.hypot(px - q[0], py - q[1]) < q[2] - 0.02) vis = false;
        }
        if (vis) { if (!open) { ctx.moveTo(px, py); open = true; } else ctx.lineTo(px, py); } else open = false;
      }
      ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(bx0, by); ctx.lineTo(bx1, by); ctx.stroke();
  }

  /* ================= ANGELS ================= */
  P.fix("tiles", { name: "Stars & halos", note: "A tidy grid of four-point stars alternating with small halo rings, evenly framed.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const n = 4, cell = 42, x0 = 100 - (n * cell) / 2 + cell / 2;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = x0 + i * cell, y = x0 + j * cell;
        if ((i + j) % 2 === 0) {
          sparkle(A, x, y, 17, 1.6);
          circ(ctx, x, y, 2.6); ctx.fill();
        } else {
          ctx.beginPath(); ctx.ellipse(x, y, 16, 6.5, 0, 0, TAU); ctx.lineWidth = A.lw(2.4); ctx.stroke();
        }
      }
      ctx.restore();
    } });

  /* ================= TECH ================= */
  P.fix("pixels", { name: "Pixel fade", note: "A whole-cell grid of pixel squares, solid and outlined, thinning smoothly from one corner to the other.",
    draw(A) {
      const { ctx, rng } = A;
      ctx.save();
      const n = 14, pitch = 12, sz = 8.4, x0 = 100 - (n * pitch - (pitch - sz)) / 2;
      const bay = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const corner = Math.floor(rng() * 4);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const ii = corner & 1 ? n - 1 - i : i, jj = corner & 2 ? n - 1 - j : j;
        const t = (ii + jj) / (2 * (n - 1));          // 0 at the dense corner, 1 at the far one
        const level = 3.1 * (1 - t) - 0.05;
        const b = (bay[(j % 4) * 4 + (i % 4)] + 0.5) / 16;
        const x = x0 + i * pitch, y = x0 + j * pitch;
        if (b < level - 1) ctx.fillRect(x, y, sz, sz);
        else if (b < level) { ctx.lineWidth = A.lw(1.4); ctx.strokeRect(x + 0.7, y + 0.7, sz - 1.4, sz - 1.4); }
      }
      ctx.restore();
    } });
  P.fix("binary", { name: "Binary rain", note: "Fourteen falling columns of 0s (rings) and 1s (bars with a flag), each starting and ending at its own height.",
    draw(A) {
      const { ctx, rng } = A;
      ctx.save();
      for (let c = 0; c < 14; c++) {
        const x = 17 + c * 12.9, len = 6 + ((rng() * 9) | 0), y0 = 12 + rng() * 40;
        for (let k = 0; k < len; k++) {
          const y = y0 + k * 12;
          if (y > 180) break;
          if (rng() < 0.5) { ctx.beginPath(); ctx.ellipse(x, y + 4.5, 3.1, 4.6, 0, 0, TAU); ctx.lineWidth = A.lw(1.4); ctx.stroke(); }
          else { ctx.lineWidth = A.lw(1.5); ctx.beginPath(); ctx.moveTo(x - 3, y + 2.2); ctx.lineTo(x + 0.6, y - 0.2); ctx.lineTo(x + 0.6, y + 9.2); ctx.stroke(); }
        }
      }
      ctx.restore();
    } });
  P.fix("network", { name: "Network", note: "A web of nodes linked to near neighbours across the whole plate, with larger ringed hubs.",
    draw(A) {
      const { ctx, rng } = A;
      ctx.save();
      const nx = 6, ny = 5, px = 30, py = 36, x0 = 100 - (nx - 1) * px / 2, y0 = 100 - (ny - 1) * py / 2, pts = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
        pts.push({ x: x0 + i * px + (rng() - 0.5) * 15, y: y0 + j * py + (rng() - 0.5) * 17, hub: (j * 2 + i) % 7 === 0 });
      const cand = [];
      pts.forEach((p, i) => pts.forEach((q, j) => { if (j > i) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 52) cand.push([i, j, d]); } }));
      cand.sort((a, b) => a[2] - b[2]);
      const ccw = (a, b, c) => (c.y - a.y) * (b.x - a.x) - (b.y - a.y) * (c.x - a.x);
      const cross = (a, b, c, d) => ccw(a, c, d) * ccw(b, c, d) < 0 && ccw(a, b, c) * ccw(a, b, d) < 0;
      const links = [];
      for (const [i, j, d] of cand) {
        const p = pts[i], q = pts[j];
        let ok = true;
        for (let k = 0; ok && k < pts.length; k++) {
          if (k === i || k === j) continue;
          const r = pts[k], t = Math.max(0, Math.min(1, ((r.x - p.x) * (q.x - p.x) + (r.y - p.y) * (q.y - p.y)) / (d * d)));
          if (Math.hypot(p.x + t * (q.x - p.x) - r.x, p.y + t * (q.y - p.y) - r.y) < 7) ok = false;
        }
        for (const [u, v] of links) { if (!ok) break; if (u !== i && u !== j && v !== i && v !== j && cross(p, q, pts[u], pts[v])) ok = false; }
        if (ok) links.push([i, j]);
      }
      ctx.lineWidth = A.lw(1.3);
      for (const [i, j] of links) seg(ctx, pts[i].x, pts[i].y, pts[j].x, pts[j].y);
      pts.forEach((p) => {
        const r = p.hub ? 5.4 : 3.6;
        circ(ctx, p.x, p.y, r); inked(A, 1.5);
        if (p.hub) { circ(ctx, p.x, p.y, r + 4); ctx.lineWidth = A.lw(1.2); ctx.stroke(); }
      });
      ctx.restore();
    } });
  P.fix("eq", { name: "Equalizer", note: "Fourteen columns of equal blocks rising and falling like a spectrum, each topped by a hollow peak block.",
    draw(A) {
      const { ctx, rng } = A;
      ctx.save();
      const cols = 14, pitch = 12, bw = 8.4, rows = 12, rp = 12, bh = 8.4;
      const x0 = 100 - (cols * pitch - (pitch - bw)) / 2, yb = 100 + (rows * rp - (rp - bh)) / 2 - bh;
      const ph = rng() * 6, raw = [];
      for (let i = 0; i < cols; i++) raw.push(0.5 + 0.28 * Math.sin(i * 0.55 + ph) + 0.16 * Math.sin(i * 1.3 + ph * 1.7));
      const lo = Math.min(...raw), hi = Math.max(...raw);
      for (let i = 0; i < cols; i++) {
        const h = 2 + Math.round((raw[i] - lo) / (hi - lo) * 8);          // 2..10 filled blocks
        for (let k = 0; k < h; k++) ctx.fillRect(x0 + i * pitch, yb - k * rp, bw, bh);
        ctx.lineWidth = A.lw(1.4);
        ctx.strokeRect(x0 + i * pitch + 0.7, yb - h * rp + 0.7, bw - 1.4, bh - 1.4);
      }
      ctx.restore();
    } });
  P.fix("sprites", { name: "Pixel invader", note: "A single large space-invader sprite built from solid 11 mm pixel squares.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const rows = ["00100000100", "00010001000", "00111111100", "01101110110", "11111111111", "10111111101", "10100000101", "00011011000"];
      const pitch = 15, sz = 11.4, x0 = 100 - (11 * pitch - (pitch - sz)) / 2, y0 = 100 - (8 * pitch - (pitch - sz)) / 2;
      rows.forEach((row, j) => { for (let i = 0; i < 11; i++) if (row[i] === "1") ctx.fillRect(x0 + i * pitch, y0 + j * pitch, sz, sz); });
      ctx.restore();
    } });

  /* ================= CITIES ================= */
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
  }
  function poly(ctx, pts, close) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close) ctx.closePath();
  }
  /* polyline with rounded corners */
  function roundLine(ctx, pts, r) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) ctx.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r);
    const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]);
  }
  function crescent(A, x, y, r, w) {
    const { ctx } = A;
    const d = r * 0.5, r2 = r * 0.82;
    const xi = (d * d + r * r - r2 * r2) / (2 * d), yi = Math.sqrt(r * r - xi * xi);
    const phi = Math.atan2(yi, xi), p2 = Math.atan2(-yi, xi - d), p1 = Math.atan2(yi, xi - d);
    ctx.beginPath();
    ctx.arc(x, y, r, phi, TAU - phi, false);
    ctx.arc(x + d, y, r2, p2, p1, true);
    ctx.closePath(); ctx.lineWidth = A.lw(w || 1.8); ctx.stroke();
  }

  P.fix("isocity", { name: "Isometric city", note: "A nine-block isometric city on a raised plate, towers drawn back to front so no hidden lines show through.",
    draw(A, ) {
      const { ctx } = A;
      ctx.save();
      const u = 26, b = 17, cx = 100, cy = 112;
      const px = (i, j, h) => [cx + (i - j) * u * 0.866, cy + (i + j - 2) * u * 0.5 - h];
      const hs = [[20, 34, 26], [46, 70, 24], [30, 22, 50]];   // heights [row j][col i]
      // plate
      const e = 1.5 * u + 7, plate = 7;
      const c = (i, j, h) => [cx + (i - j) * 0.866 * u / u * 1, 0];
      const P3 = (a, bq, h) => [cx + (a - bq) * 0.866, cy + (a + bq) * 0.5 - h];   // a,b in mm along the two grid axes
      const L = 1.5 * u + 7;
      const T = [P3(-L, -L, 0), P3(L, -L, 0), P3(L, L, 0), P3(-L, L, 0)];
      const Td = T.map((p) => [p[0], p[1] + plate]);
      // sides of the plate
      poly(ctx, [T[3], T[2], Td[2], Td[3]], true); inked(A, 2);
      poly(ctx, [T[2], T[1], Td[1], Td[2]], true); inked(A, 2);
      poly(ctx, T, true); inked(A, 2);
      // buildings, back to front
      const order = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) order.push([i, j]);
      order.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]) || p[0] - q[0]);
      for (const [i, j] of order) {
        const ca = (i - 1) * u, cb = (j - 1) * u, h = hs[j][i], r = b / 2;
        const base = [P3(ca - r, cb - r, 0), P3(ca + r, cb - r, 0), P3(ca + r, cb + r, 0), P3(ca - r, cb + r, 0)];
        const topq = [P3(ca - r, cb - r, h), P3(ca + r, cb - r, h), P3(ca + r, cb + r, h), P3(ca - r, cb + r, h)];
        poly(ctx, [topq[3], topq[2], base[2], base[3]], true); inked(A, 1.8);   // left (front-left) face
        poly(ctx, [topq[2], topq[1], base[1], base[2]], true); inked(A, 1.8);   // right face
        poly(ctx, topq, true); inked(A, 1.8);                                   // roof
        // floor lines on both faces
        ctx.lineWidth = A.lw(1.2);
        const n = h >= 46 ? 3 : h >= 30 ? 2 : 1;
        for (let k = 1; k <= n; k++) {
          const f = k / (n + 1), hh = h * f;
          const l0 = P3(ca - r, cb + r, hh), l1 = P3(ca + r, cb + r, hh), r1 = P3(ca + r, cb - r, hh);
          ctx.beginPath(); ctx.moveTo(l0[0], l0[1]); ctx.lineTo(l1[0], l1[1]); ctx.lineTo(r1[0], r1[1]); ctx.stroke();
        }
      }
      ctx.restore();
    } });

  P.fix("metro-cities", { name: "Transit map", note: "Three transit lines in three clean styles (solid, double, dashed) with rounded 45 degree bends, stations and interchanges.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      ctx.lineCap = "butt"; ctx.lineJoin = "round";
      const Bp = [[56, 18], [56, 100], [96, 140], [182, 140]];
      const Ap = [[18, 56], [92, 56], [122, 86], [182, 86]];
      const Cp = [[116, 16], [150, 50], [150, 148], [126, 172], [30, 172]];
      // line B: double rail
      roundLine(ctx, Bp, 12); ctx.lineWidth = A.lw(6); ctx.stroke();
      roundLine(ctx, Bp, 12); ctx.strokeStyle = A.bg; ctx.lineWidth = A.lw(2.4); ctx.stroke(); ctx.strokeStyle = A.ink;
      // line C: dashed
      roundLine(ctx, Cp, 12); ctx.setLineDash([8, 5]); ctx.lineWidth = A.lw(3); ctx.stroke(); ctx.setLineDash([]);
      // line A: solid
      roundLine(ctx, Ap, 12); ctx.lineWidth = A.lw(3.6); ctx.stroke();
      ctx.lineCap = "round";
      const st = (x, y) => { circ(ctx, x, y, 4); inked(A, 1.8); };
      const ix = (x, y) => { circ(ctx, x, y, 7); inked(A, 2.2); circ(ctx, x, y, 2.6); ctx.fill(); };
      for (const [x, y] of [[18, 56], [32, 56], [76, 56], [107, 71], [182, 86], [166, 86]]) st(x, y);
      for (const [x, y] of [[56, 18], [56, 36], [56, 78], [76, 120], [122, 140], [182, 140], [166, 140]]) st(x, y);
      for (const [x, y] of [[116, 16], [133, 33], [150, 118], [138, 160], [100, 172], [68, 172], [30, 172]]) st(x, y);
      for (const [x, y] of [[56, 56], [150, 86], [150, 140]]) ix(x, y);
      ctx.restore();
    } });

  P.fix("ferris", { name: "Ferris wheel", note: "A spoked wheel with twelve evenly hung gondolas on an A-frame stand.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const C = [100, 80], R = 54;
      // stand (behind the wheel disc)
      ctx.lineWidth = A.lw(2.6);
      seg(ctx, C[0], C[1], 44, 176); seg(ctx, C[0], C[1], 156, 176);
      ctx.lineWidth = A.lw(2.4); seg(ctx, 36, 176, 164, 176);
      // wheel disc hides stand inside the rim
      circ(ctx, C[0], C[1], R + 1); ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink;
      circ(ctx, C[0], C[1], R); ctx.lineWidth = A.lw(2.4); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      for (let k = 0; k < 8; k++) { const a = k * PI / 4; seg(ctx, C[0] + Math.cos(a) * 10, C[1] + Math.sin(a) * 10, C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R); }
      circ(ctx, C[0], C[1], 10); inked(A, 2); circ(ctx, C[0], C[1], 3.5); ctx.fill();
      // gondolas hang straight down from 16 rim points (drawn before the wheel rim would be covered)
      for (let k = 0; k < 12; k++) {
        const a = k * TAU / 12 + PI / 12, x = C[0] + Math.cos(a) * R, y = C[1] + Math.sin(a) * R;
        ctx.lineWidth = A.lw(1.3); seg(ctx, x, y, x, y + 6);
        ctx.beginPath(); ctx.moveTo(x - 5, y + 16); ctx.lineTo(x - 5, y + 11); ctx.arc(x, y + 11, 5, PI, 0); ctx.lineTo(x + 5, y + 16); ctx.closePath();
        inked(A, 1.4);
      }
      ctx.restore();
    } });

  P.fix("clock", { name: "Clock tower", note: "A Gothic clock tower with a big four-hand-free face, lancet windows and spire, with two clouds and three birds well clear of it.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      // spire
      ctx.beginPath(); ctx.moveTo(84, 54); ctx.lineTo(100, 12); ctx.lineTo(116, 54); inked(A, 2);
      seg(ctx, 100, 12, 100, 5);
      // clock block
      ctx.beginPath(); ctx.rect(76, 54, 48, 64); inked(A, 2.2);
      ctx.lineWidth = A.lw(1.8); seg(ctx, 72, 54, 128, 54);
      // face
      circ(ctx, 100, 86, 20); inked(A, 2.2);
      circ(ctx, 100, 86, 16); ctx.lineWidth = A.lw(1.2); ctx.stroke();
      ctx.lineWidth = A.lw(1.6);
      for (let k = 0; k < 12; k++) { const a = k * PI / 6; seg(ctx, 100 + Math.cos(a) * 11.5, 86 + Math.sin(a) * 11.5, 100 + Math.cos(a) * 14, 86 + Math.sin(a) * 14); }
      ctx.lineWidth = A.lw(2.6); seg(ctx, 100, 86, 100, 75); seg(ctx, 100, 86, 108, 90);
      circ(ctx, 100, 86, 2); ctx.fill();
      // shaft
      ctx.beginPath(); ctx.moveTo(80, 118); ctx.lineTo(80, 170); ctx.moveTo(120, 118); ctx.lineTo(120, 170); ctx.lineWidth = A.lw(2.2); ctx.stroke();
      ctx.lineWidth = A.lw(1.6);
      for (const wx of [90, 110]) { ctx.beginPath(); ctx.moveTo(wx - 4, 150); ctx.lineTo(wx - 4, 132); ctx.arc(wx, 132, 4, PI, 0); ctx.lineTo(wx + 4, 150); ctx.closePath(); ctx.stroke(); }
      ctx.beginPath(); ctx.rect(72, 168, 56, 10); inked(A, 2);
      seg(ctx, 40, 178, 160, 178);
      // clouds, well away from the tower
      cloud(A, [[26, 62, 8], [38, 56, 11], [52, 62, 8]], 70, 18, 60, 1.8);
      cloud(A, [[142, 126, 8], [155, 119, 11], [170, 126, 8]], 134, 134, 178, 1.8);
      // birds
      for (const [bx, by] of [[142, 34], [160, 46], [146, 58]]) {
        ctx.beginPath(); ctx.moveTo(bx - 7, by); ctx.quadraticCurveTo(bx - 3.5, by - 6, bx, by); ctx.quadraticCurveTo(bx + 3.5, by - 6, bx + 7, by); ctx.lineWidth = A.lw(1.5); ctx.stroke();
      }
      ctx.restore();
    } });

  /* ---- round 2: fan wings (feathers share their side lines, so nothing fuses) ---- */
  function sectorFeather(A, ox, oy, dir, th0, th1, r0, R, fill) {
    const { ctx } = A;
    const pt = (r, th) => [ox + dir * r * Math.cos(th), oy + r * Math.sin(th)];
    const half = (th1 - th0) / 2, Rt = R / (1 + Math.sin(half));
    const A0 = pt(r0, th0), A1 = pt(Rt, th0), B1 = pt(Rt, th1), B0 = pt(r0, th1);
    const M = [(A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2], rad = Math.hypot(A1[0] - B1[0], A1[1] - B1[1]) / 2;
    const out = pt(1, (th0 + th1) / 2), dv = [out[0] - ox, out[1] - oy];
    const aMid = Math.atan2(dv[1], dv[0]);
    const a1 = Math.atan2(A1[1] - M[1], A1[0] - M[0]), a2 = Math.atan2(B1[1] - M[1], B1[0] - M[0]);
    const md = (x) => ((x % TAU) + TAU) % TAU;
    const cw = md(aMid - a1) <= md(a2 - a1);
    ctx.beginPath(); ctx.moveTo(A0[0], A0[1]); ctx.lineTo(A1[0], A1[1]);
    ctx.arc(M[0], M[1], rad, a1, a2, !cw); ctx.lineTo(B0[0], B0[1]);
    if (fill) { ctx.save(); ctx.closePath(); ctx.fillStyle = A.bg; ctx.fill(); ctx.restore(); }
  }
  /* spec: r0, centres (deg), pitch (deg), R (outer radius per feather), fr (tier length fractions) */
  function fanWing(A, ox, oy, dir, sp, w) {
    const { ctx } = A;
    w = w || 1.8;
    const half = deg(sp.pitch) / 2;
    for (const f of sp.fr) {
      sp.centres.forEach((c, i) => {
        const R = sp.r0 + (sp.R[i] - sp.r0) * f;
        sectorFeather(A, ox, oy, dir, deg(c) - half, deg(c) + half, sp.r0, R, true);
        ctx.lineWidth = A.lw(w); ctx.stroke();
      });
    }
    // arm along the roots
    const t0 = deg(sp.centres[0]) - half, t1 = deg(sp.centres[sp.centres.length - 1]) + half;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) { const th = t0 + (t1 - t0) * k / 20, x = ox + dir * sp.r0 * Math.cos(th), y = oy + sp.r0 * Math.sin(th); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.lineWidth = A.lw(w + 0.4); ctx.stroke();
  }

  /* ================= ANGELS (round 2) ================= */
  P.fix("wings", { name: "Wings & halo", note: "A symmetrical pair of three-tier fan wings either side of a round medallion crowned by a halo.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const sp = { r0: 26, centres: [-72, -57, -42, -27, -12], pitch: 15, R: [44, 56, 66, 72, 76], fr: [1, 0.58] };
      fanWing(A, 113, 118, 1, sp); fanWing(A, 87, 118, -1, sp);
      const lo = { r0: 26, centres: [12, 27, 42, 57, 72], pitch: 15, R: [66, 62, 54, 46, 40], fr: [1, 0.58] };
      fanWing(A, 113, 118, 1, lo); fanWing(A, 87, 118, -1, lo);
      circ(ctx, 100, 118, 25); inked(A, 2.2);
      circ(ctx, 100, 118, 17); ctx.lineWidth = A.lw(1.4); ctx.stroke();
      sparkle(A, 100, 118, 9, 1.4);
      ctx.beginPath(); ctx.ellipse(100, 44, 18, 6, 0, 0, TAU); ctx.lineWidth = A.lw(2.2); ctx.stroke();
      ctx.restore();
    } });
  P.fix("shield", { name: "Shield & sword", note: "A cross shield with a sword behind it and a three-tier fan wing on either side.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const sp = { r0: 24, centres: [-66, -51, -36, -21, -6], pitch: 15, R: [38, 46, 52, 56, 58], fr: [1, 0.6] };
      fanWing(A, 122, 112, 1, sp, 1.6); fanWing(A, 78, 112, -1, sp, 1.6);
      // sword behind
      ctx.beginPath(); ctx.moveTo(95, 40); ctx.lineTo(95, 160); ctx.lineTo(100, 182); ctx.lineTo(105, 160); ctx.lineTo(105, 40); ctx.closePath(); inked(A, 1.6);
      ctx.lineWidth = A.lw(3.2); seg(ctx, 84, 36, 116, 36);
      ctx.lineWidth = A.lw(4); seg(ctx, 100, 36, 100, 26);
      circ(ctx, 100, 20, 5); inked(A, 1.8);
      // shield
      ctx.beginPath(); ctx.moveTo(68, 62); ctx.lineTo(132, 62); ctx.lineTo(132, 108);
      ctx.bezierCurveTo(132, 136, 116, 150, 100, 158); ctx.bezierCurveTo(84, 150, 68, 136, 68, 108); ctx.closePath();
      inked(A, 2.4);
      ctx.beginPath(); ctx.moveTo(77, 71); ctx.lineTo(123, 71); ctx.lineTo(123, 107);
      ctx.bezierCurveTo(123, 129, 112, 141, 100, 148); ctx.bezierCurveTo(88, 141, 77, 129, 77, 107); ctx.closePath();
      ctx.lineWidth = A.lw(1.3); ctx.stroke();
      ctx.lineWidth = A.lw(4.5); ctx.lineCap = "butt";
      seg(ctx, 100, 79, 100, 136); seg(ctx, 85, 95, 115, 95);
      ctx.lineCap = "round";
      ctx.restore();
    } });
  P.fix("halos", { name: "Halo & clouds", note: "A glowing halo with evenly spaced rays resting just above a cloud bank.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const cx = 100, cy = 92;
      ctx.beginPath(); ctx.ellipse(cx, cy, 36, 11, 0, 0, TAU); ctx.lineWidth = A.lw(3.2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, 25, 6.5, 0, 0, TAU); ctx.lineWidth = A.lw(1.4); ctx.stroke();
      ctx.lineWidth = A.lw(1.8);
      for (let k = 0; k < 13; k++) {
        const a = deg(-174 + k * 14), r1 = 48, r2 = k % 2 ? 58 : 70;
        seg(ctx, cx + Math.cos(a) * r1 * 1.1, cy + Math.sin(a) * r1 * 0.8, cx + Math.cos(a) * r2 * 1.1, cy + Math.sin(a) * r2 * 0.8);
      }
      cloud(A, [[56, 154, 12], [80, 144, 20], [110, 136, 26], [138, 146, 18], [156, 154, 12]], 166, 44, 168, 2);
      ctx.restore();
    } });
  P.fix("seraph", { name: "Six-wing seraph", note: "A seraph emblem: six identical two-tier fan wings radiating around a ringed centre.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const sp = { r0: 32, centres: [-12, 0, 12], pitch: 12, R: [58, 70, 82], fr: [1, 0.56] };
      for (const side of [1, -1]) for (const rot of [-54, 0, 54]) {
        ctx.save(); ctx.translate(100, 100); ctx.rotate(deg(rot) * side); ctx.translate(-100, -100);
        fanWing(A, 100, 100, side, sp, 1.7);
        ctx.restore();
      }
      circ(ctx, 100, 100, 27); inked(A, 2.4);
      circ(ctx, 100, 100, 19); ctx.lineWidth = A.lw(1.4); ctx.stroke();
      circ(ctx, 100, 100, 6); ctx.fill();
      ctx.restore();
    } });
  P.fix("guardian", { name: "Praying angel", note: "A robed angel with clasped hands, a halo and spread fan wings, drawn front on.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const sp = { r0: 20, centres: [-80, -67, -54, -41, -28, -15], pitch: 13, R: [34, 44, 54, 62, 68, 72], fr: [1, 0.6, 0.32] };
      fanWing(A, 112, 100, 1, sp, 1.6); fanWing(A, 88, 100, -1, sp, 1.6);
      ctx.beginPath();
      ctx.moveTo(91, 68);
      ctx.bezierCurveTo(84, 74, 82, 92, 76, 118);
      ctx.bezierCurveTo(72, 138, 66, 154, 60, 168);
      ctx.bezierCurveTo(76, 172, 90, 166, 100, 170);
      ctx.bezierCurveTo(110, 166, 124, 172, 140, 168);
      ctx.bezierCurveTo(134, 154, 128, 138, 124, 118);
      ctx.bezierCurveTo(118, 92, 116, 74, 109, 68);
      ctx.closePath(); inked(A, 2);
      ctx.lineWidth = A.lw(1.4);
      for (const [x0, y0, x1, y1, cx, cy] of [[100, 124, 100, 168, 98, 148], [90, 118, 80, 164, 84, 142], [110, 118, 120, 164, 116, 142]]) {
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
      }
      for (const d of [1, -1]) {
        const X = (x) => 100 + d * (x - 100);
        ctx.beginPath();
        ctx.moveTo(X(88), 72);
        ctx.bezierCurveTo(X(78), 78, X(72), 98, X(80), 108);
        ctx.bezierCurveTo(X(86), 114, X(95), 114, X(98), 110);
        ctx.lineTo(X(98), 102);
        ctx.bezierCurveTo(X(92), 100, X(87), 96, X(88), 90);
        ctx.bezierCurveTo(X(88), 84, X(92), 78, X(94), 72);
        ctx.closePath(); inked(A, 1.8);
      }
      // praying hands: a pointed vesica with a centre seam
      ctx.beginPath(); ctx.moveTo(100, 112); ctx.bezierCurveTo(92, 104, 93, 92, 100, 82); ctx.bezierCurveTo(107, 92, 108, 104, 100, 112); ctx.closePath(); inked(A, 1.8);
      ctx.lineWidth = A.lw(1.2); seg(ctx, 100, 86, 100, 108);
      circ(ctx, 100, 52, 14); inked(A, 2);
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.arc(94, 54, 3, 0.15 * PI, 0.85 * PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(106, 54, 3, 0.15 * PI, 0.85 * PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(100, 58, 3, 0.2 * PI, 0.8 * PI); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(100, 28, 17, 5.5, 0, 0, TAU); ctx.lineWidth = A.lw(2.2); ctx.stroke();
      ctx.restore();
    } });
  P.fix("descend", { name: "Olive branch", note: "An olive branch, the sign of peace: a curving stem with alternating leaves, three olives and a halo of light above.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const p = [[30, 156], [64, 170], [96, 76], [140, 66]];
      const bz = (t) => { const m = 1 - t; return [m * m * m * p[0][0] + 3 * m * m * t * p[1][0] + 3 * m * t * t * p[2][0] + t * t * t * p[3][0], m * m * m * p[0][1] + 3 * m * m * t * p[1][1] + 3 * m * t * t * p[2][1] + t * t * t * p[3][1]]; };
      const tg = (t) => { const m = 1 - t; const dx = 3 * m * m * (p[1][0] - p[0][0]) + 6 * m * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0]); const dy = 3 * m * m * (p[1][1] - p[0][1]) + 6 * m * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1]); return Math.atan2(dy, dx); };
      const leaf = (x, y, ang, L, W) => {
        const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
        const tip = [x + dx * L, y + dy * L];
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + dx * L * 0.5 + nx * W, y + dy * L * 0.5 + ny * W, tip[0], tip[1]);
        ctx.quadraticCurveTo(x + dx * L * 0.5 - nx * W, y + dy * L * 0.5 - ny * W, x, y);
        ctx.closePath(); inked(A, 1.8);
        ctx.lineWidth = A.lw(1.2); ctx.beginPath(); ctx.moveTo(x + dx * 4, y + dy * 4); ctx.lineTo(x + dx * L * 0.8, y + dy * L * 0.8); ctx.stroke();
      };
      // stem
      ctx.beginPath(); for (let i = 0; i <= 40; i++) { const q = bz(i / 40); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.lineWidth = A.lw(2.6); ctx.stroke();
      const ts = [0.18, 0.34, 0.5, 0.66, 0.82];
      ts.forEach((t, i) => {
        const q = bz(t), a = tg(t), side = i % 2 ? 1 : -1;
        leaf(q[0], q[1], a + side * deg(50), 46 - i * 3, 17 - i);
      });
      const e = bz(1); leaf(e[0], e[1], tg(1), 34, 14);
      // olives hanging from short stalks
      for (const [t, side] of [[0.26, 1], [0.58, 1], [0.74, -1]]) {
        const q = bz(t), a = tg(t) + side * deg(95);
        const sx = q[0] + Math.cos(a) * 9, sy = q[1] + Math.sin(a) * 9;
        ctx.lineWidth = A.lw(1.5); seg(ctx, q[0], q[1], sx, sy);
        ctx.beginPath(); ctx.ellipse(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5, 4.2, 5.8, a + PI / 2, 0, TAU); inked(A, 1.8);
      }
      ctx.beginPath(); ctx.ellipse(100, 30, 24, 7, 0, 0, TAU); ctx.lineWidth = A.lw(2.4); ctx.stroke();
      ctx.restore();
    } });

  /* ================= round 2: Tech + Cities ================= */
  P.fix("radar", { name: "Radar sweep", note: "Range rings, crosshairs, a hatched sweep wedge, four blips and an evenly ticked bezel.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const C = 100, R = 82;
      ctx.lineWidth = A.lw(2.4); circ(ctx, C, C, R + 4); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      for (let k = 0; k < 36; k++) { const a = deg(k * 10); seg(ctx, C + Math.cos(a) * (R - 4), C + Math.sin(a) * (R - 4), C + Math.cos(a) * R, C + Math.sin(a) * R); }
      for (const r of [R * 0.25 + 4, R * 0.5 + 2, R * 0.75]) { circ(ctx, C, C, r); ctx.lineWidth = A.lw(1.2); ctx.stroke(); }
      ctx.lineWidth = A.lw(1.2);
      seg(ctx, C - R + 6, C, C + R - 6, C); seg(ctx, C, C - R + 6, C, C + R - 6);
      // sweep wedge, an annular sector that starts away from the centre
      const a1 = deg(-80), a2 = deg(-30), r0 = 16, r1 = R - 8;
      ctx.beginPath(); ctx.arc(C, C, r1, a1, a2); ctx.arc(C, C, r0, a2, a1, true); ctx.closePath(); inked(A, 2);
      ctx.lineWidth = A.lw(1.3);
      for (let k = 1; k <= 3; k++) { const a = a1 + (a2 - a1) * k / 4; seg(ctx, C + Math.cos(a) * r0, C + Math.sin(a) * r0, C + Math.cos(a) * r1, C + Math.sin(a) * r1); }
      circ(ctx, C, C, 6); ctx.fill();
      for (const [a, r] of [[deg(30), 36], [deg(150), 52], [deg(205), 30], [deg(80), 60]]) {
        const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r;
        circ(ctx, x, y, 3); ctx.fill();
        circ(ctx, x, y, 7); ctx.lineWidth = A.lw(1.3); ctx.stroke();
      }
      ctx.restore();
    } });

  P.fix("skyline", { name: "Night skyline", note: "A row of towers sharing party walls, with lit windows, spires and a crescent moon over the city.",
    draw(A) {
      const { ctx, rng } = A;
      ctx.save();
      const gy = 168;
      const bs = [[22, 62], [18, 86], [26, 70], [20, 112, 1], [28, 58], [20, 92], [24, 76, 2], [20, 104, 1]];
      const total = bs.reduce((a, b) => a + b[0], 0);
      let x = 100 - total / 2;
      // outline as one skyline path so shared walls are single lines
      ctx.beginPath(); ctx.moveTo(x, gy);
      let xx = x;
      for (const [w, h] of bs) { ctx.lineTo(xx, gy - h); ctx.lineTo(xx + w, gy - h); xx += w; }
      ctx.lineTo(xx, gy); ctx.closePath(); ctx.lineWidth = A.lw(2); ctx.stroke();
      xx = x;
      for (const [w, h] of bs.slice(0, -1)) { xx += w; const hn = bs[bs.indexOf(bs.find((b, i) => i && bs.slice(0, i).reduce((a, c) => a + c[0], 0) === xx - x))][1]; seg(ctx, xx, gy - Math.min(h, hn), xx, gy); }
      for (const [w, h, sp] of bs) {
        if (sp === 1) { ctx.lineWidth = A.lw(1.6); seg(ctx, x + w / 2, gy - h, x + w / 2, gy - h - 14); circ(ctx, x + w / 2, gy - h - 16, 1.8); ctx.fill(); }
        if (sp === 2) { ctx.beginPath(); ctx.moveTo(x + 4, gy - h); ctx.lineTo(x + w / 2, gy - h - 12); ctx.lineTo(x + w - 4, gy - h); ctx.lineWidth = A.lw(1.6); ctx.stroke(); }
        const cols = Math.floor((w - 6) / 9), rows = Math.floor((h - 14) / 13);
        const wx = x + (w - (cols * 9 - 4.5)) / 2;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          if (rng() < 0.22) continue;
          ctx.fillRect(wx + c * 9, gy - h + 8 + r * 13, 4.5, 6);
        }
        x += w;
      }
      crescent(A, 36, 46, 15, 2);
      sparkle(A, 70, 34, 5, 1.4); sparkle(A, 52, 78, 3.6, 1.3); sparkle(A, 150, 36, 4.5, 1.4);
      ctx.restore();
    } });

  P.fix("bridge", { name: "Suspension bridge", note: "Two portal towers, draped main cables with evenly spaced hangers, a deck and rippling water.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const T = [56, 144], top = 44, deck = 122;
      const quad = (p0, p1, p2) => (t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
      const mainC = quad([T[0], top], [100, 2 * 96 - top], [T[1], top]);
      const leftC = quad([T[0], top], [34, 82], [16, deck - 4]);
      const rightC = quad([T[1], top], [166, 82], [184, deck - 4]);
      ctx.lineWidth = A.lw(2);
      for (const c of [mainC, leftC, rightC]) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const p = c(i / 40); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); }
      ctx.lineWidth = A.lw(1.3);
      const hang = (c, xs) => {
        const pts = []; for (let i = 0; i <= 400; i++) pts.push(c(i / 400));
        for (const x of xs) { let best = pts[0]; for (const p of pts) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; seg(ctx, x, best[1], x, deck); }
      };
      hang(mainC, [73, 82, 91, 100, 109, 118, 127]); hang(leftC, [26, 36]); hang(rightC, [164, 174]);
      for (const tx of T) {
        ctx.beginPath(); ctx.rect(tx - 7, top, 14, 160 - top); inked(A, 2.2);
        ctx.lineWidth = A.lw(1.8);
        for (const y of [62, 86, 110]) seg(ctx, tx - 7, y, tx + 7, y);
      }
      ctx.lineWidth = A.lw(2.6); seg(ctx, 14, deck, 186, deck);
      ctx.lineWidth = A.lw(1.4); seg(ctx, 14, deck + 7, 186, deck + 7);
      ctx.lineWidth = A.lw(1.6);
      for (const [y, ph] of [[150, 0], [162, 1.6], [174, 3.2]]) {
        let started = false;
        ctx.beginPath();
        for (let x = 16; x <= 184; x += 2) {
          if (T.some((tx) => Math.abs(x - tx) < 13)) { started = false; continue; }
          const yy = y + Math.sin(x * 0.28 + ph) * 1.8;
          if (!started) { ctx.moveTo(x, yy); started = true; } else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      ctx.restore();
    } });

  P.fix("streetmap", { name: "City street map", note: "Twelve whole city blocks with courtyards, a park with pond, and a wide river band crossed by three bridges.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const bw = 37, gx = 8, bh = 32, gy = 10, rv = 24;
      const xs = [14, 14 + bw + gx, 14 + 2 * (bw + gx), 14 + 3 * (bw + gx)];
      const ys = [14, 14 + bh + gy, 14 + 2 * bh + gy + rv, 14 + 3 * bh + 2 * gy + rv];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const x = xs[c], y = ys[r];
        rrect(ctx, x, y, bw, bh, 4); ctx.lineWidth = A.lw(1.8); ctx.stroke();
        if (c === 1 && r === 0) {
          ctx.beginPath(); ctx.ellipse(x + 14, y + bh / 2, 9, 6, 0, 0, TAU); ctx.lineWidth = A.lw(1.4); ctx.stroke();
          for (const [tx, ty] of [[bw - 8, 8.5], [bw - 8, bh - 8.5]]) { circ(ctx, x + tx, y + ty, 4); ctx.stroke(); }
        } else { rrect(ctx, x + 6, y + 6, bw - 12, bh - 12, 2); ctx.lineWidth = A.lw(1.2); ctx.stroke(); }
      }
      // river band
      const top = ys[1] + bh, bot = ys[2], yc = (top + bot) / 2;
      const bridges = [0, 1, 2].map((k) => xs[k] + bw + gx / 2);
      for (const off of [-4, 4]) {
        ctx.beginPath(); let st = false;
        for (let x = 14; x <= 186.01; x += 1) {
          if (bridges.some((bx) => Math.abs(x - bx) < 7)) { st = false; continue; }
          const y = yc + off + Math.sin((x - 14) * 0.045) * 3;
          if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
        }
        ctx.lineWidth = A.lw(2.4); ctx.stroke();
      }
      ctx.lineWidth = A.lw(1.8);
      for (const bx of bridges) for (const d of [-4, 4]) seg(ctx, bx + d, top - 4, bx + d, bot + 4);
      ctx.restore();
    } });

  P.fix("rooftops", { name: "Rooftops", note: "Five townhouses on shared party walls with gables, chimneys, a water tower and a pennant, under a crescent moon.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const gy = 168;
      const hs = [[34, 66, "g"], [30, 92, "t"], [36, 60, "g"], [30, 80, "g"], [34, 68, "f"]];
      const total = hs.reduce((a, h) => a + h[0], 0);
      let x = 100 - total / 2;
      const walls = [];
      // outline each house, sharing wall lines
      let xx = x;
      hs.forEach(([w, h, kind]) => {
        ctx.beginPath(); ctx.moveTo(xx, gy - h);
        if (kind === "g") { ctx.lineTo(xx + w / 2, gy - h - 20); ctx.lineTo(xx + w, gy - h); } else ctx.lineTo(xx + w, gy - h);
        ctx.lineWidth = A.lw(2); ctx.stroke();
        xx += w;
      });
      xx = x;
      ctx.lineWidth = A.lw(2);
      seg(ctx, x, gy, x, gy - hs[0][1]);
      hs.forEach(([w, h], i) => { xx += w; const hn = i + 1 < hs.length ? hs[i + 1][1] : h; seg(ctx, xx, gy, xx, gy - (i + 1 < hs.length ? Math.max(h, hn) : h)); });
      seg(ctx, x, gy, x + total, gy);
      let pole = null;
      hs.forEach(([w, h, kind], idx) => {
        if (kind === "g" && idx !== 2) { ctx.beginPath(); ctx.rect(x + w - 12, gy - h - 12, 5, 12); inked(A, 1.6); }
        if (kind === "t") {
          ctx.lineWidth = A.lw(1.6); seg(ctx, x + 8, gy - h, x + 8, gy - h - 8); seg(ctx, x + w - 8, gy - h, x + w - 8, gy - h - 8);
          rrect(ctx, x + 5, gy - h - 24, w - 10, 16, 3); inked(A, 1.8);
          ctx.beginPath(); ctx.moveTo(x + 5, gy - h - 24); ctx.lineTo(x + w / 2, gy - h - 32); ctx.lineTo(x + w - 5, gy - h - 24); ctx.lineWidth = A.lw(1.6); ctx.stroke();
        }
        if (kind === "f") { ctx.lineWidth = A.lw(2); seg(ctx, x + w - 7, gy - h, x + w - 7, gy - h - 22); pole = [x + w - 7, gy - h - 22]; }
        const wxs = [x + w * 0.27, x + w * 0.73];
        const rows = Math.floor((h - 30) / 22);
        for (let r = 0; r < rows; r++) for (const wx of wxs) { rrect(ctx, wx - 3.5, gy - h + 10 + r * 22, 7, 11, 2); ctx.lineWidth = A.lw(1.3); ctx.stroke(); }
        rrect(ctx, x + w / 2 - 4, gy - 21, 8, 17, 3); ctx.lineWidth = A.lw(1.4); ctx.stroke();
        x += w;
      });
      ctx.beginPath(); ctx.moveTo(pole[0], pole[1]); ctx.lineTo(pole[0] - 14, pole[1] + 4.5); ctx.lineTo(pole[0], pole[1] + 9); ctx.closePath(); inked(A, 1.4);
      crescent(A, 38, 40, 13, 2);
      sparkle(A, 74, 28, 4.5, 1.4); sparkle(A, 152, 30, 4.5, 1.4);
      ctx.restore();
    } });

  P.fix("traffic", { name: "Highway at night", note: "A road converging on a skyline horizon with evenly dashed lane lines, under a crescent moon.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const V = [100, 90], bl = 16, br = 184, by = 184;
      const at = (bx, t) => [V[0] + (bx - V[0]) * t, V[1] + (by - V[1]) * t];
      const sk = [[16, 14], [14, 22], [18, 12], [12, 30], [16, 18], [14, 26], [18, 16], [12, 20], [16, 28], [14, 12]];
      const tw = sk.reduce((a, b) => a + b[0], 0);
      let sx = 100 - tw / 2;
      ctx.beginPath(); ctx.moveTo(sx, V[1]);
      for (const [w, h] of sk) { ctx.lineTo(sx, V[1] - h); ctx.lineTo(sx + w, V[1] - h); sx += w; }
      ctx.lineTo(sx, V[1]); ctx.closePath(); ctx.lineWidth = A.lw(2.2); ctx.stroke();
      sx = 100 - tw / 2;
      for (const [w, h] of sk.slice(0, -1)) { sx += w; const i = sk.findIndex((b, k) => 100 - tw / 2 + sk.slice(0, k).reduce((a, c) => a + c[0], 0) === sx); seg(ctx, sx, V[1] - Math.min(h, sk[i][1]), sx, V[1]); }
      ctx.lineWidth = A.lw(2.2);
      for (const bx of [bl, br]) { const p = at(bx, 0.02); seg(ctx, p[0], p[1], bx, by); }
      for (const bx of [58, 100, 142]) {
        for (let t = 0.14; t < 0.97; t += 0.15) { const p = at(bx, t), q = at(bx, Math.min(1, t + 0.085)); seg(ctx, p[0], p[1], q[0], q[1]); }
      }
      crescent(A, 150, 34, 13, 2);
      sparkle(A, 52, 36, 4.5, 1.4); sparkle(A, 100, 24, 3.6, 1.3);
      ctx.restore();
    } });

  P.fix("lookup", { name: "Eiffel tower", note: "A symmetrical lattice tower with a base arch, three platforms and simple X-bracing on a ground line.",
    draw(A) {
      const { ctx } = A;
      ctx.save();
      const prof = [[176, 52], [150, 38], [128, 28], [100, 19], [72, 13], [46, 9], [22, 5]];
      const wAt = (y) => { for (let i = 0; i < prof.length - 1; i++) { const [y0, w0] = prof[i], [y1, w1] = prof[i + 1]; if (y <= y0 && y >= y1) return w0 + (w1 - w0) * (y0 - y) / (y0 - y1); } return 5; };
      const left = prof.map(([y, w]) => [100 - w, y]), right = prof.map(([y, w]) => [100 + w, y]);
      for (const pts of [left, right]) { ctx.beginPath(); smooth(ctx, pts, false, 0.9); ctx.lineWidth = A.lw(2.4); ctx.stroke(); }
      for (const [y, ex] of [[128, 8], [100, 7], [72, 6]]) { const w = wAt(y) + ex; ctx.beginPath(); ctx.rect(100 - w, y - 2.5, 2 * w, 5); inked(A, 2); }
      ctx.lineWidth = A.lw(1.5);
      for (const [y0, y1] of [[130.5, 102.5], [102.5, 74.5]]) {
        const a = wAt(y0) - 1, b = wAt(y1) - 1;
        seg(ctx, 100 - a, y0, 100 + b, y1); seg(ctx, 100 + a, y0, 100 - b, y1);
      }
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.moveTo(72, 176); ctx.bezierCurveTo(72, 140, 128, 140, 128, 176); ctx.stroke();
      ctx.lineWidth = A.lw(1.5); seg(ctx, 100, 22, 100, 10);
      ctx.lineWidth = A.lw(2.4); seg(ctx, 36, 176, 164, 176);
      sparkle(A, 40, 50, 6, 1.4); sparkle(A, 162, 70, 5, 1.4); sparkle(A, 150, 34, 3.6, 1.3);
      ctx.restore();
    } });

})(typeof window !== "undefined" ? window : globalThis);

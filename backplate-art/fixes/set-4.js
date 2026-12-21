/* Redrawn designs, set 4 (PBArt.fix calls). */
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
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t / 3, p1[1] + (p2[1] - p0[1]) * t / 3,
        p2[0] - (p3[0] - p1[0]) * t / 3, p2[1] - (p3[1] - p1[1]) * t / 3, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  function dot(ctx, x, y, r) { circ(ctx, x, y, r); ctx.fill(); }
  function sparkle(ctx, A, x, y, s, w) {
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.closePath(); ctx.fill();
  }
  /* clip a convex polygon (array of [x,y]) by half plane a*x+b*y<=c */
  function clipPoly(poly, a, b, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
      if (dp <= 0) out.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
        const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }
  function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return s / 2; }
  function polyCentroid(p) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], f = p[i][0] * q[1] - q[0] * p[i][1]; a += f; cx += (p[i][0] + q[0]) * f; cy += (p[i][1] + q[1]) * f; }
    a /= 2; return [cx / (6 * a), cy / (6 * a)];
  }
  /* closed polygon with rounded corners (path only) */
  function roundPoly(ctx, p, r) {
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const k1 = Math.min(r, l1 / 2) / l1, k2 = Math.min(r, l2 / 2) / l2;
      const s = [b[0] + (a[0] - b[0]) * k1, b[1] + (a[1] - b[1]) * k1], e = [b[0] + (c[0] - b[0]) * k2, b[1] + (c[1] - b[1]) * k2];
      if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
      ctx.quadraticCurveTo(b[0], b[1], e[0], e[1]);
    }
    ctx.closePath();
  }

  /* ================= ORIGINAL ================= */
  P.fix("topo", { name: "Topographic", note: "Smooth hills drawn as evenly spaced contour lines.",
    draw(A) {
      const { ctx, rng } = A;
      const hills = [];
      const n = 4 + ((rng() * 2) | 0);
      for (let i = 0; i < n; i++) hills.push({ x: 40 + rng() * 120, y: 40 + rng() * 120, s: 34 + rng() * 26, h: 0.6 + rng() * 0.6 });
      const f = (x, y) => { let v = 0; for (const h of hills) v += h.h * Math.exp(-((x - h.x) ** 2 + (y - h.y) ** 2) / (2 * h.s * h.s)); return v; };
      const G = P.sampleField(f, 0.5);
      let mx = 0, lo = 1e9, hi = -1e9;
      for (let j = 1; j < G.n - 1; j++) for (let i = 1; i < G.n - 1; i++) {
        const gx = (G.F[j * G.n + i + 1] - G.F[j * G.n + i - 1]) / (2 * G.s), gy = (G.F[(j + 1) * G.n + i] - G.F[(j - 1) * G.n + i]) / (2 * G.s);
        mx = Math.max(mx, Math.hypot(gx, gy));
        lo = Math.min(lo, G.F[j * G.n + i]); hi = Math.max(hi, G.F[j * G.n + i]);
      }
      const d = Math.max(mx * 4.6, (hi - lo) / 14);
      ctx.save();
      ctx.beginPath(); ctx.rect(14, 14, 172, 172); ctx.clip();
      let k = 0;
      for (let lv = lo + d * 0.6; lv < hi - d * 0.15; lv += d, k++) {
        ctx.lineWidth = A.lw(k % 4 === 3 ? 1.6 : 1.1);
        P.contourPath(ctx, G, lv);
      }
      ctx.restore();
    } });

  P.fix("hex", { name: "Hex shrink", note: "Honeycomb cells that shrink toward a focal point, the smallest becoming solid.",
    draw(A) {
      const { ctx, rng } = A, R = 9.8, w = Math.sqrt(3) * R;
      const fx = 60 + rng() * 80, fy = 60 + rng() * 80;
      const cols = 10, rows = 11, gw = (cols + 0.5) * w, gh = 2 * R + (rows - 1) * 1.5 * R;
      const ox = 100 - gw / 2 + w / 2, oy = 100 - gh / 2 + R;
      ctx.lineJoin = "round";
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = ox + c * w + (r & 1 ? w / 2 : 0), cy = oy + r * 1.5 * R;
        const d = Math.hypot(cx - fx, cy - fy);
        const s = Math.max(0.3, Math.min(0.84, 0.84 - 0.55 * Math.exp(-d / 55) ));
        const sc = 0.2 + 0.64 * Math.min(1, d / 120);
        const k = Math.min(0.84, sc);
        const rr = R * k;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath();
        if (k < 0.32) ctx.fill(); else { ctx.lineWidth = A.lw(1.2); ctx.stroke(); }
      }
    } });

  P.fix("voronoi", { name: "Cell nests", note: "Evenly relaxed Voronoi cells, each a single rounded outline with a dot at its heart.",
    draw(A) {
      const { ctx, rng } = A, L = 12, H = 188;
      let pts = [];
      for (let k = 0; k < 4000 && pts.length < 34; k++) {
        const p = [L + 8 + rng() * (H - L - 16), L + 8 + rng() * (H - L - 16)];
        if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 22)) pts.push(p);
      }
      const cell = (i) => {
        let poly = [[L, L], [H, L], [H, H], [L, H]];
        for (let j = 0; j < pts.length; j++) if (j !== i) {
          const a = pts[j][0] - pts[i][0], b = pts[j][1] - pts[i][1];
          poly = clipPoly(poly, a, b, (a * (pts[i][0] + pts[j][0]) + b * (pts[i][1] + pts[j][1])) / 2);
        }
        return poly;
      };
      for (let it = 0; it < 6; it++) pts = pts.map((p, i) => polyCentroid(cell(i)));
      for (let i = 0; i < pts.length; i++) {
        let poly = cell(i);
        if (polyArea(poly) < 150) continue;
        // inset by 1.9 mm so neighbours keep a 3.8 mm lane; sides on the frame get the same lane
        const n = poly.length; const lines = [];
        for (let k = 0; k < n; k++) {
          const p = poly[k], q = poly[(k + 1) % n]; const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
          lines.push([dy / l, -dx / l, (dy * p[0] - dx * p[1]) / l]);
        }
        const s = polyArea(poly) > 0 ? 1 : -1;
        let inner = poly.slice();
        for (const [a, b, c] of lines) inner = clipPoly(inner, a * s, b * s, c * s - 2.0);
        if (inner.length < 3 || polyArea(inner) < 60) continue;
        ctx.lineWidth = A.lw(1.2); ctx.beginPath(); roundPoly(ctx, inner, 4); ctx.stroke();
        const c = polyCentroid(inner); dot(ctx, c[0], c[1], 1.6);
      }
    } });

  P.fix("halftone", { name: "Halftone dots", note: "A square dot grid whose dots swell from one corner to the other.",
    draw(A) {
      const { ctx, rng } = A, n = 21, sp = 176 / (n - 1), dir = [[1, 1], [-1, 1], [1, -1], [-1, -1]][(rng() * 4) | 0];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = dir[0] > 0 ? i : n - 1 - i, v = dir[1] > 0 ? j : n - 1 - j;
        const t = (u + v) / (2 * (n - 1));
        const r = 1.0 + 2.9 * Math.pow(t, 0.9);
        dot(ctx, 12 + i * sp, 12 + j * sp, r);
      }
    } });

  P.fix("ridges", { name: "Ridge lines", note: "Stacked signal lines hiding each other behind a central peak, in a frame.",
    draw(A) {
      const { ctx, rng } = A, X0 = 16, X1 = 184, nL = 28, y0 = 38, y1 = 184;
      const pk = [];
      const np = 3 + ((rng() * 2) | 0);
      for (let i = 0; i < np; i++) pk.push({ x: 50 + rng() * 100, w: 10 + rng() * 10, h: 0.6 + rng() * 0.5, ph: rng() * 6 });
      ctx.save(); ctx.beginPath(); ctx.rect(14, 14, 172, 172); ctx.clip();
      ctx.fillStyle = A.bg;
      for (let l = 0; l < nL; l++) {
        const y = y0 + (y1 - y0) * l / (nL - 1), pts = [];
        const env = (x) => Math.pow(Math.sin(PI * (x - X0) / (X1 - X0)), 1.2);
        for (let x = X0; x <= X1; x += 1) {
          let v = 0;
          for (const p of pk) { const ww = p.w * (1 + 0.25 * Math.sin(l * 0.17 + p.ph)); v += p.h * Math.exp(-((x - p.x) ** 2) / (2 * ww * ww)); }
          pts.push([x, y - env(x) * v * 11]);
        }
        ctx.beginPath(); ctx.moveTo(X0, y);
        pts.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.lineTo(X1, y); ctx.lineTo(X1, 200); ctx.lineTo(X0, 200); ctx.closePath();
        ctx.fillStyle = A.bg; ctx.fill();
        ctx.lineWidth = A.lw(1.1); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      }
      ctx.restore();
    } });

  P.fix("circuit", { name: "Circuit traces", note: "A chip fanning 45 degree traces out to via pads, with corner test pads.",
    draw(A) {
      const { ctx } = A, c = 100, hw = 22;
      ctx.lineWidth = A.lw(1.8); ctx.beginPath(); roundPoly(ctx, [[c - hw, c - hw], [c + hw, c - hw], [c + hw, c + hw], [c - hw, c + hw]], 3); ctx.stroke();
      ctx.lineWidth = A.lw(1.1); ctx.beginPath(); roundPoly(ctx, [[c - 14, c - 14], [c + 14, c - 14], [c + 14, c + 14], [c - 14, c + 14]], 2); ctx.stroke();
      dot(ctx, c - 8, c - 8, 2.2);
      const pad = (x, y) => { ctx.lineWidth = A.lw(1.2); circ(ctx, x, y, 3.4); ctx.stroke(); dot(ctx, x, y, 1.1); };
      // four sides by rotation
      for (let side = 0; side < 4; side++) {
        ctx.save(); ctx.translate(c, c); ctx.rotate(side * PI / 2);
        for (let k = 0; k < 6; k++) {
          const px = (k - 2.5) * 5.6, tx = (k - 2.5) * 11.5, yb = -hw - 12, rise = Math.abs(tx - px), dir = Math.sign(tx - px) || 1;
          ctx.lineWidth = A.lw(1.2); ctx.beginPath();
          ctx.moveTo(px, -hw);
          ctx.lineTo(px, yb);
          ctx.lineTo(tx, yb - rise);
          ctx.lineTo(tx, -80);
          ctx.stroke();
          ctx.save(); ctx.translate(0, 0); pad(tx, -80); ctx.restore();
        }
        ctx.restore();
      }
      // corner links
      for (let q = 0; q < 4; q++) {
        ctx.save(); ctx.translate(c, c); ctx.rotate(q * PI / 2 + PI / 4);
        ctx.lineWidth = A.lw(1.8); seg(ctx, hw * 1.42 + 3, 0, 62, 0);
        ctx.lineWidth = A.lw(1.4); circ(ctx, 72, 0, 7); ctx.stroke(); dot(ctx, 72, 0, 2.6);
        ctx.restore();
      }
    } });

  P.fix("peaks", { name: "Mountain layers", note: "Two ranges of pointed, snow-capped peaks and foothills under a ringed sun, set in a frame.",
    draw(A) {
      const { ctx, rng } = A, L = 14, H = 186, left = rng() < 0.5, sx = left ? 56 : 144, sy = 52;
      ctx.save(); ctx.beginPath(); ctx.rect(L, L, H - L, H - L); ctx.clip();
      ctx.fillStyle = A.ink; circ(ctx, sx, sy, 11); ctx.fill();
      ctx.lineWidth = A.lw(1.3); circ(ctx, sx, sy, 19); ctx.stroke();
      // [base, peak height, valley depth, spacing, snow cap]
      const layers = [[112, 52, 2, 40, 1], [136, 36, 2, 34, 1], [154, 12, 2, 36, 0], [168, 8, 2, 30, 0]];
      layers.forEach(([b, amp, vd, sp, cap], li) => {
        const pts = []; let x = L - 20 + rng() * 10, up = true;
        while (x < H + 30) {
          let y = up ? b - amp * (0.75 + rng() * 0.25) : b + vd;
          if (up && li === 0 && Math.abs(x - sx) < 36) y = Math.max(y, b - 20);
          pts.push([x, y, up]); up = !up; x += sp * (0.85 + rng() * 0.3) / 2;
        }
        ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.lineTo(H + 40, 230); ctx.lineTo(L - 40, 230); ctx.closePath();
        ctx.fillStyle = A.bg; ctx.fill();
        ctx.lineWidth = A.lw(1.3); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        if (cap) pts.forEach((p, i) => {
          if (!p[2] || i === 0 || i === pts.length - 1 || b - p[1] < amp * 0.8 || p[0] < L + 12 || p[0] > H - 12) return;
          const a = pts[i - 1], c = pts[i + 1], f = 0.3;
          const l = [p[0] + (a[0] - p[0]) * f, p[1] + (a[1] - p[1]) * f], r = [p[0] + (c[0] - p[0]) * f, p[1] + (c[1] - p[1]) * f];
          ctx.lineWidth = A.lw(1.2); ctx.beginPath(); ctx.moveTo(l[0], l[1]);
          ctx.lineTo(l[0] + (r[0] - l[0]) * 0.28, l[1] + 4.5); ctx.lineTo(l[0] + (r[0] - l[0]) * 0.5, l[1] - 1);
          ctx.lineTo(l[0] + (r[0] - l[0]) * 0.74, r[1] + 4.5); ctx.lineTo(r[0], r[1]); ctx.stroke();
        });
      });
      ctx.restore();
      ctx.lineWidth = A.lw(1.8); ctx.beginPath(); roundPoly(ctx, [[L, L], [H, L], [H, H], [L, H]], 5); ctx.stroke();
    } });

  P.fix("guilloche", { name: "Guilloche rosette", note: "Banknote style engraving: two phase-shifted families of wavy rings woven around a hub.",
    draw(A) {
      const { ctx, rng } = A, n = 10 + 2 * ((rng() * 2) | 0);
      ctx.lineWidth = A.lw(1.1);
      for (let fam = 0; fam < 2; fam++) {
        for (let k = 0; k < 5; k++) {
          const a = 24 + k * 14.5, b = 6.2 + k * 0.45;
          ctx.beginPath();
          for (let i = 0; i <= 720; i++) {
            const t = i / 720 * TAU, r = a + b * Math.cos(n * t + fam * PI);
            const x = 100 + r * Math.cos(t), y = 100 + r * Math.sin(t);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.closePath(); ctx.stroke();
        }
      }
      ctx.lineWidth = A.lw(1.4); circ(ctx, 100, 100, 10); ctx.stroke();
      ctx.lineWidth = A.lw(1.1); circ(ctx, 100, 100, 17); ctx.stroke();
      dot(ctx, 100, 100, 3.4);
    } });

  P.fix("ripples", { name: "Ripple interference", note: "Three raindrops on a round pond, each sending out its own clean rings.",
    draw(A) {
      const { ctx, rng } = A;
      const ds = [[72, 74, 42], [142, 124, 32], [86, 158, 24]];
      const rot = rng() * TAU, flip = rng() < 0.5 ? 1 : -1;
      ctx.lineWidth = A.lw(1.2);
      ds.forEach(([x, y, R]) => {
        const dx = (x - 100) * flip, dy = y - 100, c = Math.cos(rot), sn = Math.sin(rot);
        const X = 100 + dx * c - dy * sn, Y = 100 + dx * sn + dy * c;
        for (let r = 5; r <= R + 0.1; r += 7) { circ(ctx, X, Y, r); ctx.stroke(); }
        dot(ctx, X, Y, 1.9);
      });
      ctx.lineWidth = A.lw(1.8); circ(ctx, 100, 100, 90); ctx.stroke();
    } });

  P.fix("stars", { name: "Constellations", note: "The Big Dipper, Orion and Cassiopeia joined by clean lines over a quiet starfield.",
    draw(A) {
      const { ctx, rng } = A;
      const placed = [];
      const star = (x, y, r, ring) => {
        dot(ctx, x, y, r); placed.push([x, y, r + (ring ? 5 : 0)]);
        if (ring) { ctx.lineWidth = A.lw(1.0); circ(ctx, x, y, r + 2.6); ctx.stroke(); }
      };
      const group = (pts, links, ox, oy, sc, rings) => {
        const P2 = pts.map((p) => [ox + p[0] * sc, oy + p[1] * sc, p[2]]);
        ctx.lineWidth = A.lw(1.0);
        links.forEach(([a, b]) => {
          const p = P2[a], q = P2[b], d = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d;
          const ga = p[2] + (rings.includes(a) ? 5.2 : 2.6), gb = q[2] + (rings.includes(b) ? 5.2 : 2.6);
          seg(ctx, p[0] + ux * ga, p[1] + uy * ga, q[0] - ux * gb, q[1] - uy * gb);
        });
        P2.forEach((p, i) => star(p[0], p[1], p[2], rings.includes(i)));
      };
      // Big Dipper
      group([[0, 16, 2.6], [16, 8, 2.6], [31, 5, 3.0], [45, 7, 2.6], [47, 27, 3.0], [73, 31, 3.0], [74, 10, 3.4]],
        [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], 16, 22, 1.1, [6]);
      // Cassiopeia
      group([[0, 6, 3.0], [14, 24, 3.4], [30, 10, 2.6], [45, 28, 3.0], [62, 12, 3.4]],
        [[0, 1], [1, 2], [2, 3], [3, 4]], 34, 150, 1.25, [1]);
      // Orion
      group([[0, 0, 3.6], [30, 4, 3.0], [15, -8, 2.2], [6, 30, 2.6], [15, 28, 2.8], [24, 26, 2.6], [4, 58, 3.0], [34, 56, 3.6]],
        [[2, 0], [2, 1], [0, 3], [1, 5], [3, 4], [4, 5], [3, 6], [5, 7]], 126, 62, 1.4, [0, 7]);
      // sparkles
      const sp = [[160, 30, 6.5], [30, 100, 5]];
      sp.forEach(([x, y, s]) => { sparkle(ctx, A, x, y, s); placed.push([x, y, s + 4]); });
      // quiet field
      let tries = 0, cnt = 0;
      while (tries++ < 3000 && cnt < 26) {
        const x = 16 + rng() * 168, y = 16 + rng() * 168, r = 1.1 + rng() * 0.7;
        if (placed.every((q) => Math.hypot(q[0] - x, q[1] - y) > q[2] + 9 + r)) { dot(ctx, x, y, r); placed.push([x, y, r]); cnt++; }
      }
    } });

  /* ================= PRINTER ================= */
  P.fix("bedmesh", { name: "Bed mesh", note: "Auto bed levelling probe grid: a 7 by 7 mesh whose probe rings swell with the bed height.",
    draw(A) {
      const { ctx, rng } = A, L = 16, H = 184;
      const tx = (rng() - 0.5) * 0.8, ty = (rng() - 0.5) * 0.8, cx = 3 * (rng() - 0.5), cy = 3 * (rng() - 0.5);
      const h = [];
      let lo = 1e9, hi = -1e9;
      for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
        const u = i - 3 - cx, v = j - 3 - cy, val = (u * u + v * v) / 18 + tx * (i - 3) / 3 + ty * (j - 3) / 3;
        h.push(val); lo = Math.min(lo, val); hi = Math.max(hi, val);
      }
      const rad = (i, j) => 3.7 + 2.6 * (h[j * 7 + i] - lo) / (hi - lo);
      const px = (i) => 34 + i * 22;
      ctx.lineWidth = A.lw(1.1);
      for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
        if (i < 6) { const g0 = rad(i, j) + 2.8, g1 = rad(i + 1, j) + 2.8; seg(ctx, px(i) + g0, px(j), px(i + 1) - g1, px(j)); }
        if (j < 6) { const g0 = rad(i, j) + 2.8, g1 = rad(i, j + 1) + 2.8; seg(ctx, px(i), px(j) + g0, px(i), px(j + 1) - g1); }
      }
      ctx.lineWidth = A.lw(1.8); ctx.beginPath(); roundPoly(ctx, [[L, L], [H, L], [H, H], [L, H]], 6); ctx.stroke();
      ctx.lineWidth = A.lw(1.3);
      for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const r = rad(i, j); circ(ctx, px(i), px(j), r); ctx.stroke(); dot(ctx, px(i), px(j), 0.35 * r); }
    } });

  P.fix("tubes", { name: "PTFE tubes", note: "Nine filament tubes sweeping from a spool-side header into three extruder feed blocks, drawn as double lines with collet fittings.",
    draw(A) {
      const { ctx } = A, ends = [58, 100, 142], ey = 150;
      // header bar
      ctx.lineWidth = A.lw(1.6); ctx.beginPath(); roundPoly(ctx, [[14, 14], [186, 14], [186, 24], [14, 24]], 3); ctx.stroke();
      const sm = (u) => u * u * (3 - 2 * u);
      for (let t = 0; t < 9; t++) {
        const sx = 22 + t * 19.5, g = (t / 3) | 0, ex = ends[g] + ((t % 3) - 1) * 11, y0 = 29, y1 = ey - 5;
        const pts = [];
        for (let i = 0; i <= 120; i++) { const u = i / 120, k = sm(u); pts.push([sx + (ex - sx) * k, y0 + (y1 - y0) * u]); }
        ctx.lineWidth = A.lw(1.2);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          pts.forEach((p, i) => { const q = pts[Math.min(i + 1, 120)], o = pts[Math.max(i - 1, 0)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy); const x = p[0] - dy / l * 2.6 * side, y = p[1] + dx / l * 2.6 * side; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
          ctx.stroke();
        }
        // collet fittings at both ends
        ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.2);
        ctx.beginPath(); roundPoly(ctx, [[sx - 4.6, 24], [sx + 4.6, 24], [sx + 4.6, 30], [sx - 4.6, 30]], 1.2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); roundPoly(ctx, [[ex - 4.6, ey - 7], [ex + 4.6, ey - 7], [ex + 4.6, ey], [ex - 4.6, ey]], 1.2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = A.ink;
      }
      ends.forEach((x) => {
        ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.6);
        ctx.beginPath(); roundPoly(ctx, [[x - 18, ey], [x + 18, ey], [x + 18, ey + 32], [x - 18, ey + 32]], 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(1.3); circ(ctx, x, ey + 17, 7); ctx.stroke(); dot(ctx, x, ey + 17, 2);
      });
    } });

  /* ================= FAITH ================= */
  /* sample a Catmull-Rom curve into a polyline */
  function crPts(pts, per) {
    const out = [], n = pts.length, g = (i) => pts[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < n - 1; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((a) => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
      }
    }
    out.push(pts[n - 1]); return out;
  }
  function yAt(poly, x) {
    for (let i = 0; i < poly.length - 1; i++) if ((poly[i][0] <= x && poly[i + 1][0] >= x)) { const t = (x - poly[i][0]) / ((poly[i + 1][0] - poly[i][0]) || 1); return poly[i][1] + (poly[i + 1][1] - poly[i][1]) * t; }
    return poly[poly.length - 1][1];
  }
  function stroke(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }

  P.fix("ichthys", { name: "Ichthys fish", note: "Rows of the early-Christian fish symbol, alternating direction, each with an eye.",
    draw(A) {
      const { ctx } = A;
      const fish = (x, y, dir, sc) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(dir * sc, sc);
        ctx.lineWidth = A.lw(1.5 / sc);
        for (const m of [1, -1]) {
          ctx.beginPath(); ctx.moveTo(-24, 8 * m); ctx.bezierCurveTo(-10, -14 * m, 12, -16 * m, 22, 0); ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(11, -3.2, 1.7 / 1, 0, TAU); ctx.fill();
        ctx.restore();
      };
      for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) fish(33 + c * 45, 28 + r * 29, r & 1 ? -1 : 1, 0.82);
    } });

  P.fix("golgotha", { name: "Golgotha", note: "Three crosses on a hill under sunrise arcs, in a round frame.",
    draw(A) {
      const { ctx } = A;
      const hill = crPts([[8, 158], [46, 142], [72, 130], [100, 124], [128, 130], [154, 142], [192, 158]], 24);
      ctx.save(); circ(ctx, 100, 100, 86); ctx.clip();
      // sun arcs
      ctx.lineWidth = A.lw(1.3);
      [52, 62, 72].forEach((r) => { ctx.beginPath(); ctx.arc(100, 124, r, PI, TAU); ctx.stroke(); });
      // crosses with a halo
      const cross = (x, base, h, aw, w) => {
        for (const pass of [0, 1]) {
          ctx.lineWidth = A.lw(w + (pass === 0 ? 5 : 0)); ctx.strokeStyle = pass === 0 ? A.bg : A.ink;
          ctx.lineCap = pass === 0 ? "butt" : "round";
          seg(ctx, x, base, x, base - h); seg(ctx, x - aw, base - h * 0.72, x + aw, base - h * 0.72);
        }
        ctx.strokeStyle = A.ink; ctx.lineCap = "round";
      };
      // hill body hides the arcs
      ctx.beginPath(); hill.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.lineTo(200, 200); ctx.lineTo(0, 200); ctx.closePath();
      ctx.fillStyle = A.bg; ctx.fill();
      cross(100, yAt(hill, 100) + 1, 72, 16, 3);
      cross(70, yAt(hill, 70) + 1, 46, 11, 2.6);
      cross(130, yAt(hill, 130) + 1, 46, 11, 2.6);
      ctx.lineWidth = A.lw(1.6); stroke(ctx, hill);
      [12, 24, 36].forEach((o, i) => { ctx.lineWidth = A.lw(1.2); stroke(ctx, hill.map((p) => [p[0], p[1] + o])); });
      ctx.restore();
      ctx.lineWidth = A.lw(1.8); circ(ctx, 100, 100, 87.5); ctx.stroke();
    } });

  P.fix("thorns", { name: "Crown of thorns", note: "Two woven strands on a true circle with evenly spaced thorns around a bold central cross.",
    draw(A) {
      const { ctx } = A, k = 8, R0 = 66, am = 3.6;
      const rr = (t, ph) => R0 + am * Math.sin(k * t + ph);
      const pt = (t, ph) => { const r = rr(t, ph); return [100 + r * Math.cos(t), 100 + r * Math.sin(t)]; };
      const strand = (ph, t0, t1) => { ctx.beginPath(); const N = Math.max(2, Math.round((t1 - t0) * 160)); for (let i = 0; i <= N; i++) { const p = pt(t0 + (t1 - t0) * i / N, ph); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); };
      ctx.lineWidth = A.lw(2.2);
      strand(0, 0, TAU); strand(PI, 0, TAU);
      for (let m = 0; m < 2 * k; m++) {
        const t = m * PI / k, ph = m % 2 ? PI : 0, w = 0.06;
        ctx.strokeStyle = A.bg; ctx.lineWidth = A.lw(6.2); strand(ph, t - w, t + w);
        ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(2.2); strand(ph, t - w * 1.8, t + w * 1.8);
      }
      for (let m = 0; m < 2 * k; m++) {
        const ph = m % 2 ? PI : 0;
        const tc = (m % 2 ? (3 * PI / 2) : (PI / 2)) / k + Math.floor(m / 2) * 2 * PI / k;
        const p = pt(tc, ph), nx = Math.cos(tc), ny = Math.sin(tc), tx = -Math.sin(tc), ty = Math.cos(tc), lean = (m % 4 < 2 ? 1 : -1) * 3.5;
        ctx.beginPath(); ctx.moveTo(p[0] - tx * 1.9, p[1] - ty * 1.9);
        ctx.quadraticCurveTo(p[0] + nx * 4 - tx * 1.2 + tx * lean * 0.4, p[1] + ny * 4 - ty * 1.2 + ty * lean * 0.4, p[0] + nx * 7 + tx * lean, p[1] + ny * 7 + ty * lean);
        ctx.quadraticCurveTo(p[0] + nx * 3.5 + tx * 2.4, p[1] + ny * 3.5 + ty * 2.4, p[0] + tx * 1.9, p[1] + ty * 1.9);
        ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = A.lw(3.4); seg(ctx, 100, 62, 100, 138); seg(ctx, 77, 82, 123, 82);
    } });

  P.fix("star", { name: "Star of Bethlehem", note: "Eight-pointed star with an inner star and a ring of guiding dots.",
    draw(A) {
      const { ctx } = A;
      const star = (sc) => {
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = -PI / 2 + i * PI / 8, r = (i % 2 === 0 ? (i % 4 === 0 ? 72 : 46) : 15) * sc;
          const x = 100 + r * Math.cos(a), y = 100 + r * Math.sin(a); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
      };
      ctx.lineWidth = A.lw(1.8); star(1); ctx.stroke();
      ctx.lineWidth = A.lw(1.2); star(0.5); ctx.stroke();
      circ(ctx, 100, 100, 5); ctx.fill();
      for (let i = 0; i < 32; i++) { const a = i * TAU / 32; dot(ctx, 100 + 88 * Math.cos(a), 100 + 88 * Math.sin(a), 1.6); }
    } });

  P.fix("wheat", { name: "Wheat sheaf", note: "A full bound sheaf of thirteen stalks with dense, outlined, overlapping grains and a tie band.",
    draw(A) {
      const { ctx } = A, n = 13, by = 186;
      const stalks = [];
      for (let i = 0; i < n; i++) {
        const a = (i - 6) * 6.2 * PI / 180, L = (i % 2 ? 94 : 134) * (1 - 0.1 * Math.abs(a));
        const B = [100 + (i - 6) * 3.2, by], T = [100 + L * Math.sin(a), by - L * Math.cos(a)];
        const C = [B[0] + (T[0] - B[0]) * 0.25, by - (by - T[1]) * 0.62];
        const pts = []; for (let k = 0; k <= 140; k++) { const u = k / 140, v = 1 - u; pts.push([v * v * B[0] + 2 * u * v * C[0] + u * u * T[0], v * v * B[1] + 2 * u * v * C[1] + u * u * T[1]]); }
        stalks.push(pts);
      }
      const order = []; for (let i = 0; i < n; i++) order.push(i);
      order.sort((a, b) => Math.abs(b - 6) - Math.abs(a - 6));
      order.forEach((i) => {
        const pts = stalks[i];
        ctx.lineWidth = A.lw(1.4); stroke(ctx, pts);
        const at = (back) => { let d = 0; for (let k = 140; k > 0; k--) { d += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (d >= back) return [pts[k - 1], pts[k]]; } return [pts[0], pts[1]]; };
        ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.0);
        for (let g = 5; g >= 0; g--) {
          const [p, q] = at(7 + g * 6.4), dir = Math.atan2(q[1] - p[1], q[0] - p[0]);
          for (const sd of [-1, 1]) {
            const ang = dir + sd * 0.5, ex = q[0] + Math.cos(ang) * 3.6 + Math.cos(dir + sd * PI / 2) * 1.5, ey = q[1] + Math.sin(ang) * 3.6 + Math.sin(dir + sd * PI / 2) * 1.5;
            ctx.beginPath(); ctx.ellipse(ex, ey, 4, 1.9, ang, 0, TAU); ctx.fill(); ctx.stroke();
          }
        }
        const e = pts[140], f = pts[137], d2 = Math.atan2(e[1] - f[1], e[0] - f[0]);
        ctx.beginPath(); ctx.ellipse(e[0] + Math.cos(d2) * 2.4, e[1] + Math.sin(d2) * 2.4, 4, 1.9, d2, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = A.ink;
      });
      // tie band
      ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(72, 142); ctx.quadraticCurveTo(100, 150, 128, 142); ctx.lineTo(130, 162); ctx.quadraticCurveTo(100, 171, 70, 162); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = A.ink;
    } });

  P.fix("flames", { name: "Tongues of fire", note: "A cluster of smooth flames, each with an inner flame.",
    draw(A) {
      const { ctx } = A;
      const flame = (cx, by, w, h, lean) => {
        const path = (sc, dy) => {
          const b = by - dy, ww = w * sc, hh = h * sc, ln = lean * sc;
          ctx.beginPath(); ctx.moveTo(cx, b);
          ctx.bezierCurveTo(cx - ww * 1.05, b, cx - ww * 1.0, b - hh * 0.42, cx - ww * 0.4 + ln * 0.3, b - hh * 0.6);
          ctx.bezierCurveTo(cx - ww * 0.1, b - hh * 0.76, cx + ln, b - hh * 0.86, cx + ln, b - hh);
          ctx.bezierCurveTo(cx + ln + ww * 0.15, b - hh * 0.8, cx + ww * 0.98, b - hh * 0.55, cx + ww * 0.98, b - hh * 0.28);
          ctx.bezierCurveTo(cx + ww * 0.98, b - hh * 0.06, cx + ww * 0.5, b, cx, b);
          ctx.closePath();
        };
        ctx.fillStyle = A.bg; path(1, 0); ctx.fill(); ctx.lineWidth = A.lw(1.6); ctx.stroke();
        path(0.52, 5); ctx.lineWidth = A.lw(1.3); ctx.stroke();
      };
      flame(40, 168, 16, 70, -4);
      flame(160, 168, 16, 64, 5);
      flame(68, 176, 24, 108, -8);
      flame(132, 176, 24, 98, 9);
      flame(100, 182, 32, 150, 6);
      ctx.fillStyle = A.ink;
    } });

  P.fix("trinity", { name: "Trinity rings", note: "Three interlocked rings woven over and under inside a single circle.",
    draw(A) {
      const { ctx } = A, c = 27, R = 47, cs = [90, 210, 330].map((d) => [100 + c * Math.cos(d * PI / 180), 100 - c * Math.sin(d * PI / 180) * 0 + (-c) * Math.sin(d * PI / 180) * 1]);
      ctx.lineWidth = A.lw(2.2);
      ctx.lineWidth = A.lw(1.6); circ(ctx, 100, 100, 88); ctx.stroke(); ctx.lineWidth = A.lw(2.2);
      cs.forEach((p) => { circ(ctx, p[0], p[1], R); ctx.stroke(); });
      // crossings: pair (i,j) intersections; i goes over j when j === (i+1)%3
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3, a = cs[i], b = cs[j], d = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.sqrt(R * R - d * d / 4);
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ux = -(b[1] - a[1]) / d, uy = (b[0] - a[0]) / d;
        for (const sd of [-1, 1]) {
          const X = mx + ux * h * sd, Y = my + uy * h * sd;
          const ang = Math.atan2(Y - a[1], X - a[0]), w = 0.11;
          ctx.strokeStyle = A.bg; ctx.lineWidth = A.lw(6.4); ctx.beginPath(); ctx.arc(a[0], a[1], R, ang - w, ang + w); ctx.stroke();
          ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(2.2); ctx.beginPath(); ctx.arc(a[0], a[1], R, ang - w * 1.8, ang + w * 1.8); ctx.stroke();
        }
      }
      // a bold cross in each outer lobe and a solid dot where all three meet
      ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(3);
      [90, 210, 330].forEach((d) => {
        const x = 100 + 52 * Math.cos(d * PI / 180), y = 100 - 52 * Math.sin(d * PI / 180);
        seg(ctx, x, y - 8, x, y + 8); seg(ctx, x - 6, y - 2, x + 6, y - 2);
      });
      dot(ctx, 100, 100, 5);
    } });

  P.fix("still", { name: "Anchor of hope", note: "A bold anchor with ring, stock and curved arms inside a round frame.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(1.8); circ(ctx, 100, 100, 87); ctx.stroke();
      ctx.save(); ctx.translate(100, 92); ctx.scale(0.92, 0.92); ctx.translate(-100, -100);
      ctx.lineWidth = A.lw(3.2);
      circ(ctx, 100, 38, 9); ctx.stroke();
      seg(ctx, 100, 47, 100, 160);
      seg(ctx, 78, 64, 122, 64);
      dot(ctx, 76, 64, 3.6); dot(ctx, 124, 64, 3.6);
      // arms
      ctx.beginPath(); ctx.arc(100, 112, 50, 0.3, PI - 0.3); ctx.stroke();
      [-1, 1].forEach((s) => {
        const a = s > 0 ? 0.3 : PI - 0.3, tx = 100 + 50 * Math.cos(a), ty = 112 + 50 * Math.sin(a);
        const dir = a + (s > 0 ? -PI / 2 : PI / 2); // tangent heading away from the bottom
        const ux = Math.cos(dir), uy = Math.sin(dir), nx = -uy, ny = ux;
        ctx.beginPath(); ctx.moveTo(tx + ux * 14, ty + uy * 14); ctx.lineTo(tx - ux * 3 + nx * 8, ty - uy * 3 + ny * 8); ctx.lineTo(tx - ux * 3 - nx * 8, ty - uy * 3 - ny * 8); ctx.closePath(); ctx.fill();
      });
      ctx.restore();
      // waves
      ctx.lineWidth = A.lw(1.4);
      [158, 166, 174].forEach((y0) => {
        const hw = Math.sqrt(78 * 78 - (y0 - 100) ** 2); ctx.beginPath();
        for (let x = 100 - hw; x <= 100 + hw; x += 1.5) { const y = y0 + 2.2 * Math.sin((x - 100) / 10.5); x === 100 - hw ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      });
    } });

  /* ================= FEATHERS ================= */
  /* a clean contour feather. base->tip, bend = sideways bow of the rachis (mm). */
  function feather(ctx, A, x0, y0, x1, y1, bend, W, n, o) {
    o = o || {};
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const cx = (x0 + x1) / 2 + nx * bend * 2, cy = (y0 + y1) / 2 + ny * bend * 2;
    const B = (t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; };
    const T = (t) => { const u = 1 - t, tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy), l = Math.hypot(tx, ty); return [tx / l, ty / l]; };
    const t0 = o.t0 === undefined ? 0.2 : o.t0, asym = o.asym === undefined ? 0.7 : o.asym;
    const wf = (s) => { const u = Math.pow(Math.max(0, Math.min(1, s)), 0.8); return W * Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 2)), 0.45); };
    const edge = (t, side) => { const s = (t - t0) / (1 - t0), p = B(t), q = T(t), w = wf(s) * (side > 0 ? 1 : asym); return [p[0] - q[1] * w * side, p[1] + q[0] * w * side]; };
    const side = (sd) => { const a = []; for (let i = 0; i <= 100; i++) a.push(edge(t0 + (1 - t0) * i / 100, sd)); return a; };
    const E1 = side(1), E2 = side(-1);
    const outline = () => { ctx.beginPath(); E1.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); E2.slice().reverse().forEach((p) => ctx.lineTo(p[0], p[1])); ctx.closePath(); };
    if (o.fill) { outline(); ctx.fillStyle = A.bg; ctx.fill(); ctx.fillStyle = A.ink; }
    ctx.lineWidth = A.lw(o.wv || 1.2); outline(); ctx.stroke();
    ctx.lineWidth = A.lw(o.wr || 1.8);
    const sh = []; for (let i = 0; i <= 60; i++) sh.push(B(i / 60)); stroke(ctx, sh);
    ctx.lineWidth = A.lw(o.wb || 1.0);
    for (let i = 1; i < n; i++) {
      const t = t0 + (1 - t0) * (i / n) * 0.86, te = Math.min(0.97, t + (o.sweep || 0.12) * (1 - 0.5 * i / n));
      for (const sd of [1, -1]) {
        const p = B(t), e = edge(te, sd), q = T(t), mx = (p[0] + e[0]) / 2, my = (p[1] + e[1]) / 2;
        const k = -sd * 0 + (o.curl === undefined ? 0.1 : o.curl) * W;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(mx - q[0] * k + (-q[1]) * sd * 0, my - q[1] * k, e[0], e[1]); ctx.stroke();
      }
    }
  }

  P.fix("feather1", { name: "Feather", note: "One large feather with a shaft, swept barbs and a bare quill.",
    draw(A) { feather(A.ctx, A, 40, 180, 156, 26, 9, 23, 20, { t0: 0.17, sweep: 0.13 }); } });

  P.fix("fan-feathers", { name: "Feather fan", note: "Five layered feathers fanned from a clasp, the centre one on top.",
    draw(A) {
      const { ctx } = A, bx = 100, by = 176;
      for (const i of [-2, 2, -1, 1, 0]) {
        const a = -PI / 2 + i * 18 * PI / 180, len = 150 - Math.abs(i) * 14;
        feather(ctx, A, bx + 14 * Math.cos(a), by + 14 * Math.sin(a), bx + len * Math.cos(a), by + len * Math.sin(a), 2.5 * i, 9.5, 11, { t0: 0.3, wr: 1.5, wv: 1.2, fill: true, sweep: 0.12 });
      }
      ctx.fillStyle = A.bg; circ(ctx, bx, by, 15.5); ctx.fill(); ctx.fillStyle = A.ink;
      ctx.lineWidth = A.lw(1.6); circ(ctx, bx, by, 13); ctx.stroke(); dot(ctx, bx, by, 3.4);
    } });

  P.fix("eyes", { name: "Peacock eyes", note: "A honeycomb of whole peacock eyes drawn as nested ovals.",
    draw(A) {
      const { ctx } = A, rows = 5, pitch = 40, ph = 35;
      const y0 = 100 - ph * (rows - 1) / 2;
      for (let r = 0; r < rows; r++) {
        const n = r % 2 ? 3 : 4;
        for (let c = 0; c < n; c++) {
          const x = r % 2 ? 100 + (c - 1) * pitch : 100 + (c - 1.5) * pitch, y = y0 + r * ph;
          ctx.save(); ctx.translate(x, y);
          ctx.lineWidth = A.lw(1.4); ctx.beginPath(); ctx.ellipse(0, 0, 14, 16.2, 0, 0, TAU); ctx.stroke();
          ctx.lineWidth = A.lw(1.2); ctx.beginPath(); ctx.ellipse(0, 0, 9.6, 11.8, 0, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(0, 0.6, 5.2, 7.2, 0, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(0, 1, 2.3, 3.4, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }
    } });

  P.fix("down", { name: "Quill and inkwell", note: "A large quill feather with a bare shaft dipping into a round-shouldered inkwell.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(-12, 0);
      feather(ctx, A, 96, 123, 142, 16, 10, 23, 13, { t0: 0.34, sweep: 0.13, wr: 1.8, wv: 1.3 });
      ctx.fillStyle = A.bg; ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); roundPoly(ctx, [[80, 122], [120, 122], [120, 142], [80, 142]], 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); roundPoly(ctx, [[50, 138], [150, 138], [150, 182], [50, 182]], 14); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(100, 122, 20, 5, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // shaft passes in front of the back rim and ends inside the well
      const sh = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = A.lw(w); seg(ctx, 96 + 46 * 0.088, 123 - 107 * 0.088, 96, 123); };
      ctx.lineCap = "butt"; sh(5, A.bg); ctx.lineCap = "round"; sh(1.8, A.ink); ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink;
      ctx.lineWidth = A.lw(1.2);
      ctx.beginPath(); ctx.moveTo(52, 155); ctx.quadraticCurveTo(100, 162, 148, 155); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(52, 168); ctx.quadraticCurveTo(100, 175, 148, 168); ctx.stroke();
      ctx.restore();
    } });

  P.fix("drift", { name: "Drifting feathers", note: "Seven whole feathers of different sizes drifting on a diagonal breeze.",
    draw(A) {
      const { ctx, rng } = A;
      const F = [
        [26, 170, -64, 74, 6, 9.5], [88, 178, -40, 70, -7, 9], [34, 104, -72, 56, 5, 7.5],
        [90, 126, -50, 72, 8, 9], [172, 178, -95, 50, 5, 7], [100, 62, -34, 46, 5, 6.5], [146, 108, -60, 62, -6, 8], [22, 52, -45, 46, 4, 6.5],
      ];
      F.forEach(([x, y, deg, L, bend, W]) => {
        const a = (deg + (rng() - 0.5) * 6) * PI / 180;
        feather(ctx, A, x, y, x + L * Math.cos(a), y + L * Math.sin(a), bend, W, 8, { t0: 0.2, fill: true, wr: 1.4, sweep: 0.14 });
      });
    } });

  P.fix("wing", { name: "Feather wreath", note: "Ten identical feathers circling a ring, all swept the same way, with a small ring at the base.",
    draw(A) {
      const { ctx } = A, R = 62, n = 10, D = 44 * PI / 180;
      for (let k = 0; k < n; k++) {
        const f0 = PI / 2 + k * TAU / n, f1 = f0 + D;
        const bx = 100 + R * Math.cos(f0), by = 100 + R * Math.sin(f0), tx = 100 + R * Math.cos(f1), ty = 100 + R * Math.sin(f1);
        const sag = R * (1 - Math.cos(D / 2));
        const mx = (bx + tx) / 2, my = (by + ty) / 2, dd = Math.hypot(tx - bx, ty - by), nx = -(ty - by) / dd, ny = (tx - bx) / dd;
        const out = Math.hypot(mx + nx * 3 - 100, my + ny * 3 - 100) > Math.hypot(mx - 100, my - 100) ? 1 : -1;
        feather(ctx, A, bx, by, tx, ty, out * sag, 9, 6, { t0: 0.16, fill: true, wr: 1.5, wv: 1.2, sweep: 0.15 });
      }
      sparkle(ctx, A, 100, 100, 14);
    } });

  /*__END__*/
})(typeof window !== "undefined" ? window : globalThis);

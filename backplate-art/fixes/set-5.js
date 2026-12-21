/* Redrawn designs, set 5 (PBArt.fix calls). */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2, PI = Math.PI;

  /* ---------- helpers ---------- */
  function seg(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  /* smooth Catmull-Rom path (path only) */
  function smooth(ctx, pts, closed) {
    const n = pts.length;
    const g = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    ctx.moveTo(pts[0][0], pts[0][1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  /* cloud outline from round lobes sitting on a flat base. lobes: [[x, r], ...] left to right */
  function cloudPath(ctx, B, lobes) {
    const cs = lobes.map((l) => ({ x: l[0], y: B - l[1], r: l[1] }));
    const n = cs.length;
    // upper intersection of circles i and i+1
    const inter = [];
    for (let i = 0; i < n - 1; i++) {
      const a = cs[i], b = cs[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      const t = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, a.r * a.r - t * t));
      const mx = a.x + dx * t / d, my = a.y + dy * t / d;
      // two candidates, take the upper one (smaller y)
      const p1 = [mx + h * dy / d, my - h * dx / d], p2 = [mx - h * dy / d, my + h * dx / d];
      inter.push(p1[1] < p2[1] ? p1 : p2);
    }
    const ang = (c, p) => { let a = Math.atan2(p[1] - c.y, p[0] - c.x); while (a < PI / 2) a += TAU; return a; };
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const c = cs[i];
      const a0 = i === 0 ? PI / 2 : ang(c, inter[i - 1]);
      let a1 = i === n - 1 ? PI / 2 + TAU : ang(c, inter[i]);
      if (a1 < a0) a1 += TAU;
      if (i === 0) ctx.moveTo(c.x, B);
      ctx.arc(c.x, c.y, c.r, a0, a1);
    }
    ctx.closePath();
  }
  function cloud(ctx, A, B, lobes, lw) {
    ctx.lineWidth = A.lw(lw || 1.8);
    cloudPath(ctx, B, lobes); ctx.stroke();
  }

  /* ================= WEATHER ================= */
  P.fix("clouds", { name: "Cumulus", note: "Five puffy round-lobed clouds with flat bases and matching centred under-strokes.",
    draw(A) {
      const { ctx } = A;
      const under = (cx, w, base) => {
        ctx.lineWidth = A.lw(1.6);
        seg(ctx, cx - w * 0.28, base + 10, cx + w * 0.28, base + 10);
        seg(ctx, cx - w * 0.14, base + 18, cx + w * 0.14, base + 18);
      };
      cloud(ctx, A, 128, [[48, 15], [70, 24], [98, 30], [126, 22], [144, 14]]); under(95.5, 125, 128);
      cloud(ctx, A, 56, [[118, 10], [132, 16], [150, 20], [166, 12]]); under(143, 70, 56);
      cloud(ctx, A, 54, [[26, 8], [38, 12], [52, 8]]); under(39, 42, 54);
      cloud(ctx, A, 160, [[28, 8], [40, 13], [54, 8]]); under(41, 42, 160);
      cloud(ctx, A, 160, [[142, 8], [155, 13], [170, 8]]); under(156, 42, 160);
    } });

  P.fix("rain", { name: "Rain", note: "A cloud over evenly spaced slanting raindrops and ripples.",
    draw(A) {
      const { ctx } = A;
      cloud(ctx, A, 84, [[46, 16], [70, 26], [102, 32], [134, 24], [156, 15]], 2);
      ctx.lineWidth = A.lw(1.8);
      const rows = [[102, 0], [122, 1], [142, 0]];
      for (const [y, off] of rows) {
        for (let k = 0; k < 7; k++) {
          const x = 52 + k * 16 + off * 8 + 4;
          if (x > 150) continue;
          seg(ctx, x + 3.5, y, x - 3.5, y + 12);
        }
      }
      ctx.lineWidth = A.lw(1.5);
      for (const [cx, rx, ry] of [[55, 15, 4.5], [100, 18, 5.5], [145, 15, 4.5]]) {
        ctx.beginPath(); ctx.ellipse(cx, 174, rx, ry, 0, 0, TAU); ctx.stroke();
      }
    } });

  function flake(ctx, A, cx, cy, R, rot, detail) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    ctx.lineWidth = A.lw(1.6);
    for (let k = 0; k < 6; k++) {
      ctx.save(); ctx.rotate(k * PI / 3);
      seg(ctx, 0, 0, 0, -R);
      const br = detail ? [[0.45, 0.24], [0.72, 0.2]] : [[0.6, 0.28]];
      for (const [d, l] of br) {
        const y = -R * d, L = R * l * 1.2;
        seg(ctx, 0, y, L * 0.7, y - L * 0.7); seg(ctx, 0, y, -L * 0.7, y - L * 0.7);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  P.fix("snow", { name: "Snowflakes", note: "Three sizes of six-armed snowflakes with clean branches.",
    draw(A) {
      const { ctx } = A;
      flake(ctx, A, 100, 100, 46, 0, true);
      flake(ctx, A, 44, 46, 26, 0, false);
      flake(ctx, A, 158, 154, 28, 0, false);
      flake(ctx, A, 156, 44, 22, 0, false);
      flake(ctx, A, 44, 156, 22, 0, false);
    } });

  P.fix("lightning", { name: "Umbrella", note: "A scalloped umbrella in the rain.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, by = 108, rx = 66, ry = 58, n = 6;
      const xs = []; for (let k = 0; k <= n; k++) xs.push(cx - rx + k * (2 * rx / n));
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.moveTo(xs[0], by);
      ctx.ellipse(cx, by, rx, ry, 0, PI, TAU); // dome
      for (let k = n; k > 0; k--) {
        const a = xs[k], b = xs[k - 1];
        ctx.quadraticCurveTo((a + b) / 2, by + 20, b, by);
      }
      ctx.closePath(); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      for (let k = 1; k < n; k++) {
        const dx = xs[k] - cx;
        ctx.beginPath();
        for (let u = 0; u <= 1.0001; u += 0.05) {
          const t = u * PI / 2;
          const x = cx + dx * Math.sin(t), y = by - ry * Math.cos(t) * (1 - 0.0);
          if (u === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // tip, shaft and hooked handle
      ctx.lineWidth = A.lw(2);
      seg(ctx, cx, by - ry - 9, cx, by - ry);
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath(); ctx.moveTo(cx, by + 2); ctx.lineTo(cx, 168);
      ctx.arc(cx - 11, 168, 11, 0, PI * 0.95); ctx.stroke();
      // drops
      ctx.lineWidth = A.lw(1.8);
      for (const [x, y] of [[30, 44], [60, 28], [140, 28], [170, 44], [20, 80], [180, 80], [20, 128], [180, 128], [36, 160], [164, 160], [150, 178], [52, 182]]) {
        seg(ctx, x + 3, y, x - 3, y + 10);
      }
    } });

  /* leaves: unit coords, tip at (0,-1), stem at bottom */
  function mapleLeaf(ctx, A, cx, cy, S, rot) {
    const half = [[0, -1], [0.16, -0.66], [0.38, -0.78], [0.34, -0.40], [0.90, -0.46], [0.62, -0.08], [0.78, 0.28], [0.30, 0.24], [0.08, 0.58]];
    const pts = half.concat([[-0.08, 0.58]]).concat(half.slice(1, -1).reverse().map((p) => [-p[0], p[1]]));
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(S, S);
    ctx.lineWidth = A.lw(1.5) / S; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 1.25); ctx.lineTo(0, 0.58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0.42); ctx.lineTo(0, -0.8); ctx.stroke();
    for (const sx of [1, -1]) {
      for (const [oy, ex, ey] of [[-0.02, 0.56, -0.28]]) {
        ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(sx * ex, ey); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function oakLeaf(ctx, A, cx, cy, S, rot) {
    const N = 300, R = [], L = [];
    const wid = (s) => Math.pow(Math.sin(PI * s), 0.7) * 0.58 * (0.58 + 0.42 * Math.pow(Math.abs(Math.sin(5 * PI * s)), 0.7));
    for (let i = 0; i <= N; i++) { const s = i / N, y = -1 + 1.9 * s; R.push([wid(s), y]); L.push([-wid(s), y]); }
    const all = R.concat(L.reverse());
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(S, S);
    ctx.lineWidth = A.lw(1.5) / S; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(all[0][0], all[0][1]); for (let i = 1; i < all.length; i++) ctx.lineTo(all[i][0], all[i][1]);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 1.25); ctx.lineTo(0, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0.76); ctx.lineTo(0, -0.8); ctx.stroke();
    for (const sx of [1, -1]) for (const sp of [0.3, 0.5, 0.7]) {
      const y = -1 + 1.9 * sp;
      ctx.beginPath(); ctx.moveTo(0, y + 0.14); ctx.lineTo(sx * wid(sp) * 0.62, y - 0.02); ctx.stroke();
    }
    ctx.restore();
  }
  P.fix("autumn", { name: "Autumn leaves", note: "Nine whole maple and oak leaves in a loose grid, each with midrib and veins.",
    draw(A) {
      const { ctx } = A;
      const cells = [[46, 44, 0], [100, 40, 1], [154, 46, 0], [44, 100, 1], [100, 100, 0], [156, 100, 1], [46, 156, 0], [100, 160, 1], [154, 154, 0]];
      const rots = [-0.35, 0.18, 0.4, 0.25, 0, -0.2, 0.3, -0.15, 0.15];
      cells.forEach((c, i) => {
        if (c[2] === 0) mapleLeaf(ctx, A, c[0], c[1], 24, rots[i]); else oakLeaf(ctx, A, c[0], c[1], 24, rots[i]);
      });
    } });

  /* sakura */
  function petalFlower(ctx, A, cx, cy, L, rot) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    ctx.lineWidth = A.lw(1.5);
    for (let k = 0; k < 5; k++) {
      ctx.save(); ctx.rotate(k * TAU / 5);
      const r0 = L * 0.3, w = L * 0.34;
      ctx.beginPath();
      ctx.moveTo(0, -r0);
      ctx.bezierCurveTo(-w * 0.8, -L * 0.5, -w * 1.2, -L * 0.85, -w * 0.62, -L * 1.0);
      ctx.quadraticCurveTo(-w * 0.2, -L * 0.98, 0, -L * 0.86);
      ctx.quadraticCurveTo(w * 0.2, -L * 0.98, w * 0.62, -L * 1.0);
      ctx.bezierCurveTo(w * 1.2, -L * 0.85, w * 0.8, -L * 0.5, 0, -r0);
      ctx.closePath(); ctx.stroke();
      ctx.lineWidth = A.lw(1.1);
      seg(ctx, 0, -L * 0.42, 0, -L * 0.66);
      ctx.lineWidth = A.lw(1.5);
      ctx.restore();
    }
    for (let k = 0; k < 5; k++) { const a = (k + 0.5) * TAU / 5; circ(ctx, Math.cos(a) * L * 0.15, Math.sin(a) * L * 0.15, 0.9); ctx.fill(); }
    ctx.restore();
  }
  P.fix("blossom", { name: "Blossom branch", note: "A wiggling tapered cherry branch with twigs alternating either side, ending in five-petal flowers and round buds.",
    draw(A) {
      const { ctx, rng } = A;
      const bez = (t, p0, p1, p2, p3) => { const u = 1 - t; return [u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0], u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]; };
      const M = [[16, 176], [70, 184], [78, 116], [124, 104]];
      const T = [M[3], [146, 98], [158, 76], [172, 46]];
      const br = (t) => t < 0.72 ? bez(t / 0.72, ...M) : bez((t - 0.72) / 0.28, ...T);
      // redraw's branch and thickness
      let prev = br(0);
      for (let i = 1; i <= 90; i++) {
        const t = i / 90, p = br(t);
        ctx.lineWidth = A.lw(t < 0.72 ? 5.2 - 2 * (t / 0.72) : 3.2 - 1.6 * ((t - 0.72) / 0.28));
        seg(ctx, prev[0], prev[1], p[0], p[1]); prev = p;
      }
      // the original's flower
      function flower(x, y, s, rot) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = A.bg;
        for (let k = 0; k < 5; k++) {
          ctx.save(); ctx.rotate(k * TAU / 5); const w = s * 0.55, l = s;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-w, -l * 0.55, -w * 0.4, -l); ctx.lineTo(0, -l * 0.86); ctx.lineTo(w * 0.4, -l); ctx.quadraticCurveTo(w, -l * 0.55, 0, 0); ctx.closePath();
          ctx.fill(); ctx.lineWidth = A.lw(1.0); ctx.stroke();
          ctx.lineWidth = A.lw(0.9); seg(ctx, 0, -s * 0.2, 0, -s * 0.6); ctx.restore();
        }
        ctx.lineWidth = A.lw(0.9);
        for (let k = 0; k < 7; k++) { const a = k * TAU / 7 + 0.3; seg(ctx, 0, 0, Math.cos(a) * s * 0.36, Math.sin(a) * s * 0.36); circ(ctx, Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4, 1.0); ctx.fillStyle = A.ink; ctx.fill(); ctx.fillStyle = A.bg; }
        ctx.fillStyle = A.ink; ctx.restore();
      }
      // twigs alternate either side of the branch, perpendicular to it, ending in flowers and every third a bud
      const tips = [];
      for (let k = 0; k < 7; k++) {
        const t = 0.17 + k * 0.105, p = br(t), q = br(Math.min(1, t + 0.01)), dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
        const tx = dx / d, ty = dy / d, dir = k % 2 ? -1 : 1, nx = dir * ty, ny = -dir * tx;   // n points to the side
        const h = 26 + rng() * 8, fwd = 8 + rng() * 6;
        let ex = p[0] + nx * h + tx * fwd, ey = p[1] + ny * h + ty * fwd;
        ex = Math.max(30, Math.min(168, ex)); ey = Math.max(30, Math.min(166, ey));
        ctx.lineWidth = A.lw(1.8);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[0] + nx * h * 0.55 + tx * 3, p[1] + ny * h * 0.55 + ty * 3, ex, ey); ctx.stroke();
        tips.push([ex, ey]);
      }
      tips.forEach(([x, y], i) => {
        if (i % 3 === 2) { ctx.fillStyle = A.bg; circ(ctx, x, y, 3.8); ctx.fill(); ctx.lineWidth = A.lw(1.2); ctx.stroke(); ctx.fillStyle = A.ink; }
        else flower(x, y, 15 + rng() * 3.5, rng() * TAU);
      });
    } });

  /* ================= BOATS ================= */
  function waveLine(ctx, x0, x1, y, amp, wl) {
    ctx.beginPath(); ctx.moveTo(x0, y);
    const n = Math.round((x1 - x0) / wl);
    const w = (x1 - x0) / n;
    for (let k = 0; k < n; k++) {
      const xa = x0 + k * w;
      ctx.bezierCurveTo(xa + w * 0.25, y - amp * (k % 2 ? -1 : 1) * 1.3, xa + w * 0.75, y - amp * (k % 2 ? -1 : 1) * 1.3, xa + w, y);
    }
    ctx.stroke();
  }
  function sail(ctx, A, x0, x1, y0, y1, b, seams) {
    const w = x1 - x0, h = y1 - y0;
    ctx.lineWidth = A.lw(1.6);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
    ctx.bezierCurveTo(x1 + b, y0 + h * 0.3, x1 + b, y0 + h * 0.7, x1, y1);
    ctx.quadraticCurveTo((x0 + x1) / 2, y1 - 6, x0, y1);
    ctx.bezierCurveTo(x0 - b, y0 + h * 0.7, x0 - b, y0 + h * 0.3, x0, y0);
    ctx.closePath(); ctx.stroke();
    ctx.lineWidth = A.lw(1.1);
    for (let k = 1; k <= seams; k++) {
      const x = x0 + w * k / (seams + 1);
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + (k - (seams + 1) / 2) * 0.0 + b * 0.5, (y0 + y1) / 2, x, y1 - 3); ctx.stroke();
    }
    ctx.lineWidth = A.lw(2);
    seg(ctx, x0 - 3, y0, x1 + 3, y0);
  }
  function pennant(ctx, A, x, y, dir) {
    ctx.lineWidth = A.lw(1.4);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + dir * 6, y - 3, x + dir * 10, y + 3, x + dir * 17, y + 1);
    ctx.lineTo(x + dir * 13, y + 4); ctx.bezierCurveTo(x + dir * 9, y + 7, x + dir * 5, y + 1, x, y + 7); ctx.closePath(); ctx.stroke();
  }
  P.fix("galleon", { name: "Galleon", note: "A three-masted galleon with billowing sails, stepped stern and gun ports.",
    draw(A) {
      const { ctx } = A;
      // hull
      ctx.lineWidth = A.lw(2);
      ctx.beginPath();
      ctx.moveTo(30, 122);
      ctx.bezierCurveTo(40, 146, 52, 152, 72, 152);
      ctx.lineTo(138, 152);
      ctx.bezierCurveTo(156, 150, 164, 132, 168, 102);
      ctx.lineTo(132, 104);
      ctx.lineTo(132, 118);
      ctx.quadraticCurveTo(80, 126, 30, 122);
      ctx.closePath(); ctx.stroke();
      // hull bands and gun ports
      ctx.lineWidth = A.lw(1.2);
      ctx.beginPath(); ctx.moveTo(34, 130); ctx.quadraticCurveTo(80, 134, 152, 130); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const x = 52 + k * 14;
        ctx.beginPath(); ctx.rect(x, 135, 6, 6); ctx.stroke();
      }
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.rect(138 + k * 8, 110, 5, 7); ctx.stroke(); }
      // bowsprit
      ctx.lineWidth = A.lw(2.2);
      seg(ctx, 36, 120, 10, 104);
      // masts
      ctx.lineWidth = A.lw(2.4);
      seg(ctx, 98, 120, 98, 22); seg(ctx, 52, 121, 52, 36); seg(ctx, 144, 104, 144, 56);
      // sails
      sail(ctx, A, 82, 114, 28, 54, 2.5, 1);
      sail(ctx, A, 72, 124, 58, 100, 3, 2);
      sail(ctx, A, 42, 62, 62, 102, 2, 1);
      sail(ctx, A, 130, 158, 68, 98, 2, 1);
      pennant(ctx, A, 98, 22, 1); pennant(ctx, A, 52, 36, 1); pennant(ctx, A, 144, 56, 1);
      // forestay
      ctx.lineWidth = A.lw(1.1);
      seg(ctx, 52, 40, 11, 104);
      // sea
      ctx.lineWidth = A.lw(1.5);
      waveLine(ctx, 22, 178, 166, 3, 26);
      waveLine(ctx, 44, 156, 178, 3, 28);
    } });

  P.fix("longship", { name: "Viking longship", note: "A Viking longship with a dragon prow, striped sail, shields and oars.",
    draw(A) {
      const { ctx } = A;
      const sheerY = (x) => { // y of sheer curve at x (numeric from the cubic)
        let best = 114;
        for (let t = 0; t <= 1; t += 0.002) {
          const u = 1 - t, bx = u*u*u*26 + 3*u*u*t*40 + 3*u*t*t*160 + t*t*t*174;
          if (Math.abs(bx - x) < 0.5) { best = u*u*u*90 + 3*u*u*t*122 + 3*u*t*t*122 + t*t*t*90; break; }
        }
        return best;
      };
      // hull
      ctx.lineWidth = A.lw(2);
      ctx.beginPath();
      ctx.moveTo(26, 90);
      ctx.bezierCurveTo(40, 122, 160, 122, 174, 90);
      ctx.bezierCurveTo(172, 118, 150, 146, 100, 148);
      ctx.bezierCurveTo(50, 146, 28, 118, 26, 90);
      ctx.closePath(); ctx.stroke();
      // dragon prow (bow) and curled stern post
      ctx.lineWidth = A.lw(3);
      ctx.beginPath(); ctx.moveTo(27, 94); ctx.bezierCurveTo(16, 86, 22, 70, 40, 66); ctx.stroke();
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath();
      smooth(ctx, [[42, 68], [32, 63], [23, 60], [16, 54], [19, 48], [28, 47], [34, 43], [38, 35], [46, 40], [47, 48], [53, 54], [50, 63]], true);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, 54); ctx.quadraticCurveTo(28, 57, 38, 55); ctx.stroke();
      ctx.beginPath(); ctx.arc(34, 50, 1.7, 0, TAU); ctx.fill();
      ctx.lineWidth = A.lw(3);
      ctx.beginPath(); ctx.moveTo(174, 92); ctx.bezierCurveTo(188, 84, 190, 64, 178, 58); ctx.bezierCurveTo(170, 54, 163, 61, 167, 67); ctx.stroke();
      // mast, sail
      ctx.lineWidth = A.lw(2.4);
      seg(ctx, 100, 116, 100, 26);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(72, 34); ctx.lineTo(128, 34);
      ctx.bezierCurveTo(133, 52, 133, 70, 128, 90); ctx.quadraticCurveTo(100, 84, 72, 90);
      ctx.bezierCurveTo(67, 70, 67, 52, 72, 34); ctx.closePath();
      ctx.lineWidth = A.lw(1.8); ctx.stroke();
      ctx.clip();
      ctx.lineWidth = A.lw(1.4);
      for (const x of [82, 92, 108, 118]) seg(ctx, x, 30, x, 94);
      ctx.restore();
      ctx.lineWidth = A.lw(2);
      seg(ctx, 68, 34, 132, 34);
      pennant(ctx, A, 100, 26, 1);
      // shields
      ctx.lineWidth = A.lw(1.4);
      for (let k = 0; k < 6; k++) {
        const x = 58 + k * 17.6, y = sheerY(x) + 8;
        circ(ctx, x, y, 5.6); ctx.stroke();
        circ(ctx, x, y, 1.6); ctx.fill();
      }
      // oars ending at the water (they start at the hull outline)
      const bottomY = (x) => {
        const pts = x < 100 ? [[100, 148], [50, 146], [28, 118], [26, 90]] : [[100, 148], [150, 146], [172, 118], [174, 90]];
        let best = 148, bd = 1e9;
        for (let t = 0; t <= 1; t += 0.002) {
          const u = 1 - t, bx = u*u*u*pts[0][0] + 3*u*u*t*pts[1][0] + 3*u*t*t*pts[2][0] + t*t*t*pts[3][0];
          if (Math.abs(bx - x) < bd) { bd = Math.abs(bx - x); best = u*u*u*pts[0][1] + 3*u*u*t*pts[1][1] + 3*u*t*t*pts[2][1] + t*t*t*pts[3][1]; }
        }
        return best;
      };
      for (const x of [76, 92, 108, 124]) {
        const py = sheerY(x) + 20;
        ctx.lineWidth = A.lw(1.4); circ(ctx, x, py, 2.2); ctx.stroke();
        ctx.lineWidth = A.lw(1.8);
        seg(ctx, x, py, x - 12, 160);
      }
      ctx.lineWidth = A.lw(1.5);
      waveLine(ctx, 22, 178, 166, 3, 26);
      waveLine(ctx, 44, 156, 178, 3, 28);
    } });

  P.fix("wake", { name: "Sailboat", note: "A sailboat with main sail, jib and pennant riding on waves under the sun.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(0, -4);
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath(); ctx.moveTo(48, 138); ctx.lineTo(152, 138);
      ctx.bezierCurveTo(144, 158, 130, 166, 114, 166); ctx.lineTo(86, 166);
      ctx.bezierCurveTo(70, 166, 56, 158, 48, 138); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = A.lw(2.6); seg(ctx, 100, 138, 100, 30);
      // main sail
      ctx.lineWidth = A.lw(2);
      const mainPath = () => { ctx.beginPath(); ctx.moveTo(105, 38); ctx.bezierCurveTo(128, 66, 144, 100, 150, 128); ctx.lineTo(105, 128); ctx.closePath(); };
      mainPath(); ctx.stroke();
      ctx.save(); mainPath(); ctx.clip(); ctx.lineWidth = A.lw(1.2);
      for (const y of [64, 84, 104]) seg(ctx, 105, y, 160, y);
      ctx.restore();
      // jib
      ctx.lineWidth = A.lw(2);
      const jibPath = () => { ctx.beginPath(); ctx.moveTo(95, 50); ctx.bezierCurveTo(84, 78, 70, 104, 56, 128); ctx.lineTo(95, 128); ctx.closePath(); };
      jibPath(); ctx.stroke();
      ctx.save(); jibPath(); ctx.clip(); ctx.lineWidth = A.lw(1.2);
      for (const y of [80, 102]) seg(ctx, 40, y, 95, y);
      ctx.restore();
      pennant(ctx, A, 100, 30, 1);
      ctx.restore();
      // sun
      ctx.lineWidth = A.lw(2); circ(ctx, 38, 40, 9); ctx.stroke();
      ctx.lineWidth = A.lw(1.6);
      for (let k = 0; k < 8; k++) { const a = k * PI / 4; seg(ctx, 38 + Math.cos(a) * 14, 40 + Math.sin(a) * 14, 38 + Math.cos(a) * 20, 40 + Math.sin(a) * 20); }
      // waves
      ctx.lineWidth = A.lw(1.8);
      waveLine(ctx, 20, 180, 170, 3.5, 32);
      waveLine(ctx, 36, 164, 182, 3.5, 32);
    } });

  P.fix("hooks", { name: "Anchor", note: "A bold anchor with ring, stock, flukes and a rope wrapped round the shank.",
    draw(A) {
      const { ctx } = A;
      const cx = 100;
      ctx.lineWidth = A.lw(3.4);
      circ(ctx, cx, 36, 9); ctx.stroke();
      ctx.lineWidth = A.lw(4.5);
      seg(ctx, 74, 62, 126, 62);           // stock
      seg(ctx, cx, 46, cx, 164);           // shank
      ctx.beginPath(); ctx.arc(cx, 112, 52, 0.12, PI - 0.12); ctx.stroke(); // crown
      // flukes
      for (const m of [1, -1]) {
        const ex = cx + m * 51.6, ey = 118.4;
        ctx.lineWidth = A.lw(2);
        ctx.beginPath(); ctx.moveTo(ex + m * 4, ey - 12);
        ctx.lineTo(ex + m * 17, ey + 3); ctx.quadraticCurveTo(ex + m * 4, ey + 2, ex - m * 8, ey + 10);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } });

  P.fix("sonar", { name: "Ship's wheel", note: "A ship's wheel with eight spokes, double rim and turned handles.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, cy = 100;
      ctx.lineWidth = A.lw(3);
      circ(ctx, cx, cy, 50); ctx.stroke();
      circ(ctx, cx, cy, 38); ctx.stroke();
      circ(ctx, cx, cy, 12); ctx.stroke();
      circ(ctx, cx, cy, 4); ctx.fill();
      for (let k = 0; k < 8; k++) {
        const a = k * PI / 4 - PI / 8 + PI / 8;
        const c = Math.cos(a), s = Math.sin(a);
        ctx.lineWidth = A.lw(3.2);
        seg(ctx, cx + c * 12, cy + s * 12, cx + c * 72, cy + s * 72);
        circ(ctx, cx + c * 78, cy + s * 78, 6); ctx.fill();
      }
    } });

  /* ================= WORKOUT ================= */
  P.fix("barbell", { name: "Barbell", note: "One big centred barbell with three plates a side, collars and a knurled grip.",
    draw(A) {
      const { ctx } = A;
      const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.stroke(); };
      ctx.lineWidth = A.lw(2);
      for (const m of [1, -1]) {
        const X = (x, w) => m === 1 ? x : 200 - x - w;
        rr(X(26, 14), 42, 14, 116, 4);
        rr(X(44, 11), 54, 11, 92, 3.5);
        rr(X(59, 9), 68, 9, 64, 3);
        rr(X(72, 6), 88, 6, 24, 2);
        // bar ends and links between plates
        ctx.lineWidth = A.lw(1.6);
        for (const dy of [-4, 4]) {
          seg(ctx, X(12, 14) + (m === 1 ? 0 : 0), 100 + dy, X(12, 14) + 14, 100 + dy);
        }
        seg(ctx, X(12, 0), 96, X(12, 0), 104);
        ctx.lineWidth = A.lw(2);
      }
      // centre bar with knurled grip
      ctx.lineWidth = A.lw(1.6);
      seg(ctx, 82, 96, 118, 96); seg(ctx, 82, 104, 118, 104);
      ctx.lineWidth = A.lw(1.2);
      for (let x = 88; x <= 112; x += 4) seg(ctx, x - 1.5, 104, x + 1.5, 96);
    } });

  P.fix("activity", { name: "Activity rings", note: "Three bold progress rings with thin tracks and a heart at the centre.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, cy = 100;
      const rings = [[74, 0.78], [54, 0.62], [34, 0.88]];
      for (const [r, f] of rings) {
        ctx.lineWidth = A.lw(1.2); circ(ctx, cx, cy, r); ctx.stroke();
        ctx.lineWidth = A.lw(6.5);
        ctx.beginPath(); ctx.arc(cx, cy, r, -PI / 2, -PI / 2 + f * TAU); ctx.stroke();
      }
      // heart
      ctx.save(); ctx.translate(cx, cy + 2); ctx.scale(0.55, 0.55);
      ctx.lineWidth = A.lw(1.6) / 0.55;
      ctx.beginPath(); ctx.moveTo(0, 24);
      ctx.bezierCurveTo(-30, 2, -26, -22, -12, -22); ctx.bezierCurveTo(-5, -22, 0, -16, 0, -10);
      ctx.bezierCurveTo(0, -16, 5, -22, 12, -22); ctx.bezierCurveTo(26, -22, 30, 2, 0, 24);
      ctx.closePath(); ctx.stroke(); ctx.restore();
    } });

  P.fix("track", { name: "Running track", note: "A six-lane running track oval with an infield pitch and a finish line.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, cy = 100, L = 40;
      const stad = (r) => {
        ctx.beginPath();
        ctx.moveTo(cx - L / 2, cy - r); ctx.lineTo(cx + L / 2, cy - r);
        ctx.arc(cx + L / 2, cy, r, -PI / 2, PI / 2);
        ctx.lineTo(cx - L / 2, cy + r);
        ctx.arc(cx - L / 2, cy, r, PI / 2, PI * 1.5);
        ctx.closePath(); ctx.stroke();
      };
      for (let k = 0; k < 6; k++) { ctx.lineWidth = A.lw(k === 0 || k === 5 ? 2 : 1.4); stad(70 - k * 7); }
      // finish line
      ctx.lineWidth = A.lw(3);
      seg(ctx, 120, cy + 35, 120, cy + 70);
      // pitch
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.rect(cx - 30, cy - 12, 60, 24); ctx.stroke();
      seg(ctx, cx, cy - 12, cx, cy + 12);
      circ(ctx, cx, cy, 6); ctx.stroke();
    } });

  P.fix("kettlebell", { name: "Stopwatch", note: "A stopwatch with crown, side button, tick ring and a swept hand.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, cy = 112, R = 62;
      ctx.lineWidth = A.lw(3); circ(ctx, cx, cy, R); ctx.stroke();
      ctx.lineWidth = A.lw(1.6); circ(ctx, cx, cy, R - 7); ctx.stroke();
      // crown
      ctx.lineWidth = A.lw(3);
      seg(ctx, cx, cy - R, cx, cy - R - 10);
      ctx.beginPath(); ctx.rect(cx - 10, cy - R - 20, 20, 10); ctx.stroke();
      // side button
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(PI / 4);
      seg(ctx, 0, -R, 0, -R - 6);
      ctx.beginPath(); ctx.rect(-5, -R - 13, 10, 7); ctx.stroke();
      ctx.restore();
      // ticks
      for (let k = 0; k < 60; k++) {
        const a = k * TAU / 60 - PI / 2, c = Math.cos(a), s = Math.sin(a);
        const major = k % 5 === 0;
        ctx.lineWidth = A.lw(major ? 2.4 : 1.1);
        const r1 = R - 12, r2 = major ? R - 22 : R - 17;
        if (!major && k % 5 !== 0 && false) continue;
        seg(ctx, cx + c * r1, cy + s * r1, cx + c * r2, cy + s * r2);
      }
      // swept arc and hand
      const ha = -PI / 2 + PI * 0.7;
      ctx.lineWidth = A.lw(2);
      ctx.beginPath(); ctx.arc(cx, cy, 26, -PI / 2, ha); ctx.stroke();
      ctx.lineWidth = A.lw(3);
      seg(ctx, cx, cy, cx + Math.cos(ha) * 36, cy + Math.sin(ha) * 36);
      circ(ctx, cx, cy, 4.5); ctx.fill();
    } });

  /* ================= BIBLE ================= */
  function star4(ctx, x, y, r, A) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.closePath(); ctx.fill();
    ctx.lineWidth = A.lw(1.2); ctx.stroke();
  }
  P.fix("ark", { name: "Noah's ark", note: "An ark with a gabled cabin on a curved hull under a rainbow.",
    draw(A) {
      const { ctx } = A;
      // rainbow
      ctx.lineWidth = A.lw(1.8);
      for (const r of [82, 74, 66]) { ctx.beginPath(); ctx.arc(100, 102, r, PI, TAU); ctx.stroke(); }
      // hull
      ctx.lineWidth = A.lw(2.4);
      ctx.beginPath(); ctx.moveTo(22, 116); ctx.lineTo(178, 116);
      ctx.bezierCurveTo(172, 152, 140, 168, 100, 168); ctx.bezierCurveTo(60, 168, 28, 152, 22, 116); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.moveTo(30, 134); ctx.bezierCurveTo(54, 142, 146, 142, 170, 134); ctx.stroke();
      for (const x of [66, 100, 134]) { circ(ctx, x, 128, 3.2); ctx.stroke(); }
      // cabin
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.rect(62, 82, 76, 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(54, 82); ctx.lineTo(100, 56); ctx.lineTo(146, 82); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = A.lw(1.4);
      ctx.beginPath(); ctx.moveTo(92, 116); ctx.lineTo(92, 100); ctx.arc(100, 100, 8, PI, TAU); ctx.lineTo(108, 116); ctx.stroke();
      for (const x of [70, 120]) { ctx.beginPath(); ctx.rect(x, 92, 10, 10); ctx.stroke(); }
      // waves
      ctx.lineWidth = A.lw(1.5);
      waveLine(ctx, 22, 178, 180, 3, 26);
    } });

  P.fix("tablets", { name: "Ten Commandments", note: "Two arched stone tablets inscribed with Roman numerals I to X.",
    draw(A) {
      const { ctx } = A;
      const glyph = (c, x, y, h) => { // returns width; draws if x given
        const w = c === "I" ? 0 : 8;
        ctx.beginPath();
        if (c === "I") { ctx.moveTo(x, y); ctx.lineTo(x, y + h); }
        if (c === "V") { ctx.moveTo(x, y); ctx.lineTo(x + 4, y + h); ctx.lineTo(x + 8, y); }
        if (c === "X") { ctx.moveTo(x, y); ctx.lineTo(x + 8, y + h); ctx.moveTo(x + 8, y); ctx.lineTo(x, y + h); }
        ctx.stroke(); return w;
      };
      const word = (str, cx, y) => {
        const ws = [...str].map((c) => (c === "I" ? 0 : 8)); const gap = 5;
        const total = ws.reduce((a, b) => a + b, 0) + gap * (str.length - 1);
        let x = cx - total / 2;
        [...str].forEach((c, k) => { glyph(c, x, y, 11); x += ws[k] + gap; });
      };
      const rows = [["I", "II", "III", "IV", "V"], ["VI", "VII", "VIII", "IX", "X"]];
      [[22, 0], [106, 1]].forEach(([x0, side]) => {
        const w = 72, cx = x0 + w / 2;
        ctx.lineWidth = A.lw(2.4);
        ctx.beginPath(); ctx.moveTo(x0, 170); ctx.lineTo(x0, 70); ctx.arc(cx, 70, w / 2, PI, TAU); ctx.lineTo(x0 + w, 170); ctx.closePath(); ctx.stroke();
        ctx.lineWidth = A.lw(1.2);
        ctx.beginPath(); ctx.moveTo(x0 + 7, 163); ctx.lineTo(x0 + 7, 70); ctx.arc(cx, 70, w / 2 - 7, PI, TAU); ctx.lineTo(x0 + w - 7, 163); ctx.closePath(); ctx.stroke();
        ctx.lineWidth = A.lw(2);
        rows[side].forEach((t, k) => word(t, cx, 68 + k * 19));
      });
    } });

  P.fix("ladder", { name: "Jacob's ladder", note: "A ladder rising to a glowing sun with symmetrical rays and stars.",
    draw(A) {
      const { ctx } = A;
      const sx = 100, sy = 44;
      ctx.lineWidth = A.lw(2.2); circ(ctx, sx, sy, 11); ctx.stroke();
      const angs = [34, 50, 66, 82];
      let n = 0;
      for (const d of [...angs, 98, 114, 130, 146].slice(0, 8)) {
        // d measured from straight down, mirrored left and right
      }
      const ds = [32, 48, 64, 80, 96, 112];
      ds.forEach((d, i) => {
        for (const m of [1, -1]) {
          const a = d * PI / 180, c = Math.sin(a) * m, s2 = Math.cos(a);
          let tmax = 1e9;
          if (c > 0) tmax = Math.min(tmax, (184 - sx) / c); else if (c < 0) tmax = Math.min(tmax, (sx - 16) / -c);
          if (s2 > 0) tmax = Math.min(tmax, (176 - sy) / s2); else if (s2 < 0) tmax = Math.min(tmax, (sy - 16) / -s2);
          const r2 = Math.min(tmax, i % 2 === 0 ? 84 : 58);
          ctx.lineWidth = A.lw(1.5);
          seg(ctx, sx + c * 20, sy + s2 * 20, sx + c * r2, sy + s2 * r2);
        }
      });
      const yT = 66, yB = 178, wT = 10, wB = 32;
      ctx.lineWidth = A.lw(2.4);
      seg(ctx, sx - wT, yT, sx - wB, yB); seg(ctx, sx + wT, yT, sx + wB, yB);
      ctx.lineWidth = A.lw(2);
      for (let i = 0; i <= 7; i++) {
        const t = Math.pow(i / 7, 1.1), y = yT + (yB - yT) * t, w = wT + (wB - wT) * t;
        seg(ctx, sx - w, y, sx + w, y);
      }
      star4(ctx, 32, 150, 7, A); star4(ctx, 168, 150, 7, A);
    } });

  P.fix("babel", { name: "Tower of Babel", note: "A five-tier tower of arches with a flag on top and clouds drifting past.",
    draw(A) {
      const { ctx } = A;
      const ws = [130, 106, 84, 62, 42], ns = [6, 5, 4, 3, 2], H = 22, base = 176;
      ws.forEach((w, i) => {
        const yb = base - i * H;
        ctx.lineWidth = A.lw(2.2);
        ctx.beginPath(); ctx.rect(100 - w / 2, yb - H, w, H); ctx.stroke();
        ctx.lineWidth = A.lw(1.5);
        const n = ns[i], sp = 18;
        for (let k = 0; k < n; k++) {
          const x = 100 + (k - (n - 1) / 2) * sp;
          ctx.beginPath(); ctx.moveTo(x - 4.5, yb); ctx.lineTo(x - 4.5, yb - 11); ctx.arc(x, yb - 11, 4.5, PI, TAU); ctx.lineTo(x + 4.5, yb); ctx.stroke();
        }
      });
      const top = base - 5 * H;
      ctx.lineWidth = A.lw(1.8); seg(ctx, 100, top, 100, top - 16);
      pennant(ctx, A, 100, top - 16, 1);
      ctx.lineWidth = A.lw(1.6);
      cloud(ctx, A, 74, [[26, 6], [36, 10], [49, 7]], 1.6);
      cloud(ctx, A, 56, [[142, 7], [154, 11], [168, 7]], 1.6);
      seg(ctx, 14, 184, 186, 184);
    } });

  P.fix("bush", { name: "Open scroll", note: "An open scroll with rolled ends, a cross and ruled lines of text.",
    draw(A) {
      const { ctx } = A;
      const roll = (y) => {
        ctx.lineWidth = A.lw(2.2);
        ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(140, y); ctx.arc(140, y + 10, 10, -PI / 2, PI / 2); ctx.lineTo(60, y + 20); ctx.arc(60, y + 10, 10, PI / 2, PI * 1.5); ctx.closePath(); ctx.stroke();
        ctx.lineWidth = A.lw(1.5);
        circ(ctx, 142, y + 10, 4); ctx.stroke(); circ(ctx, 58, y + 10, 4); ctx.stroke();
      };
      roll(30); roll(150);
      ctx.lineWidth = A.lw(2.2);
      seg(ctx, 66, 50, 66, 150); seg(ctx, 134, 50, 134, 150);
      ctx.lineWidth = A.lw(2.4);
      seg(ctx, 100, 66, 100, 86); seg(ctx, 92, 73, 108, 73);
      ctx.lineWidth = A.lw(1.6);
      for (const y of [98, 108, 118, 128, 138]) seg(ctx, 78, y, y === 138 ? 112 : 122, y);
    } });

  P.fix("sea", { name: "Olive wreath", note: "Two olive branches curving into a wreath around a cross, the sign of peace.",
    draw(A) {
      const { ctx } = A;
      const cx = 100, cy = 100, R = 64;
      const leaf = (x, y, th, len, w) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(th); ctx.lineWidth = A.lw(1.5);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * 0.3, -w, len * 0.7, -w, len, 0); ctx.bezierCurveTo(len * 0.7, w, len * 0.3, w, 0, 0);
        ctx.closePath(); ctx.stroke(); ctx.restore();
      };
      for (const m of [1, -1]) {
        // stem: from bottom, climbing the side to near the top
        const a0 = PI / 2 + m * -0.07, a1 = -PI / 2 + m * 0.42;
        ctx.lineWidth = A.lw(2);
        ctx.beginPath();
        if (m === 1) ctx.arc(cx, cy, R, a0, a1 + 0, true); else ctx.arc(cx, cy, R, a0, a1, false);
        ctx.stroke();
        // leaves, alternating outside / inside, pointing along the stem direction
        const n = 7;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const ang = m === 1 ? a0 + (a1 - a0 + (a1 > a0 ? 0 : 0)) * 0 : 0;
          const th0 = m === 1 ? PI / 2 - 0.07 - t * (PI - 0.54 + 0.12 + 0.0) : PI / 2 + 0.07 + t * (PI - 0.54 + 0.12);
          const px = cx + R * Math.cos(th0), py = cy + R * Math.sin(th0);
          // tangent heading toward the top
          const tang = m === 1 ? th0 + PI / 2 + PI : th0 - PI / 2 + PI;
          const side = k % 2 === 0 ? 1 : -1;
          // m=1 (right side): tangent heading up = th0 - PI/2 ; m=-1: th0 + PI/2
          const head = m === 1 ? th0 - PI / 2 : th0 + PI / 2;
          leaf(px, py, head + side * m * 0.62, 22, 6.2);
        }
        // tip leaf
        const thT = m === 1 ? -PI / 2 + 0.42 : PI * 1.5 - 0.42;
      }
      // cross inside
      ctx.lineWidth = A.lw(3);
      seg(ctx, cx, 74, cx, 126); seg(ctx, cx - 14, 90, cx + 14, 90);
    } });
})(typeof window !== "undefined" ? window : globalThis);

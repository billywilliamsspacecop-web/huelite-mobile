/* Fifth touch-up file (Sea Life), so artists never edit the same file. Runs after touchups-4.js. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2, PI = Math.PI;

  /* ---------- helpers ---------- */
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function seg(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  /* Catmull-Rom through points as bezier pieces (path only). first=false continues from the current point. */
  function smoothTo(ctx, pts, first) {
    const n = pts.length;
    if (first !== false) ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
  }
  function closedTo(ctx, pts) {
    const n = pts.length;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    ctx.closePath();
  }
  /* closed outline of smooth pieces that meet at sharp corners; filled with the background so it hides what is behind */
  function shape(A, segs, w) {
    const ctx = A.ctx;
    ctx.beginPath(); segs.forEach((s, i) => smoothTo(ctx, s, i === 0)); ctx.closePath();
    ctx.fillStyle = A.bg; ctx.fill(); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(w); ctx.stroke(); ctx.fillStyle = A.ink;
  }
  function blob(A, pts, w) {
    const ctx = A.ctx;
    ctx.beginPath(); closedTo(ctx, pts);
    ctx.fillStyle = A.bg; ctx.fill(); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(w); ctx.stroke(); ctx.fillStyle = A.ink;
  }
  function curve(A, pts, w) {
    const ctx = A.ctx;
    ctx.beginPath(); smoothTo(ctx, pts); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(w); ctx.stroke();
  }
  function ring(A, x, y, r, w) { const ctx = A.ctx; ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(w); circ(ctx, x, y, r); ctx.stroke(); }
  function dot(A, x, y, r) { const ctx = A.ctx; ctx.fillStyle = A.ink; circ(ctx, x, y, r); ctx.fill(); }
  function eye(A, x, y, r) {
    const ctx = A.ctx; dot(A, x, y, r);
    ctx.fillStyle = A.bg; circ(ctx, x + r * 0.32, y - r * 0.34, Math.max(1.1, r * 0.34)); ctx.fill(); ctx.fillStyle = A.ink;
  }
  /* tubes that merge at their joints: all outlines first, then all hollows */
  function tubes(A, parts, o) {
    const ctx = A.ctx; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const ow = A.lw(o);
    for (const [pts, w] of parts) { ctx.beginPath(); smoothTo(ctx, pts); ctx.lineWidth = A.lw(w); ctx.strokeStyle = A.ink; ctx.stroke(); }
    for (const [pts, w] of parts) { ctx.beginPath(); smoothTo(ctx, pts); ctx.lineWidth = A.lw(w) - 2 * ow; ctx.strokeStyle = A.bg; ctx.stroke(); }
    ctx.strokeStyle = A.ink;
  }
  function bubbleSet(A, list, w) { for (const [x, y, r] of list) ring(A, x, y, r, w || 1.2); }
  function wavy(A, x0, x1, y, amp, len, w, ph) {
    const ctx = A.ctx; ctx.beginPath();
    for (let x = x0; x <= x1; x += 1) { const yy = y + amp * Math.sin((x - x0) / len * TAU + (ph || 0)); x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
    ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(w); ctx.stroke();
  }

  /* ================= SEA TURTLE (cute) ================= */
  P.fix("turtle", { name: "Sea turtle", note: "A cute round sea turtle from above: big smiling face, honeycomb shell, chunky flippers and bubbles.",
    draw(A) {
      const { ctx } = A; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink;
      const cx = 100, cy = 116, R = 45;
      const mir = (pts) => pts.map((p) => [200 - p[0], p[1]]);
      shape(A, [[[93, 150], [97, 164], [100, 172]], [[100, 172], [103, 164], [107, 150]]], 1.8);
      const rear = [[80, 146], [64, 152], [50, 164], [50, 176], [62, 177], [78, 166], [90, 154]];
      blob(A, rear, 1.8); blob(A, mir(rear), 1.8);
      const front = [[72, 86], [54, 72], [32, 64], [20, 72], [24, 86], [42, 100], [66, 106]];
      blob(A, front, 1.8); blob(A, mir(front), 1.8);
      for (const s of [1, -1]) {
        const X = (x) => s > 0 ? x : 200 - x;
        curve(A, [[X(58), 88], [X(44), 84], [X(32), 76]], 1.2);
      }
      blob(A, [[100, 33], [116, 36], [123, 52], [116, 68], [100, 75], [84, 68], [77, 52], [84, 36]], 1.8);
      eye(A, 89, 50, 4.8); eye(A, 111, 50, 4.8);
      curve(A, [[90, 62], [100, 68], [110, 62]], 1.6);
      ctx.fillStyle = A.bg; ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(2.2); circ(ctx, cx, cy, R); ctx.fill(); ctx.stroke(); ctx.fillStyle = A.ink;
      ctx.save(); circ(ctx, cx, cy, R - 6.5); ctx.clip();
      const s = 13.5, hexAt = (hx, hy, r) => { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = -PI / 2 + k * PI / 3; k ? ctx.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r) : ctx.moveTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); } ctx.closePath(); ctx.stroke(); };
      ctx.lineWidth = A.lw(1.2);
      for (let r = -3; r <= 3; r++) for (let q = -3; q <= 3; q++) { const hx = cx + s * Math.sqrt(3) * (q + r / 2), hy = cy + s * 1.5 * r; if (Math.hypot(hx - cx, hy - cy) < R + 4) hexAt(hx, hy, s); }
      ctx.restore();
      ring(A, cx, cy, R - 6.5, 1.2);
      bubbleSet(A, [[28, 34, 3.6], [42, 22, 2.4], [172, 36, 3.4], [158, 23, 2.4]], 1.2);
      for (const sd of [1, -1]) {
        const X = (x) => sd > 0 ? x : 200 - x;
        curve(A, [[X(16), 122], [X(24), 118], [X(32), 122], [X(40), 118]], 1.2);
        curve(A, [[X(18), 132], [X(26), 128], [X(34), 132]], 1.2);
      }
    } });

  /* ================= NAUTILUS (keep the shell, put it underwater) ================= */
  const nautilusShell = (P.designs.find((d) => d.id === "nautilus") || {}).draw;
  function frond(A, x, y0, y1, amp, phase, leaves) {
    const ctx = A.ctx, pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([x + amp * Math.sin(t * 5.2 + phase) * (0.35 + 0.65 * t), y0 + (y1 - y0) * t]); }
    for (let k = 2; k <= leaves + 1; k++) {
      const t = k / (leaves + 1.4), i = Math.min(11, Math.floor(t * 12)), p = pts[i], q = pts[i + 1];
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]), side = k % 2 ? 1 : -1, L = 11 - t * 3;
      const a = ang + side * 1.0;
      const ex = p[0] + Math.cos(a) * L, ey = p[1] + Math.sin(a) * L, nx = -Math.sin(a), ny = Math.cos(a);
      const mx = (p[0] + ex) / 2, my = (p[1] + ey) / 2;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      ctx.quadraticCurveTo(mx + nx * 3.4, my + ny * 3.4, ex, ey); ctx.quadraticCurveTo(mx - nx * 3.4, my - ny * 3.4, p[0], p[1]);
      ctx.fillStyle = A.bg; ctx.fill(); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.2); ctx.stroke();
    }
    ctx.beginPath(); smoothTo(ctx, pts); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.8); ctx.stroke();
  }
  P.fix("nautilus", { name: "Nautilus", note: "A chambered nautilus shell drifting underwater: rising bubbles, surface ripples, seaweed and a sandy floor.",
    draw(A) {
      const { ctx } = A; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink;
      wavy(A, 16, 184, 21, 1.6, 42, 1.4, 0); wavy(A, 30, 170, 29, 1.4, 36, 1.0, 1.4);
      frond(A, 181, 178, 112, 4.2, 0.6, 6);
      frond(A, 18, 178, 134, 3.6, 2.0, 4);
      nautilusShell(A);
      bubbleSet(A, [[44, 150, 1.9], [38, 134, 2.6], [30, 116, 3.2], [36, 98, 2.2], [27, 88, 2.8]], 1.2);
      ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.moveTo(14, 180);
      ctx.bezierCurveTo(40, 174, 62, 184, 90, 180); ctx.bezierCurveTo(118, 176, 140, 184, 186, 178); ctx.stroke();
      ctx.lineWidth = A.lw(1.2);
      ctx.beginPath(); ctx.ellipse(52, 186, 4.2, 2.2, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(124, 187, 3.2, 1.8, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(150, 186, 2.4, 1.4, 0, 0, TAU); ctx.stroke();
    } });

  /* ================= SHARK (cute) ================= */
  P.fix("shark", { name: "Shark", note: "A chubby, friendly cartoon shark with a big shiny eye, an upturned smile, rounded fins, bubbles and waves.",
    draw(A) {
      const { ctx } = A; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink;
      shape(A, [[[88, 58], [96, 42], [108, 31], [118, 38], [130, 64]]], 2);
      blob(A, [[126, 140], [136, 156], [150, 154], [150, 134]], 2);
      shape(A, [
        [[26, 104], [30, 80], [54, 58], [92, 50], [128, 60], [150, 82], [158, 98]],
        [[158, 98], [168, 84], [181, 66]],
        [[181, 66], [176, 86], [170, 102]],
        [[170, 102], [174, 116], [182, 138]],
        [[182, 138], [168, 126], [158, 114]],
        [[158, 114], [136, 142], [96, 156], [56, 150], [34, 132], [26, 104]]], 2.2);
      blob(A, [[90, 120], [106, 114], [120, 122], [114, 140], [100, 150], [90, 136]], 2);
      for (let k = 0; k < 3; k++) curve(A, [[80 + k * 6.5, 76], [78 + k * 6.5, 86], [80 + k * 6.5, 96]], 1.4);
      eye(A, 52, 82, 9.5);
      ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.4);
      for (let k = 0; k < 3; k++) seg(ctx, 61 + k * 4, 106, 64 + k * 4, 102.5);
      curve(A, [[36, 109], [44, 121], [58, 125], [72, 121], [80, 110]], 1.8);
      bubbleSet(A, [[26, 64, 3.4], [34, 48, 2.4], [24, 38, 1.9]], 1.2);
      wavy(A, 20, 90, 172, 2.2, 30, 1.6, 0); wavy(A, 80, 176, 183, 2.2, 36, 1.6, 1.2);
      wavy(A, 112, 180, 22, 1.8, 28, 1.2, 0);
    } });

  /* ================= CORAL GARDEN (a proper reef) ================= */
  function stagHorn(A) {
    tubes(A, [
      [[[70, 174], [66, 152], [60, 128], [58, 102]], 9],
      [[[58, 104], [58, 86], [62, 70]], 6.6],
      [[[66, 148], [52, 140], [42, 124], [38, 106]], 6.6],
      [[[43, 128], [32, 126], [26, 116]], 5],
      [[[39, 112], [34, 100], [34, 90]], 5],
      [[[62, 122], [74, 112], [80, 96], [78, 82]], 6.6],
      [[[79, 104], [86, 101], [91, 95]], 5],
      [[[60, 92], [50, 84], [46, 72]], 5],
    ], 1.3);
  }
  function brain(A, cx, cy, r) {
    const ctx = A.ctx;
    ctx.beginPath(); ctx.arc(cx, cy, r, PI, 0); ctx.closePath();
    ctx.fillStyle = A.bg; ctx.fill(); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(2); ctx.stroke(); ctx.fillStyle = A.ink;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 2.6, PI, 0); ctx.closePath(); ctx.clip();
    ctx.lineWidth = A.lw(1.2);
    for (let row = 0; row < 4; row++) {
      const y = cy - 6 - row * 6; ctx.beginPath();
      for (let x = cx - r; x <= cx + r; x += 0.8) { const yy = y + 1.5 * Math.sin((x - cx) / 4.2 + row * 0.5); x === cx - r ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function seaFan(A, cx, cy, R, half) {
    const ctx = A.ctx, a0 = -PI / 2 - half, a1 = -PI / 2 + half;
    ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(2); seg(ctx, cx, cy + 38, cx, cy);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath();
    ctx.fillStyle = A.bg; ctx.fill(); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.8); ctx.stroke(); ctx.fillStyle = A.ink;
    ctx.save(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R - 1.6, a0, a1); ctx.closePath(); ctx.clip();
    ctx.lineWidth = A.lw(1.0);
    const n = 7;
    for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * (k + 1) / (n + 1); seg(ctx, cx + Math.cos(a) * 24, cy + Math.sin(a) * 24, cx + Math.cos(a) * R, cy + Math.sin(a) * R); }
    ctx.lineCap = "butt";
    for (const rr of [24, 34]) { ctx.beginPath(); ctx.arc(cx, cy, rr, a0, a1); ctx.stroke(); }
    ctx.restore();
  }
  function tubeCoral(A, x, yb, h, w) {
    const ctx = A.ctx, yt = yb - h;
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 2, yb); ctx.lineTo(x - w / 2, yt); ctx.ellipse(x, yt, w / 2, 3, 0, PI, 0, false); ctx.lineTo(x + w / 2 + 2, yb); ctx.closePath();
    ctx.fillStyle = A.bg; ctx.fill(); ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.8);
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 2, yb); ctx.lineTo(x - w / 2, yt); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w / 2 + 2, yb); ctx.lineTo(x + w / 2, yt); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, yt, w / 2, 3, 0, 0, TAU); ctx.fillStyle = A.bg; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, yt + 0.3, w / 2 - 2.6, 1.2, 0, 0, TAU); ctx.fillStyle = A.ink; ctx.fill();
  }
  function anemone(A, x, y) {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const a = -PI / 2 + (i - 2) * 0.34, bx = x + (i - 2) * 3, by = y - 14, dx = Math.cos(a), dy = Math.sin(a);
      parts.push([[[bx, by], [bx + dx * 9, by + dy * 9], [bx + dx * 18, by + dy * 18]], 6.4]);
    }
    tubes(A, parts, 1.2);
    shape(A, [[[x - 14, y], [x - 12, y - 8], [x - 9, y - 15]], [[x - 9, y - 15], [x, y - 17], [x + 9, y - 15]], [[x + 9, y - 15], [x + 12, y - 8], [x + 14, y]], [[x + 14, y], [x, y + 1], [x - 14, y]]], 1.8);
    for (const dx of [-4, 4]) curve(A, [[x + dx, y - 3], [x + dx * 1.1, y - 9]], 1.0);
  }
  function clownfish(A, x, y, sc) {
    const ctx = A.ctx; ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = A.bg; ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.6) / sc;
    ctx.beginPath(); ctx.moveTo(-5, -8); ctx.quadraticCurveTo(0, -17, 10, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-17, 0);
    smoothTo(ctx, [[-17, 0], [-10, -7.6], [2, -9], [12, -4.2], [15, -2]], false);
    smoothTo(ctx, [[15, -2], [23, -9.5], [26, -8]], false);
    smoothTo(ctx, [[26, -8], [24.5, 0], [26, 8]], false);
    smoothTo(ctx, [[26, 8], [23, 9.5], [15, 2]], false);
    smoothTo(ctx, [[15, 2], [12, 4.2], [2, 9], [-10, 7.6], [-17, 0]], false);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6.5, -8); ctx.quadraticCurveTo(-4, 0, -6.5, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -8.4); ctx.quadraticCurveTo(8.2, 0, 6, 7.8); ctx.stroke();
    ctx.fillStyle = A.ink; ctx.beginPath(); ctx.arc(-11.5, -1.8, 1.9, 0, TAU); ctx.fill();
    ctx.restore();
  }
  P.fix("coral", { name: "Coral garden", note: "A layered reef: branching staghorn, a lacy sea fan, a brain coral, tube corals and an anemone with a clownfish.",
    draw(A) {
      const { ctx } = A; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = A.ink; ctx.fillStyle = A.ink;
      const G = 178;
      stagHorn(A);
      seaFan(A, 128, 140, 42, 1.0);
      tubeCoral(A, 177, G, 56, 12); tubeCoral(A, 152, G, 28, 10);
      brain(A, 36, G + 1, 24);
      anemone(A, 99, G);
      clownfish(A, 138, 58, 1.15);
      ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.moveTo(14, G); ctx.lineTo(186, G); ctx.stroke();
      ctx.lineWidth = A.lw(1.2);
      for (const [x, y, rx, ry] of [[28, 185, 4, 2], [64, 186, 3, 1.6], [112, 186, 4.4, 2], [150, 185, 3, 1.6]]) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke(); }
      bubbleSet(A, [[24, 44, 3.6], [34, 58, 2.4], [172, 34, 3.2], [162, 22, 2.2], [112, 56, 2.2], [106, 48, 1.8]], 1.2);
    } });

  /* ================= STARFISH (original; every bead kept inside the arm) ================= */
  P.fix("starfish", { name: "Starfish", note: "A large starfish with beaded arms, two small ones, and ripples in the sand.",
    draw(A) {
      const { ctx } = A;
      const sf = (cx, cy, R, rot, dots) => {
        const pts = [];
        for (let k = 0; k < 10; k++) { const a = rot + k * PI / 5 - PI / 2, r = k % 2 ? R * 0.36 : R; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
        const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        ctx.fillStyle = A.bg; ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(1.6); ctx.beginPath();
        const poly = [];
        const m01 = mid(pts[0], pts[1]); ctx.moveTo(m01[0], m01[1]); let cur = m01;
        const quad = (c, e) => { ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]); for (let t = 0.05; t <= 1.0001; t += 0.05) { const u = 1 - t; poly.push([u * u * cur[0] + 2 * u * t * c[0] + t * t * e[0], u * u * cur[1] + 2 * u * t * c[1] + t * t * e[1]]); } cur = e; };
        for (let i = 1; i < 10; i++) quad(pts[i], mid(pts[i], pts[(i + 1) % 10]));
        quad(pts[0], m01);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = A.ink;
        if (!dots) return;
        const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
        const room = (x, y) => { if (!inside(x, y)) return -1; let m = 1e9; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); if (d < m) m = d; } return m; };
        for (let k = 0; k < 5; k++) {
          const a = rot + k * TAU / 5 - PI / 2, ca = Math.cos(a), sa = Math.sin(a);
          let e = 0.86; while (e > 0.3 && room(cx + ca * R * e, cy + sa * R * e) < 3.4) e -= 0.01;
          ctx.lineWidth = A.lw(0.8); ctx.strokeStyle = A.ink; seg(ctx, cx + ca * R * 0.2, cy + sa * R * 0.2, cx + ca * R * e, cy + sa * R * e);
          for (let q = 0; q < 8; q++) {
            const t = 0.18 + q * 0.1, r = R * t, px = cx + ca * r, py = cy + sa * r, rd = 2.2 - q * 0.17;
            if (t > e + 0.03) continue;
            const rm = room(px, py);
            const rr = Math.min(rd, rm - 2.4); if (rr < 0.9) continue;
            ctx.lineWidth = A.lw(0.8); circ(ctx, px, py, rr); ctx.stroke();
            for (const s of [-1, 1]) {
              const o0 = (R * 0.08) * (1 - t * 0.6) * 2.4;
              const sx = -sa * s, sy = ca * s;
              let o = o0; while (o > 0 && room(px + sx * o, py + sy * o) < 3.2) o -= 0.3;
              if (o < rr + 3.0) continue;
              circ(ctx, px + sx * o, py + sy * o, 1.0); ctx.stroke();
            }
          }
          circ(ctx, cx, cy, R * 0.1); ctx.stroke();
        }
      };
      ctx.strokeStyle = A.ink; ctx.lineWidth = A.lw(0.8);
      for (let k = 0; k < 14; k++) { ctx.beginPath(); for (let x = -2; x <= 202; x += 2) { const y = 10 + k * 14 + 2.5 * Math.sin(x * 0.05 + k * 2); x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
      sf(160, 44, 24, 0.4, false); sf(38, 164, 26, -0.3, false); sf(98, 104, 76, 0.1, true);
    } });
})(typeof window !== "undefined" ? window : globalThis);

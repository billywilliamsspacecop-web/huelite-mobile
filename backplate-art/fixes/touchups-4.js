/* Fourth touch-up file (Space), so artists never edit the same file. Runs after touchups-3.js. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;
  const grab = (id) => P.designs.find((d) => d.id === id).draw;
  const origGalaxy = grab("galaxy");
  const fillDot = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const plusMark = (ctx, A, x, y, s) => { ctx.lineWidth = A.lw(1.3); ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke(); };

  /* Galaxy: keep the original spiral, add two small companion galaxies and a wider star field */
  P.fix("galaxy", {
    draw(A) {
      const real = A.ctx, TAU2 = Math.PI * 2;
      const comps = [[34, 32, 15], [170, 170, 13], [172, 30, 9]];
      const items = []; let cur = null;
      const PATHM = ["moveTo", "lineTo", "arc", "ellipse", "rect", "closePath", "bezierCurveTo", "quadraticCurveTo"];
      const grow = (g, x, y, r) => { g.x0 = Math.min(g.x0, x - r); g.x1 = Math.max(g.x1, x + r); g.y0 = Math.min(g.y0, y - r); g.y1 = Math.max(g.y1, y + r); };
      const rec = new Proxy(real, {
        get(t, k) {
          const v = t[k];
          if (typeof v !== "function") return v;
          return (...a) => {
            if (k === "beginPath") { cur = { type: "g", ops: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, arc: false, bigArc: false, lines: false, fill: false }; cur.ops.push([k, a]); items.push(cur); return; }
            if (cur && PATHM.includes(k)) {
              cur.ops.push([k, a]);
              if (k === "arc" || k === "ellipse") { cur.arc = true; if (a[2] > 3.4) cur.bigArc = true; grow(cur, a[0], a[1], a[2]); }
              else if (k === "moveTo" || k === "lineTo") { cur.lines = true; grow(cur, a[0], a[1], 0.7); }
              return;
            }
            if (cur && (k === "fill" || k === "stroke")) { cur.ops.push([k, a]); if (k === "fill") cur.fill = true; return; }
            items.push({ type: "s", k, a });
          };
        },
        set(t, k, v) { items.push({ type: "p", k, v }); return true; }
      });
      origGalaxy(Object.assign({}, A, { ctx: rec }));
      // decide which marks survive: 8 mm from the plate edge, clear of the companions, stars 5 mm clear of everything
      const inside = (g) => g.x0 >= 8 && g.x1 <= 192 && g.y0 >= 8 && g.y1 <= 192 && comps.every(([x, y, r]) => Math.hypot((g.x0 + g.x1) / 2 - x, (g.y0 + g.y1) / 2 - y) > r + 10);
      const gap = (a, b) => Math.hypot(Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), Math.max(a.y0 - b.y1, b.y0 - a.y1, 0));
      const isDot = (g) => g.arc && g.fill && !g.bigArc && !g.lines, isStar = (g) => g.lines && !g.arc;
      const keep = new Set(), dots = [], stars = [];
      for (const g of items) if (g.type === "g") {
        if (isDot(g)) {
          const dx = (g.x0 + g.x1) / 2, dy = (g.y0 + g.y1) / 2, dr = (g.x1 - g.x0) / 2, dd = Math.hypot(dx - 100, dy - 100);
          const ringOk = dd <= 6 - dr - 1.5 || dd >= 11 + dr + 1.5;
          const clear = dots.every((o) => Math.hypot((o.x0 + o.x1) / 2 - dx, (o.y0 + o.y1) / 2 - dy) >= Math.max(2.6, dr + (o.x1 - o.x0) / 2 + 1.2));
          if (inside(g) && ringOk && clear) { keep.add(g); dots.push(g); }
        }
        else if (!isStar(g)) keep.add(g);
      }
      const place = (g) => { if (!inside(g)) return false; if (dots.some((d) => gap(d, g) < 5) || stars.some((s) => gap(s, g) < 5)) return false; stars.push(g); return true; };
      for (const g of items) if (g.type === "g" && isStar(g) && place(g)) keep.add(g);
      for (const it of items) {
        if (it.type === "p") real[it.k] = it.v;
        else if (it.type === "s") real[it.k](...it.a);
        else if (keep.has(it)) for (const [k, a] of it.ops) real[k](...a);
      }
      const ctx = real;
      ctx.save();
      const small = (x, y, rot, rx) => {
        ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillStyle = A.bg; ctx.beginPath(); ctx.ellipse(0, 0, rx + 5, rx * 0.42 + 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.ink;
        ctx.lineWidth = A.lw(1.2);
        ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * 0.42, 0, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.55, rx * 0.2, 0, 0, TAU); ctx.stroke();
        fillDot(ctx, 0, 0, 2); ctx.rotate(-rot); ctx.translate(-x, -y);
      };
      comps.forEach(([x, y, r], i) => small(x, y, [-0.5, 0.45, 0.9][i], r));
      // extra stars, each added only if it clears every other mark
      const pts = [[14, 96], [60, 14], [96, 14], [128, 14], [186, 70], [186, 120], [16, 140], [70, 186], [120, 186], [148, 180], [14, 60], [186, 98], [52, 56], [150, 56], [46, 170], [186, 150], [100, 188]];
      ctx.fillStyle = A.ink;
      pts.forEach((p, i) => {
        const s = i % 4 === 0, r = s ? 3.6 : (i % 3 ? 1.5 : 2.1);
        const g = { x0: p[0] - r, x1: p[0] + r, y0: p[1] - r, y1: p[1] + r };
        if (!inside(g)) return;
        const all = dots.concat(stars);
        if (all.some((o) => gap(o, g) < (s ? 5 : 4))) return;
        (s ? stars : dots).push(g);
        if (s) plusMark(ctx, A, p[0], p[1], 3); else fillDot(ctx, p[0], p[1], r);
      });
      ctx.restore();
    } });

  /* Comets: one big and one smaller comet, original style (ring head, tapered line tail) */
  P.fix("comets", {
    draw(A) {
      const { ctx } = A, ang = Math.PI * 0.78, ca = Math.cos(ang), sa = Math.sin(ang);
      const comet = (x, y, r, L, n, sp) => {
        ctx.fillStyle = A.bg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = A.ink; ctx.lineWidth = A.lw(1.8); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, TAU); ctx.fill();
        for (let i = 0; i < n; i++) {
          const c = (n - 1) / 2, o = (i - c) * sp, px = Math.cos(ang + Math.PI / 2) * o, py = Math.sin(ang + Math.PI / 2) * o;
          const l = L * (1 - Math.abs(i - c) / (n / 2 + 0.6));
          ctx.lineWidth = A.lw(i === c ? 1.8 : 1.2); ctx.beginPath();
          ctx.moveTo(x + px + ca * r, y + py + sa * r); ctx.lineTo(x + px + ca * (r + l), y + py + sa * (r + l)); ctx.stroke();
        }
      };
      comet(150, 48, 9, 112, 5, 5.4);
      comet(176, 134, 5.5, 52, 5, 3.6);
      const pts = [[30, 28], [70, 20], [20, 90], [110, 24], [24, 140], [80, 160], [150, 188], [190, 100], [50, 186], [104, 130], [120, 178], [188, 186], [14, 56]];
      pts.forEach((p, i) => { if (i % 3 === 0) plusMark(ctx, A, p[0], p[1], 3.5); else fillDot(ctx, p[0], p[1], i % 2 ? 1.5 : 2.1); });
    } });
})(typeof window !== "undefined" ? window : globalThis);

/* Redrawn designs, set 2 (PBArt.fix calls). Woodland, Music, Geometry. */
(function (root) {
  const P = root.PBArt;
  const TAU = Math.PI * 2;
  const pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  function poly(ctx, pts, close) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (close) ctx.closePath();
  }
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
  // lens/leaf petal along local +x from r0 to r1 with half width hw, rotated by ang about (cx,cy)
  function petal(ctx, cx, cy, ang, r0, r1, hw) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    const L = r1 - r0;
    ctx.beginPath(); ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + L * 0.2, hw * 1.45, r0 + L * 0.7, hw * 1.05, r1, 0);
    ctx.bezierCurveTo(r0 + L * 0.7, -hw * 1.05, r0 + L * 0.2, -hw * 1.45, r0, 0);
    ctx.closePath(); ctx.stroke(); ctx.restore();
  }


  // Catmull-Rom spline through pts, appended to the current path (no beginPath)
  function spline(ctx, pts, closed, tens) {
    const t = tens == null ? 0.5 : tens, n = pts.length;
    const g = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    ctx.moveTo(pts[0][0], pts[0][1]);
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t / 3 * 2 * 0.5 * 1.0, p1[1] + (p2[1] - p0[1]) * t / 3 * 2 * 0.5, p2[0] - (p3[0] - p1[0]) * t / 3 * 2 * 0.5, p2[1] - (p3[1] - p1[1]) * t / 3 * 2 * 0.5, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r); ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
  }

  // ===================== GEOMETRY =====================
  P.fix("metatron", {
    name: "Metatron's cube",
    note: "Thirteen circles joined by every line, all in one even weight.",
    draw(A) {
      const { ctx } = A; const d = 29, r = 8.5;
      const c = [[100, 100]];
      for (let i = 0; i < 6; i++) c.push(pol(100, 100, d, -Math.PI / 2 + i * TAU / 6));
      for (let i = 0; i < 6; i++) c.push(pol(100, 100, 2 * d, -Math.PI / 2 + i * TAU / 6));
      ctx.lineWidth = A.lw(1.1);
      circ(ctx, 100, 100, 2 * d + r + 9); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, 200, 200);
      c.forEach((p) => { ctx.moveTo(p[0] + r + 1.6, p[1]); ctx.arc(p[0], p[1], r + 1.6, 0, TAU); });
      ctx.clip("evenodd");
      ctx.lineWidth = A.lw(1.0);
      ctx.beginPath();
      const seg = (i, j) => { ctx.moveTo(c[i][0], c[i][1]); ctx.lineTo(c[j][0], c[j][1]); };
      for (let i = 0; i < 6; i++) { seg(0, 1 + i); seg(1 + i, 7 + i); seg(1 + i, 1 + (i + 1) % 6); seg(7 + i, 7 + (i + 1) % 6); seg(7 + i, 7 + (i + 2) % 6); seg(1 + i, 1 + (i + 2) % 6); }
      ctx.stroke();
      ctx.restore();
      ctx.lineWidth = A.lw(1.4);
      c.forEach((p) => { circ(ctx, p[0], p[1], r); ctx.stroke(); });
    },
  });

  P.fix("cubes", {
    name: "Tumbling blocks",
    note: "A hexagonal cluster of whole cubes, one face hatched.",
    draw(A) {
      const { ctx } = A; const s = 18.5, w = Math.sqrt(3) * s;
      const cells = [];
      for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) cells.push([100 + w * (q + r / 2), 100 + 1.5 * s * r]);
      ctx.lineWidth = A.lw(1.3);
      cells.forEach(([x, y]) => {
        const v = []; for (let i = 0; i < 6; i++) v.push(pol(x, y, s, -Math.PI / 2 + i * TAU / 6));
        poly(ctx, v, true); ctx.stroke();
        ctx.beginPath(); [0, 2, 4].forEach((i) => { ctx.moveTo(x, y); ctx.lineTo(v[i][0], v[i][1]); }); ctx.stroke();
      });
      // hatch the left face: rhombus centre, v4(lower-left? ) -> vertices x,y ; v3 ; v4 ; v5 area
      ctx.lineWidth = A.lw(0.95);
      cells.forEach(([x, y]) => {
        const v = []; for (let i = 0; i < 6; i++) v.push(pol(x, y, s, -Math.PI / 2 + i * TAU / 6));
        // face with corners centre, v4, v5, v0 (top-left rhombus uses v4? use left face: c, v4, v5, v0)
        const a = v[4], b = v[5], m = v[0];
        const n = 8;
        ctx.beginPath();
        for (let k = 1; k < n; k++) {
          const t = k / n;
          // lines parallel to c->v4 edge: from point on c->v0 to point on v5... face = c,v4,v5,v0
          const p1 = [x + (m[0] - x) * t, y + (m[1] - y) * t];
          const p2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]);
        }
        ctx.stroke();
      });
    },
  });

  P.fix("spiro", {
    name: "Spirograph",
    note: "A hypotrochoid rosette with an open centre.",
    draw(A) {
      const { ctx } = A;
      const R = 96, rr = R * 4 / 11, dd = rr * 0.8, N = 6000;
      [[1, 0, 1.2], [0.31, Math.PI / 11, 1.0]].forEach(([sc, rot, w]) => {
        ctx.lineWidth = A.lw(w);
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * TAU * 4, k = (R - rr) / rr;
          const x = ((R - rr) * Math.cos(t) + dd * Math.cos(k * t)) * sc;
          const y = ((R - rr) * Math.sin(t) - dd * Math.sin(k * t)) * sc;
          const px = 100 + x * Math.cos(rot) - y * Math.sin(rot), py = 100 + x * Math.sin(rot) + y * Math.cos(rot);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      });
    },
  });

  P.fix("hexcells", {
    name: "Honeycomb",
    note: "A regular hexagonal honeycomb of 37 cells, each with an inner cell.",
    draw(A) {
      const { ctx } = A; const s = 13.2, w = Math.sqrt(3) * s;
      const cells = [];
      for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) if (Math.abs(q + r) <= 3) cells.push([q, r, 100 + w * (q + r / 2), 100 + 1.5 * s * r]);
      const hex = (x, y, rad) => { const v = []; for (let i = 0; i < 6; i++) v.push(pol(x, y, rad, -Math.PI / 2 + i * TAU / 6)); poly(ctx, v, true); };
      ctx.lineWidth = A.lw(1.5);
      cells.forEach(([q, r, x, y]) => { hex(x, y, s); ctx.stroke(); });
      ctx.lineWidth = A.lw(1.0);
      cells.forEach(([q, r, x, y]) => {
        if (q === 0 && r === 0) { hex(x, y, s * 0.55); ctx.fill(); } else { hex(x, y, s * 0.52); ctx.stroke(); }
      });
    },
  });

  P.fix("truchet-geometry", {
    name: "Truchet tiles",
    note: "Quarter-circle Truchet tiling on whole tiles inside a square frame.",
    draw(A) {
      const { ctx } = A; const n = 6, t = 28, x0 = 100 - n * t / 2, y0 = 100 - n * t / 2, h = t / 2;
      ctx.lineWidth = A.lw(1.7);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = x0 + i * t, y = y0 + j * t, f = A.rng() < 0.5;
        ctx.beginPath();
        if (f) { ctx.moveTo(x + h, y); ctx.arc(x, y, h, 0, Math.PI / 2); ctx.moveTo(x + t - h, y + t); ctx.arc(x + t, y + t, h, Math.PI, Math.PI * 1.5); }
        else { ctx.moveTo(x + t - h, y); ctx.arc(x + t, y, h, Math.PI, Math.PI / 2, true); ctx.moveTo(x + h, y + t); ctx.arc(x, y + t, h, 0, -Math.PI / 2, true); }
        ctx.stroke();
      }
      ctx.lineWidth = A.lw(2.2);
      ctx.beginPath(); ctx.rect(x0, y0, n * t, n * t); ctx.stroke();
    },
  });

  P.fix("star8", {
    name: "Eight-point stars",
    note: "A three-by-three grid of eight-pointed stars in single-line cells.",
    draw(A) {
      const { ctx } = A; const c = 54, x0 = 100 - 1.5 * c;
      ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.rect(x0, x0, 3 * c, 3 * c);
      for (let i = 1; i < 3; i++) { ctx.moveTo(x0 + i * c, x0); ctx.lineTo(x0 + i * c, x0 + 3 * c); ctx.moveTo(x0, x0 + i * c); ctx.lineTo(x0 + 3 * c, x0 + i * c); }
      ctx.stroke();
      ctx.lineWidth = A.lw(1.3);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const cx = x0 + (i + 0.5) * c, cy = x0 + (j + 0.5) * c, v = [];
        for (let k = 0; k < 16; k++) v.push(pol(cx, cy, k % 2 ? 11.5 : 21, -Math.PI / 2 + k * TAU / 16));
        poly(ctx, v, true); ctx.stroke();
        circ(ctx, cx, cy, 4.6); ctx.stroke();
      }
    },
  });

  P.fix("polyspin", {
    name: "Pinwheel squares",
    note: "Four quadrants of nested rotating squares, spiralling in opposite directions.",
    draw(A) {
      const { ctx } = A; const q = 80, x0 = 20;
      ctx.lineWidth = A.lw(1.2);
      ctx.beginPath(); ctx.rect(x0, x0, 2 * q, 2 * q); ctx.moveTo(100, x0); ctx.lineTo(100, x0 + 2 * q); ctx.moveTo(x0, 100); ctx.lineTo(x0 + 2 * q, 100); ctx.stroke();
      ctx.lineWidth = A.lw(1.0);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const dir = (a + b) % 2 ? -1 : 1, f = 0.33 * dir;
        let pts = [[x0 + a * q, x0 + b * q], [x0 + (a + 1) * q, x0 + b * q], [x0 + (a + 1) * q, x0 + (b + 1) * q], [x0 + a * q, x0 + (b + 1) * q]];
        let side = q;
        for (let it = 0; it < 12 && side > 36; it++) {
          const nxt = pts.map((p, i) => { const n2 = pts[(i + 1) % 4]; const tt = f > 0 ? f : 1 + f; return [p[0] + (n2[0] - p[0]) * tt, p[1] + (n2[1] - p[1]) * tt]; });
          poly(ctx, nxt, true); ctx.stroke();
          pts = nxt; side = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
        }
      }
    },
  });

  P.fix("moire", {
    name: "Moire rings",
    note: "Two sets of concentric rings, offset, inside a circular frame.",
    draw(A) {
      const { ctx } = A; const sp = 8, off = 15;
      ctx.lineWidth = A.lw(1.2);
      [-1, 1].forEach((sgn) => {
        const cx = 100 + sgn * off;
        for (let r = sp; r <= 72; r += sp) { circ(ctx, cx, 100, r); ctx.stroke(); }
      });
    },
  });

  P.fix("mandala", {
    name: "Petal mandala",
    note: "Three rings of lens petals with a centre disc and a double border.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(1.3);
      circ(ctx, 100, 100, 6); ctx.fill();
      for (let k = 0; k < 12; k++) petal(ctx, 100, 100, k * TAU / 12, 14, 37, 6.2);
      for (let k = 0; k < 12; k++) petal(ctx, 100, 100, (k + 0.5) * TAU / 12, 40, 64, 8.5);
      for (let k = 0; k < 24; k++) petal(ctx, 100, 100, (k + 0.5) * TAU / 24, 67, 83, 4.4);
      ctx.lineWidth = A.lw(1.6); circ(ctx, 100, 100, 87); ctx.stroke();
      ctx.lineWidth = A.lw(1.0); circ(ctx, 100, 100, 91); ctx.stroke();
    },
  });

  // @@MUSIC
  function noteHead(ctx, x, y, filled) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.38); ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 3.3, 0, 0, TAU);
    if (filled) ctx.fill(); else ctx.stroke(); ctx.restore();
  }
  // quarter note, head at (x,y); stem up (default) or down
  function quarter(A, x, y, up) {
    const { ctx } = A;
    noteHead(ctx, x, y, true);
    ctx.lineWidth = A.lw(1.2);
    if (up) line(ctx, x + 4.3, y - 0.9, x + 4.3, y - 19); else line(ctx, x - 4.3, y + 0.9, x - 4.3, y + 19);
    ctx.stroke();
  }
  function staffLines(A, x1, x2, y0, gap) {
    const { ctx } = A; ctx.lineWidth = A.lw(1.0); ctx.beginPath();
    for (let i = 0; i < 5; i++) { ctx.moveTo(x1, y0 + i * gap); ctx.lineTo(x2, y0 + i * gap); }
    ctx.stroke();
  }
  // treble clef in staff units: u = staff gap, top line at (x, y0) ; clef stem x near x
  function trebleClef(A, x, y0, u) {
    const { ctx } = A;
    ctx.save(); ctx.translate(x, y0); ctx.scale(u, u);
    ctx.lineWidth = A.lw(1.5) / u;
    const pts = [[-0.8, 4.7], [-0.2, 5.3], [0.5, 4.8], [0.4, 3.6], [0.3, 2.0], [0.2, 0.4], [0.25, -0.9], [0.7, -1.8], [1.1, -1.0], [0.8, 0.2], [0.0, 1.1], [-0.9, 2.0], [-1.0, 3.2], [-0.2, 3.9], [0.8, 3.5], [1.1, 2.5], [0.5, 1.8], [-0.1, 2.2], [-0.1, 2.8]];
    ctx.beginPath(); spline(ctx, pts, false); ctx.stroke();
    ctx.restore();
  }

  P.fix("piano", {
    name: "Piano",
    note: "A twelve-key keyboard in its case, with a short staff of notes above.",
    draw(A) {
      const { ctx } = A;
      staffLines(A, 28, 172, 26, 6);
      [0, 2, 4, 6, 8, 6, 4].forEach((k, i) => quarter(A, 44 + i * 20, 56 - k * 3, k < 4));
      ctx.lineWidth = A.lw(1.8); rrect(ctx, 14, 84, 172, 100, 5); ctx.stroke();
      const x0 = 22, kw = 13, y0 = 96, y1 = 176;
      ctx.lineWidth = A.lw(1.2);
      ctx.beginPath(); ctx.rect(x0, y0, 12 * kw, y1 - y0); ctx.stroke();
      const blacks = [0, 1, 3, 4, 5, 7, 8, 10];
      ctx.beginPath();
      for (let i = 1; i < 12; i++) { ctx.moveTo(x0 + i * kw, blacks.includes(i - 1) ? y0 + 44 : y0); ctx.lineTo(x0 + i * kw, y1); }
      ctx.stroke();
      blacks.forEach((i) => { ctx.beginPath(); ctx.rect(x0 + (i + 1) * kw - 4, y0, 8, 44); ctx.fill(); });
    },
  });

  P.fix("guitar", {
    name: "Acoustic guitar",
    note: "A full acoustic guitar tilted across the canvas, six strings from bridge to headstock.",
    draw(A) {
      const { ctx } = A;
      ctx.save(); ctx.translate(100, 100); ctx.rotate(-Math.PI / 4); ctx.scale(1.08, 1.08); ctx.translate(-16, 0);
      // local: x along length (neg = body end), y across
      const halfBody = () => {
        ctx.moveTo(26, 11); ctx.bezierCurveTo(26, 20, 16, 26, 4, 26);
        ctx.bezierCurveTo(-4.8, 26, -9.2, 23, -18, 23);
        ctx.bezierCurveTo(-29.2, 23, -34.8, 33, -46, 33);
        ctx.bezierCurveTo(-64.8, 33, -80, 18.2, -80, 0);
      };
      ctx.lineWidth = A.lw(1.8); ctx.beginPath(); halfBody(); ctx.stroke();
      ctx.save(); ctx.scale(1, -1); ctx.beginPath(); halfBody(); ctx.stroke(); ctx.restore();
      // neck and a larger headstock
      ctx.lineWidth = A.lw(1.5);
      line(ctx, 26, 11, 88, 9.5); ctx.stroke(); line(ctx, 26, -11, 88, -9.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(88, 9.5); ctx.lineTo(90, 15); ctx.lineTo(112, 15); ctx.lineTo(112, -15); ctx.lineTo(90, -15); ctx.lineTo(88, -9.5); ctx.stroke();
      [[94, 9], [105, 9], [94, -9], [105, -9]].forEach(([x, y]) => { circ(ctx, x, y, 3.3); ctx.stroke(); });
      // nut and five frets
      ctx.lineWidth = A.lw(1.2); ctx.beginPath();
      [88, 76, 63, 49, 37].forEach((x) => { const hw = 11 - (x - 26) * 1.5 / 62; ctx.moveTo(x, -hw); ctx.lineTo(x, hw); });
      ctx.stroke();
      // sound hole with a ring
      ctx.lineWidth = A.lw(1.5); circ(ctx, -2, 0, 10.5); ctx.stroke();
      ctx.lineWidth = A.lw(1.0); circ(ctx, -2, 0, 15.5); ctx.stroke();
      // bridge and five strings, kept clear of the sound-hole rings
      ctx.lineWidth = A.lw(1.5); ctx.beginPath(); ctx.rect(-50, -14, 5, 28); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.rect(-100, -60, 220, 120); ctx.moveTo(-2 + 18, 0); ctx.arc(-2, 0, 18, 0, TAU);
      ctx.clip("evenodd");
      ctx.lineWidth = A.lw(0.9); ctx.beginPath();
      for (let i = 0; i < 5; i++) { ctx.moveTo(-47.5, -10 + i * 5); ctx.lineTo(88, -7.5 + i * 3.75); }
      ctx.stroke(); ctx.restore();
      ctx.restore();
    },
  });


  P.fix("vinyl", {
    name: "Vinyl record",
    note: "A record with evenly spaced grooves, a label, and a tonearm resting beside it.",
    draw(A) {
      const { ctx } = A; const cx = 78, cy = 110;
      ctx.lineWidth = A.lw(2.0); circ(ctx, cx, cy, 72); ctx.stroke();
      ctx.lineWidth = A.lw(1.0);
      [64, 55, 46, 37].forEach((r) => { circ(ctx, cx, cy, r); ctx.stroke(); });
      ctx.lineWidth = A.lw(1.5); circ(ctx, cx, cy, 27); ctx.stroke();
      circ(ctx, cx, cy, 4.5); ctx.stroke();
      ctx.lineWidth = A.lw(1.0); circ(ctx, cx, cy, 20); ctx.stroke();
      // two small gloss arcs between grooves
      ctx.lineWidth = A.lw(1.6); ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(cx, cy, 59.5, -2.5, -1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 59.5, 0.64, 1.24); ctx.stroke();
      // tonearm: pivot base, arm with an elbow, headshell
      const px = 172, py = 38;
      ctx.lineWidth = A.lw(1.6); circ(ctx, px, py, 11); ctx.stroke();
      ctx.lineWidth = A.lw(1.0); circ(ctx, px, py, 5.5); ctx.stroke();
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(px - 3, py + 10); ctx.lineTo(px - 3, py + 62); ctx.lineTo(px - 9, py + 90); ctx.stroke();
      ctx.save(); ctx.translate(px - 9, py + 90); ctx.rotate(0.2);
      ctx.beginPath(); ctx.rect(-5, 0, 10, 15); ctx.stroke(); ctx.restore();
    },
  });

  P.fix("staff", {
    name: "Sheet music",
    note: "Three staves with treble clefs, bar lines and a deliberate run of notes.",
    draw(A) {
      const { ctx } = A; const u = 6.5, x1 = 16, x2 = 184;
      const rows = [34, 88, 142];
      const seqs = [
        [[48, 6], [64, 4], [80, 2], [96, 0], [124, 2], [140, 4], [156, 6], [170, 8]],
        [[48, 4], [64, 4], [80, 7], [96, 7], [124, 5], [140, 5], [156, 2], [170, 2]],
        [[48, 8], [64, 6], [80, 4], [96, 2], [124, 4], [140, 6], [156, 8], [170, 9]],
      ];
      rows.forEach((y0, ri) => {
        staffLines(A, x1, x2, y0, u);
        ctx.lineWidth = A.lw(1.2); line(ctx, x1, y0, x1, y0 + 4 * u); ctx.stroke();
        line(ctx, x2, y0, x2, y0 + 4 * u); ctx.stroke();
        line(ctx, 112, y0, 112, y0 + 4 * u); ctx.stroke();
        trebleClef(A, 26, y0, u);
        seqs[ri].forEach(([x, k]) => { const y = y0 + 4 * u - k * u / 2; quarter(A, x, y, k < 5); });
      });
    },
  });


  P.fix("wave", {
    name: "Sound wave",
    note: "An audio waveform of rounded bars with a playhead.",
    draw(A) {
      const { ctx } = A; const n = 29, gap = 6, x0 = 100 - (n - 1) / 2 * gap, cy = 108, play = 17;
      ctx.lineWidth = A.lw(2.6); ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (i === play) continue;
        const t = i / (n - 1);
        const e = Math.sin(Math.PI * t) ** 0.8;
        const h = 6 + 62 * e * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37 + 1)));
        const x = x0 + i * gap; ctx.moveTo(x, cy - h); ctx.lineTo(x, cy + h);
      }
      ctx.stroke();
      const px = x0 + play * gap;
      ctx.lineWidth = A.lw(1.3); line(ctx, px, 30, px, 186); ctx.stroke();
      circ(ctx, px, 24, 5.5); ctx.stroke();
    },
  });

  P.fix("phones", {
    name: "Headphones",
    note: "Symmetric over-ear headphones with a headband and a tidy cable ending in a jack.",
    draw(A) {
      const { ctx } = A; const lx = 41, rx = 159, cy = 122;
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.ellipse(100, 94, 58, 64, 0, Math.PI, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(100, 96.5, 52, 58.5, 0, Math.PI, TAU); ctx.stroke();
      [lx, rx].forEach((x) => {
        ctx.lineWidth = A.lw(1.8); ell(ctx, x, cy, 17, 28); ctx.stroke();
        ctx.lineWidth = A.lw(1.3); ell(ctx, x, cy, 9, 19); ctx.stroke();
      });
      ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.moveTo(lx, cy + 28); ctx.bezierCurveTo(lx, 172, 62, 178, 90, 178); ctx.lineTo(128, 178); ctx.stroke();
      ctx.lineWidth = A.lw(1.4); rrect(ctx, 128, 172, 22, 12, 3); ctx.stroke();
      line(ctx, 150, 178, 160, 178); ctx.stroke();
    },
  });


  // drum helper: front-ish side view of a drum, top ellipse at (x,y), width w, body height h
  function drum(A, x, y, w, h, lugs) {
    const { ctx } = A; const rx = w / 2, ry = w * 0.12;
    ctx.lineWidth = A.lw(1.7);
    ell(ctx, x, y, rx, ry); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.lineTo(x - rx, y + h); ctx.ellipse(x, y + h, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(x + rx, y); ctx.stroke();
    ctx.lineWidth = A.lw(1.1); ctx.beginPath();
    for (let i = 0; i < lugs; i++) { const lxp = x - rx + 8 + i * (w - 16) / (lugs - 1), dy = ry * Math.sqrt(1 - ((lxp - x) / rx) ** 2); ctx.moveTo(lxp, y + dy + 4); ctx.lineTo(lxp, y + h + dy - 4); }
    ctx.stroke();
  }
  function cymbal(A, x, y, rx) {
    const { ctx } = A; ctx.lineWidth = A.lw(1.6); ell(ctx, x, y, rx, rx * 0.17); ctx.stroke();
    ctx.lineWidth = A.lw(1.2); ell(ctx, x, y - 0.5, rx * 0.2, rx * 0.06); ctx.stroke();
  }
  function tripod(A, x, y) {
    const { ctx } = A; ctx.lineWidth = A.lw(1.5);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 13, y + 11); ctx.moveTo(x, y); ctx.lineTo(x + 13, y + 11); ctx.moveTo(x, y); ctx.lineTo(x, y + 11); ctx.stroke();
  }

  P.fix("drums", {
    name: "Drum kit",
    note: "Kick, snare, two toms, hi-hat and crash, all separate with stands clear of the drums.",
    draw(A) {
      const { ctx } = A;
      // kick drum, front face
      ctx.lineWidth = A.lw(2.0); circ(ctx, 114, 134, 38); ctx.stroke();
      ctx.lineWidth = A.lw(1.2); circ(ctx, 114, 134, 29); ctx.stroke();
      circ(ctx, 114, 134, 5); ctx.fill();
      // toms on a post above the kick
      drum(A, 92, 62, 34, 20, 3); drum(A, 136, 62, 34, 20, 3);
      ctx.lineWidth = A.lw(1.6); line(ctx, 114, 76, 114, 96); ctx.stroke();
      line(ctx, 109, 72, 119, 72); ctx.stroke();
      // snare, left
      drum(A, 52, 118, 42, 22, 4);
      ctx.lineWidth = A.lw(1.5); line(ctx, 44, 147, 40, 172); ctx.stroke(); line(ctx, 62, 147, 70, 172); ctx.stroke();
      // hi-hat far left
      cymbal(A, 19, 78, 12); cymbal(A, 19, 84, 12);
      ctx.lineWidth = A.lw(1.5); line(ctx, 19, 88, 19, 164); ctx.stroke(); tripod(A, 19, 164);
      // crash right
      cymbal(A, 174, 44, 16);
      ctx.lineWidth = A.lw(1.5); line(ctx, 174, 48, 174, 164); ctx.stroke(); tripod(A, 174, 164);
    },
  });

  P.fix("metro", {
    name: "Metronome",
    note: "A pyramid metronome with a window, a swinging pendulum with a sliding weight, and a base.",
    draw(A) {
      const { ctx } = A; const tilt = 0.04, pivX = 100, pivY = 150;
      const rodAt = (y) => pivX + (pivY - y) * Math.tan(tilt);
      ctx.lineWidth = A.lw(1.9);
      const ty = 40, rx1 = rodAt(ty);
      ctx.beginPath(); ctx.moveTo(rx1 - 6, ty); ctx.lineTo(74, ty); ctx.lineTo(38, 168); ctx.lineTo(162, 168); ctx.lineTo(126, ty); ctx.lineTo(rx1 + 6, ty); ctx.stroke();
      rrect(ctx, 30, 168, 140, 14, 4); ctx.stroke();
      // window with a gap at the top for the rod
      const wy = 58, rx2 = rodAt(wy), wl = (y) => 82 - (y - wy) * 24 / 98, wr = (y) => 118 + (y - wy) * 24 / 98;
      ctx.lineWidth = A.lw(1.2);
      ctx.beginPath(); ctx.moveTo(rx2 - 5.5, wy); ctx.lineTo(wl(wy), wy); ctx.lineTo(wl(156), 156); ctx.lineTo(wr(156), 156); ctx.lineTo(wr(wy), wy); ctx.lineTo(rx2 + 5.5, wy); ctx.stroke();
      // scale ticks inside the window, left side
      ctx.beginPath();
      [78, 98, 118, 138].forEach((y) => { ctx.moveTo(wl(y) + 4, y); ctx.lineTo(wl(y) + 12, y); });
      ctx.stroke();
      // pendulum
      ctx.lineWidth = A.lw(1.8); ctx.beginPath(); ctx.moveTo(pivX + 5.4 * Math.sin(tilt), pivY - 5.4); ctx.lineTo(rodAt(20), 20); ctx.stroke();
      circ(ctx, pivX, pivY, 5.5); ctx.stroke();
      ctx.save(); ctx.translate(rodAt(96), 96); ctx.rotate(tilt);
      ctx.beginPath(); ctx.moveTo(-5.5, -9); ctx.lineTo(5.5, -9); ctx.lineTo(9, 9); ctx.lineTo(-9, 9); ctx.closePath(); ctx.stroke(); ctx.restore();
    },
  });


  // ===================== WOODLAND =====================
  // Tiered pine outline: tip at (x, baseY-h), widest tier width w, trunk at the bottom.
  function pine(ctx, x, baseY, h, w) {
    const top = baseY - h, bot = baseY - 0.15 * h, R = bot - top;
    const tb = [0.40, 0.68, 1.0], hw = [0.30 * w, 0.42 * w, 0.5 * w];
    const notch = [0.12 * w, 0.2 * w];
    const tw = 0.075 * w + 0.5;
    const right = [[x, top]];
    for (let i = 0; i < 3; i++) {
      right.push([x + hw[i], top + tb[i] * R]);
      if (i < 2) right.push([x + notch[i], top + tb[i] * R]);
    }
    right.push([x + tw, bot]); right.push([x + tw, baseY]);
    const left = right.slice(1).reverse().map(([px, py]) => [2 * x - px, py]);
    ctx.beginPath();
    const pts = right.concat(left);
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath(); ctx.stroke();
  }
  // lobed oak leaf along +x from (0,0) to (L,0), outline sampled smoothly
  function oakLeafPath(ctx, L, W) {
    const N = 90, top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const hw = W * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.7) * (0.5 + 0.5 * Math.abs(Math.sin(3 * Math.PI * s + 0.25)));
      top.push([s * L, -hw]); bot.push([s * L, hw]);
    }
    ctx.beginPath();
    top.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    bot.reverse().forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.closePath();
  }
  function oakLeaf(A, x, y, ang, L, W) {
    const { ctx } = A;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.lineWidth = A.lw(1.5); oakLeafPath(ctx, L, W); ctx.stroke();
    ctx.lineWidth = A.lw(1.1); line(ctx, 0, 0, L * 0.86, 0); ctx.stroke();
    ctx.restore();
  }
  function grassTuft(A, x, y, s) {
    const { ctx } = A; ctx.lineWidth = A.lw(1.4); ctx.beginPath();
    ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 1 * s, y - 6 * s, x - 5 * s, y - 11 * s);
    ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - 7 * s, x, y - 14 * s);
    ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 1 * s, y - 6 * s, x + 5 * s, y - 11 * s);
    ctx.stroke();
  }

  P.fix("pines", {
    name: "Pine forest",
    note: "Three rows of whole tiered pines, each row on its own ground line.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(1.6); ctx.lineJoin = "round";
      const rows = [[54, 42, 25, 6, 30, 14], [114, 54, 33, 5, 37, 22], [184, 66, 41, 4, 46, 12]];
      rows.forEach(([by, h, w, n, sp]) => {
        for (let i = 0; i < n; i++) pine(ctx, 100 + (i - (n - 1) / 2) * sp, by, h, w);
      });
    },
  });

  P.fix("oak", {
    name: "Oak tree",
    note: "A scalloped oak crown with visible branches, a flared trunk and tidy grass.",
    draw(A) {
      const { ctx } = A; const cx = 100, cy = 78, ex = 50, ey = 38, n = 10, r = 20;
      const cs = []; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * TAU / n; cs.push([cx + ex * Math.cos(a), cy + ey * Math.sin(a)]); }
      const ip = [];
      for (let i = 0; i < n; i++) {
        const a = cs[i], b = cs[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const hh = Math.sqrt(r * r - d * d / 4), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
        let px = mx + nx * hh, py = my + ny * hh; const qx = mx - nx * hh, qy = my - ny * hh;
        if (Math.hypot(qx - cx, qy - cy) > Math.hypot(px - cx, py - cy)) { px = qx; py = qy; }
        ip.push([px, py]);
      }
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const c = cs[i], p0 = ip[(i - 1 + n) % n], p1 = ip[i];
        const a0 = Math.atan2(p0[1] - c[1], p0[0] - c[0]); let a1 = Math.atan2(p1[1] - c[1], p1[0] - c[0]);
        while (a1 < a0) a1 += TAU;
        if (i === 0) ctx.moveTo(p0[0], p0[1]);
        ctx.arc(c[0], c[1], r, a0, a1, false);
      }
      ctx.closePath(); ctx.stroke();
      // trunk with flare, starting exactly on the crown outline
      const ox = 9, oy = 116 + Math.sqrt(r * r - ox * ox);
      ctx.lineWidth = A.lw(1.8);
      ctx.beginPath(); ctx.moveTo(100 - ox, oy); ctx.bezierCurveTo(100 - ox, 150, 90, 160, 74, 172); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(100 + ox, oy); ctx.bezierCurveTo(100 + ox, 150, 110, 160, 126, 172); ctx.stroke();
      // ground
      ctx.lineWidth = A.lw(1.6); ctx.beginPath(); ctx.moveTo(36, 172); ctx.lineTo(164, 172); ctx.stroke();
      grassTuft(A, 50, 172, 1); grassTuft(A, 150, 172, 1);
    },
  });

  P.fix("shrooms", {
    name: "Mushrooms",
    note: "Three capped mushrooms of different sizes with closed stems, big spots and tidy grass.",
    draw(A) {
      const { ctx } = A;
      const mush = (cx, ry, w, h, st, stemBase, spots) => {
        ctx.lineWidth = A.lw(1.8);
        const k = 0.34 * h, lipY = ry + (k / 2) * (1 - (st / w) ** 2);
        ctx.beginPath(); ctx.moveTo(cx - w / 2, ry);
        ctx.bezierCurveTo(cx - w / 2, ry - h * 1.33, cx + w / 2, ry - h * 1.33, cx + w / 2, ry);
        ctx.quadraticCurveTo(cx, ry + k, cx - w / 2, ry); ctx.closePath(); ctx.stroke();
        // stem
        const fl = st * 0.62;
        ctx.beginPath(); ctx.moveTo(cx - st / 2, lipY);
        ctx.bezierCurveTo(cx - st / 2 + 1, lipY + (stemBase - lipY) * 0.5, cx - fl, stemBase - 4, cx - fl, stemBase);
        ctx.quadraticCurveTo(cx, stemBase + 4, cx + fl, stemBase);
        ctx.bezierCurveTo(cx + fl, stemBase - 4, cx + st / 2 - 1, lipY + (stemBase - lipY) * 0.5, cx + st / 2, lipY);
        ctx.stroke();
        ctx.lineWidth = A.lw(1.3);
        spots.forEach(([dx, dy, rr]) => { circ(ctx, cx + dx, ry + dy, rr); ctx.stroke(); });
      };
      mush(100, 94, 92, 46, 28, 168, [[-26, -18, 6], [4, -30, 5], [28, -14, 5.5], [-4, -10, 3.4]]);
      mush(40, 142, 50, 26, 16, 168, [[-9, -9, 3.6], [9, -12, 3.2]]);
      mush(160, 146, 44, 22, 14, 168, [[-6, -8, 3.2], [8, -10, 2.8]]);
      ctx.lineWidth = A.lw(1.5); ctx.beginPath(); ctx.moveTo(14, 170); ctx.lineTo(186, 170); ctx.stroke();
      [66, 132, 178].forEach((x) => grassTuft(A, x, 170, 0.9));
      grassTuft(A, 18, 170, 0.8);
    },
  });


  P.fix("owl", {
    name: "Owl",
    note: "A perched owl with one continuous body outline, big eyes, feather scallops, wings and talons on a branch.",
    draw(A) {
      const { ctx } = A;
      ctx.lineWidth = A.lw(2.0);
      const R = [[146, 40, 152, 64, 148, 86], [146, 97, 162, 126, 140, 146]];
      ctx.beginPath(); ctx.moveTo(68, 24); ctx.lineTo(84, 42);
      ctx.bezierCurveTo(92, 38, 108, 38, 116, 42); ctx.lineTo(132, 24);
      ctx.bezierCurveTo(...R[0]); ctx.bezierCurveTo(...R[1]);
      ctx.bezierCurveTo(128, 156, 72, 156, 60, 146);
      ctx.bezierCurveTo(38, 126, 54, 97, 52, 86);
      ctx.bezierCurveTo(48, 64, 54, 40, 68, 24); ctx.closePath(); ctx.stroke();
      // eyes
      [[81, 66], [119, 66]].forEach(([x, y]) => {
        ctx.lineWidth = A.lw(1.7); circ(ctx, x, y, 15); ctx.stroke();
        ctx.lineWidth = A.lw(1.2); circ(ctx, x, y, 9); ctx.stroke();
        circ(ctx, x, y, 4.2); ctx.fill();
      });
      // beak
      ctx.lineWidth = A.lw(1.5); poly(ctx, [[95.5, 81], [104.5, 81], [100, 95]], true); ctx.stroke();
      // wings
      ctx.lineWidth = A.lw(1.5);
      ctx.beginPath(); ctx.moveTo(66, 100); ctx.bezierCurveTo(60, 120, 66, 136, 80, 146); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(134, 100); ctx.bezierCurveTo(140, 120, 134, 136, 120, 146); ctx.stroke();
      // chest scallops
      ctx.lineWidth = A.lw(1.2); ctx.beginPath();
      [[108, [88, 100, 112]], [119, [82, 94, 106, 118]], [130, [88, 100, 112]]].forEach(([y, xs]) => xs.forEach((x) => { ctx.moveTo(x + 6, y); ctx.arc(x, y, 6, 0, Math.PI); }));
      ctx.stroke();
      // feet
      ctx.lineWidth = A.lw(1.5); ctx.beginPath();
      [88, 112].forEach((x) => { ctx.moveTo(x, 153); ctx.lineTo(x - 6, 164); ctx.moveTo(x, 153); ctx.lineTo(x, 164); ctx.moveTo(x, 153); ctx.lineTo(x + 6, 164); });
      ctx.stroke();
      // branch: a clean capsule
      ctx.lineWidth = A.lw(1.8); rrect(ctx, 22, 164, 156, 12, 6); ctx.stroke();
      // leaves start on the top edge of the branch
      ctx.lineWidth = A.lw(1.3);
      petal(ctx, 158, 164, -0.9, 0, 22, 6); petal(ctx, 42, 164, -2.25, 0, 20, 5.5);
    },
  });

  P.fix("antlers", {
    name: "Deer",
    note: "A front-facing deer head with a full symmetric rack of antlers.",
    draw(A) {
      const { ctx } = A;
      const bz = (p, t) => { const u = 1 - t; return [u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0], u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]]; };
      const split = (p, t) => { // de Casteljau: [first half, second half]
        const l = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const a = l(p[0], p[1]), b = l(p[1], p[2]), c = l(p[2], p[3]), d = l(a, b), e = l(b, c), f = l(d, e);
        return [[p[0], a, d, f], [f, e, c, p[3]]];
      };
      const draw = (p) => ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]);
      // head outline pieces (left half, then right half mirrored)
      const top = [[120, 102], [112, 96], [88, 96], [80, 102]];      // right to left across the top
      const side = [[80, 102], [78, 126], [88, 150], [90, 160]];     // left side going down
      const findT = (p, fn) => { let best = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { const d = Math.abs(fn(bz(p, i / 400))); if (d < bd) { bd = d; best = i / 400; } } return best; };
      const headTop = (x) => bz(top, findT(top, (q) => q[0] - x));
      const sideAt = (y) => bz(side, findT(side, (q) => q[1] - y));
      const half = (m) => {
        ctx.save(); if (m) { ctx.translate(200, 0); ctx.scale(-1, 1); }
        // main beam: two joined segments starting exactly on the head top
        const b0 = headTop(91); const beam1 = [b0, [84, 78], [66, 70], [62, 48]], beam2 = [[62, 48], [60, 36], [62, 26], [58, 16]];
        ctx.lineWidth = A.lw(2.0); ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); draw(beam1); draw(beam2); ctx.stroke();
        // tines start exactly on the beam and lie on one side of it
        ctx.lineWidth = A.lw(1.8); ctx.beginPath();
        const t1 = bz(beam1, 0.33); ctx.moveTo(t1[0], t1[1]); ctx.bezierCurveTo(t1[0] - 1, t1[1] - 10, t1[0] + 2, t1[1] - 20, t1[0] + 6, t1[1] - 28);
        const t2 = bz(beam1, 0.72); ctx.moveTo(t2[0], t2[1]); ctx.bezierCurveTo(t2[0] - 10, t2[1] - 4, t2[0] - 18, t2[1] - 10, t2[0] - 20, t2[1] - 22);
        const t3 = bz(beam2, 0.45); ctx.moveTo(t3[0], t3[1]); ctx.bezierCurveTo(t3[0] - 8, t3[1] - 4, t3[0] - 12, t3[1] - 12, t3[0] - 12, t3[1] - 20);
        ctx.stroke();
        // ear: both ends exactly on the head outline
        const e0 = sideAt(113), e1 = sideAt(103);
        ctx.lineWidth = A.lw(1.8); ctx.beginPath(); ctx.moveTo(e0[0], e0[1]);
        ctx.bezierCurveTo(64, 116, 44, 108, 34, 92); ctx.bezierCurveTo(52, 82, 72, 90, e1[0], e1[1]); ctx.stroke();
        ctx.lineWidth = A.lw(1.2); ctx.beginPath(); ctx.moveTo(71, 105); ctx.bezierCurveTo(60, 105, 50, 100, 46, 94); ctx.stroke();
        ctx.restore();
      };
      half(false); half(true);
      // head
      ctx.lineWidth = A.lw(2.0);
      ctx.beginPath(); ctx.moveTo(80, 102);
      ctx.bezierCurveTo(78, 126, 88, 150, 90, 160); ctx.bezierCurveTo(92, 174, 108, 174, 110, 160);
      ctx.bezierCurveTo(112, 150, 122, 126, 120, 102); ctx.bezierCurveTo(112, 96, 88, 96, 80, 102); ctx.closePath(); ctx.stroke();
      [[89, 124], [111, 124]].forEach(([x, y]) => { ell(ctx, x, y, 3.2, 4.2); ctx.fill(); });
      ell(ctx, 100, 160, 6.5, 4.2); ctx.fill();
    },
  });

  P.fix("acorns", {
    name: "Acorns",
    note: "Three acorns hanging from an oak twig, with two lobed oak leaves above.",
    draw(A) {
      const { ctx } = A;
      const ty0 = (x) => 80 + 0.0018 * (x - 100) ** 2;
      ctx.lineWidth = A.lw(2.0); ctx.beginPath();
      for (let x = 14; x <= 186; x += 2) { const y = ty0(x); x === 14 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
      const acorn = (x, sc) => {
        const w = 15 * sc, ch = 14 * sc, nl = 42 * sc, top = ty0(x) + 11 * sc;
        const rim = top + ch;
        ctx.lineWidth = A.lw(1.7);
        line(ctx, x, ty0(x), x, top); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - w, rim); ctx.bezierCurveTo(x - w, top - 2 * sc, x + w, top - 2 * sc, x + w, rim);
        ctx.quadraticCurveTo(x, rim + 5 * sc, x - w, rim); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - w, rim);
        ctx.bezierCurveTo(x - w, rim + nl * 0.7, x - 4 * sc, rim + nl * 0.92, x, rim + nl);
        ctx.bezierCurveTo(x + 4 * sc, rim + nl * 0.92, x + w, rim + nl * 0.7, x + w, rim); ctx.stroke();
        ctx.lineWidth = A.lw(1.1); ctx.beginPath();
        [-0.55, -0.18, 0.18, 0.55].forEach((u) => { ctx.moveTo(x + u * w, rim + 1.5 * sc); ctx.lineTo(x + u * w * 0.35, top + 5 * sc); });
        ctx.stroke();
      };
      acorn(46, 1.15); acorn(100, 1.5); acorn(154, 1.15);
      oakLeaf(A, 72, ty0(72) - 2.2, -1.95, 52, 15);
      oakLeaf(A, 130, ty0(130) - 2.2, -1.2, 52, 15);
    },
  });


  P.fix("campfire", {
    name: "Campfire",
    note: "A three-tongue flame over two logs in a ring of stones, with pines to each side.",
    draw(A) {
      const { ctx } = A;
      const flame = (cx, by, hw, h, lw, tilt) => {
        ctx.lineWidth = A.lw(lw);
        ctx.beginPath(); ctx.moveTo(cx + tilt, by - h);
        ctx.bezierCurveTo(cx + tilt + hw * 0.1, by - h * 0.7, cx + hw * 1.05, by - h * 0.55, cx + hw, by - h * 0.28);
        ctx.bezierCurveTo(cx + hw, by - h * 0.08, cx + hw * 0.55, by, cx, by);
        ctx.bezierCurveTo(cx - hw * 0.55, by, cx - hw, by - h * 0.08, cx - hw, by - h * 0.28);
        ctx.bezierCurveTo(cx - hw * 1.05, by - h * 0.55, cx + tilt - hw * 0.1, by - h * 0.7, cx + tilt, by - h);
        ctx.closePath(); ctx.stroke();
      };
      flame(100, 134, 23, 94, 1.9, 0);
      flame(100, 126, 9, 40, 1.3, 0);
      flame(57, 132, 12.5, 56, 1.7, -3);
      flame(143, 132, 12.5, 56, 1.7, 3);
      // logs in a V
      const log = (x, y, ang) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.lineWidth = A.lw(1.8);
        rrect(ctx, 0, -7, 52, 14, 5); ctx.stroke();
        ctx.lineWidth = A.lw(1.2); ell(ctx, 52, 0, 4, 7); ctx.stroke(); ctx.restore();
      };
      log(95, 157, Math.PI + 0.38); log(105, 157, -0.38);
      // stones
      ctx.lineWidth = A.lw(1.7);
      for (let i = 0; i < 7; i++) { const t = (i - 3) / 3; ell(ctx, 100 + t * 66, 166 + 12 * (1 - t * t), 10, 6.2); ctx.stroke(); }
      // pines behind
      ctx.lineWidth = A.lw(1.5);
      pine(ctx, 24, 148, 84, 22); pine(ctx, 176, 148, 84, 22);
    },
  });

  P.fix("canopy", {
    name: "Leaf wreath",
    note: "A round wreath of two rings of whole leaves inside a clean rim, seen from below the canopy.",
    draw(A) {
      const { ctx } = A;
      ctx.lineJoin = "round";
      const leaf = (ang, r0, r1, hw) => {
        ctx.lineWidth = A.lw(1.5); petal(ctx, 100, 100, ang, r0, r1, hw);
        ctx.lineWidth = A.lw(1.0); ctx.beginPath();
        ctx.moveTo(100 + (r0 + 3) * Math.cos(ang), 100 + (r0 + 3) * Math.sin(ang)); ctx.lineTo(100 + (r0 + (r1 - r0) * 0.8) * Math.cos(ang), 100 + (r0 + (r1 - r0) * 0.8) * Math.sin(ang)); ctx.stroke();
      };
      for (let k = 0; k < 14; k++) leaf(k * TAU / 14, 50, 84, 9.5);
      for (let k = 0; k < 7; k++) leaf((k + 0.5) * TAU / 7 * 1, 14, 42, 8.5);
      ctx.lineWidth = A.lw(1.4); circ(ctx, 100, 100, 5); ctx.fill();
      ctx.lineWidth = A.lw(1.6); circ(ctx, 100, 100, 91); ctx.stroke();
    },
  });


  P.fix("fern", {
    name: "Pine cone",
    note: "A pine cone with a diamond scale pattern hanging from a twig with needle pairs.",
    draw(A) {
      const { ctx } = A;
      const cone = () => {
        ctx.beginPath(); ctx.moveTo(100, 62);
        ctx.bezierCurveTo(128, 62, 148, 100, 138, 140); ctx.bezierCurveTo(131, 168, 114, 182, 100, 182);
        ctx.bezierCurveTo(86, 182, 69, 168, 62, 140); ctx.bezierCurveTo(52, 100, 72, 62, 100, 62); ctx.closePath();
      };
      // whole fish-scale arcs only, all inside an inset oval (no clipping, no slivers)
      ctx.lineWidth = A.lw(1.3); ctx.beginPath();
      const r = 8, inside = (x, y) => ((x - 100) / 35.5) ** 2 + ((y - 124) / 55) ** 2 <= 1;
      for (let i = 0; i < 18; i++) for (let j = -1; j < 12; j++) {
        const cx = 100 + (j - 5.5) * 2 * r + (i % 2 ? r : 0), cy = 62 + i * r;
        const pts = [[cx - r, cy], [cx + r, cy], [cx, cy + r], [cx - r * 0.71, cy + r * 0.71], [cx + r * 0.71, cy + r * 0.71]];
        if (!pts.every(([x, y]) => inside(x, y))) continue;
        ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI);
      }
      ctx.stroke();
      ctx.lineWidth = A.lw(2.0); cone(); ctx.stroke();
      // stem and twig
      ctx.lineWidth = A.lw(1.9);
      line(ctx, 100, 62, 100, 40); ctx.stroke();
      const ty = (x) => 35 + 9 * ((x - 100) / 82) ** 2;
      ctx.beginPath(); for (let x = 18; x <= 182; x += 2) (x === 18 ? ctx.moveTo(x, ty(x)) : ctx.lineTo(x, ty(x))); ctx.stroke();
      ctx.lineWidth = A.lw(1.4); ctx.beginPath();
      [26, 38, 50, 62].forEach((x) => { const y = ty(x); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26); });
      [138, 150, 162, 174].forEach((x) => { const y = ty(x); ctx.moveTo(x, y); ctx.lineTo(x + 9, y + 26); });
      ctx.stroke();
    },
  });

  P.fix("trail", {
    name: "Log cabin",
    note: "A log cabin with a chimney between two pines.",
    draw(A) {
      const { ctx } = A;
      // roof slab
      ctx.lineWidth = A.lw(1.9);
      poly(ctx, [[44, 108], [100, 54], [156, 108], [156, 116], [100, 62], [44, 116]], true); ctx.stroke();
      // chimney (open at the bottom, meets the roof) and smoke
      ctx.beginPath(); ctx.moveTo(122, 76); ctx.lineTo(122, 42); ctx.lineTo(136, 42); ctx.lineTo(136, 88); ctx.stroke();
      ctx.lineWidth = A.lw(1.4); ctx.beginPath(); ctx.moveTo(129, 34); ctx.bezierCurveTo(121, 28, 137, 22, 129, 14); ctx.stroke();
      // walls: pentagon with log lines, door and windows cut out
      const wl = (y) => 100 - (y - 70) * 40 / 38.6;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(60, 164); ctx.lineTo(60, 108.6); ctx.lineTo(100, 70); ctx.lineTo(140, 108.6); ctx.lineTo(140, 164); ctx.closePath();
      ctx.rect(90, 134, 20, 30); ctx.rect(66, 122, 16, 16); ctx.rect(118, 122, 16, 16);
      ctx.clip("evenodd");
      ctx.lineWidth = A.lw(1.2); ctx.beginPath();
      for (let y = 82; y < 160; y += 9) { ctx.moveTo(40, y); ctx.lineTo(160, y); }
      ctx.stroke(); ctx.restore();
      ctx.lineWidth = A.lw(1.9);
      ctx.beginPath(); ctx.moveTo(60, 164); ctx.lineTo(60, 108.6); ctx.lineTo(100, 70); ctx.lineTo(140, 108.6); ctx.lineTo(140, 164); ctx.stroke();
      // door and windows
      ctx.lineWidth = A.lw(1.6);
      ctx.beginPath(); ctx.moveTo(90, 164); ctx.lineTo(90, 134); ctx.lineTo(110, 134); ctx.lineTo(110, 164); ctx.stroke();
      circ(ctx, 105.5, 150, 1.8); ctx.fill();
      [[66, 122], [118, 122]].forEach(([x, y]) => {
        ctx.lineWidth = A.lw(1.5); ctx.beginPath(); ctx.rect(x, y, 16, 16); ctx.stroke();
        ctx.lineWidth = A.lw(1.1); ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 8, y + 16); ctx.moveTo(x, y + 8); ctx.lineTo(x + 16, y + 8); ctx.stroke();
      });
      // pines and ground
      ctx.lineWidth = A.lw(1.5);
      pine(ctx, 24, 164, 100, 28); pine(ctx, 176, 164, 100, 28);
      ctx.lineWidth = A.lw(1.8); line(ctx, 12, 164, 188, 164); ctx.stroke();
    },
  });

  // @@END
})(typeof window !== "undefined" ? window : globalThis);

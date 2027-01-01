// Print-Brick style kit: 17 print textures drawn from any photo, logo or plain gradient.
// No libraries. Works in a page (window.PrintStyles) or from the command line (render.js).
//   const canvas = PrintStyles.render("knit", imageOrCanvas, { width: 1080, height: 1350, ink: "cobalt" });
// See README.md for the options and what each style suits.
(() => {
  // the approved palette (src/pb.css)
  const COLORS = { ink: "#151514", paper: "#eeebe3", cobalt: "#1a3fb0", green: "#2e7a30", sage: "#93c795", silver: "#b9bdbf" };
  const STYLES = {
    cel:         { label: "Cel shading",  ink: "cobalt" },
    contour:     { label: "Contour lines", ink: "ink" },
    engraving:   { label: "Engraving",    ink: "cobalt" },
    ascii:       { label: "ASCII",        ink: "green" },
    dither:      { label: "Dither",       ink: "ink" },
    grain:       { label: "Grain",        ink: "green" },
    knit:        { label: "Knit",         ink: "cobalt" },
    wireframe:   { label: "Wireframe",    ink: "green" },
    lineart:     { label: "Line art",     ink: "ink" },
    chalk:       { label: "Chalk",        ink: "cobalt" },
    linocut:     { label: "Linocut",      ink: "ink" },
    watercolor:  { label: "Watercolor",   ink: "cobalt", ink2: "green" },
    mosaic:      { label: "Mosaic",       ink: "green", ink2: "cobalt" },
    lowpoly:     { label: "Low poly",     ink: "cobalt" },
    hatching:    { label: "Hatching",     ink: "ink" },
    pointillism: { label: "Pointillism",  ink: "cobalt" },
    cutpaper:    { label: "Cut paper",    ink: "green" },
  };

  /* ---------- small maths ---------- */
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const rgb = (c) => { c = COLORS[c] || c; return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); };
  const mix = (a, b, k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k);
  const css = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
  function rng(seed) { // mulberry32
    return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function noise(seed) { // smooth value noise, 0..1
    const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
      const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  function blur(src, w, h, r) { // three box passes, close to a gaussian
    r = Math.round(r); if (r < 1) return src;
    let a = Float32Array.from(src), b = new Float32Array(src.length); const n = 2 * r + 1;
    const pass = (from, to, len, lines, step, jump) => {
      for (let l = 0; l < lines; l++) {
        const o = l * jump, at = (i) => from[o + clamp(i, 0, len - 1) * step]; let s = 0;
        for (let i = -r; i <= r; i++) s += at(i);
        for (let i = 0; i < len; i++) { to[o + i * step] = s / n; s += at(i + r + 1) - at(i - r); }
      }
    };
    for (let k = 0; k < 3; k++) { pass(a, b, w, h, 1, w); pass(b, a, h, w, w, 1); }
    return a;
  }

  /* ---------- reading the source ---------- */
  const makeCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function place(img, w, h, { focus, fit, pad }) { // fill the frame, or fit inside it (logos)
    const c = makeCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = fit === "contain" ? Math.min(w / iw, h / ih) * (1 - 2 * pad) : Math.max(w / iw, h / ih);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, (w - iw * k) * (fit === "contain" ? 0.5 : focus[0]), (h - ih * k) * (fit === "contain" ? 0.5 : focus[1]), iw * k, ih * k);
    return g.getImageData(0, 0, w, h).data;
  }
  // t = how dark each pixel is (0 paper, 1 solid ink); m = the cut-out shape (1 keep, 0 leave empty)
  function read(source, o) {
    const { width: w, height: h } = o, n = w * h, t = new Float32Array(n), m = new Float32Array(n).fill(1); let cut = false;
    if (typeof source === "function") {
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = source(x / w, y / h); if (v < 0) { m[i] = 0; cut = true; } else t[i] = clamp(v); }
    } else {
      const d = place(source, w, h, o), bins = new Uint32Array(256); let seen = 0;
      for (let i = 0; i < n; i++) {
        const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255; m[i] = d[i * 4 + 3] / 255; t[i] = 1 - l;
        if (m[i] < 0.98) cut = true;
      }
      if (o.mask) { const k = place(o.mask, w, h, o); cut = true; for (let i = 0; i < n; i++) m[i] *= k[i * 4] / 255 * (k[i * 4 + 3] / 255); }
      if (o.levels) { // stretch so the lightest 2% is paper and the darkest 2% is ink
        for (let i = 0; i < n; i++) if (m[i] > 0.5) { bins[Math.round(t[i] * 255)]++; seen++; }
        let lo = 0, hi = 255, s = 0; while (lo < 255 && (s += bins[lo]) < seen * 0.02) lo++; s = 0; while (hi > 0 && (s += bins[hi]) < seen * 0.02) hi--;
        if (hi - lo > 8) for (let i = 0; i < n; i++) t[i] = clamp((t[i] * 255 - lo) / (hi - lo));
      }
    }
    for (let i = 0; i < n; i++) { let v = o.invert ? 1 - t[i] : t[i]; v = Math.pow(v, o.gamma); t[i] = clamp((v - 0.5) * o.contrast + 0.5); }
    if (cut) { // carry the tone out past the cut edge, so blurs don't pull the background in
      const r = Math.min(w, h) / 60, a = blur(t.map((v, i) => v * m[i]), w, h, r), b = blur(m, w, h, r);
      for (let i = 0; i < n; i++) if (m[i] < 0.9) t[i] = b[i] > 0.004 ? a[i] / b[i] * (1 - m[i]) + t[i] * m[i] : 0;
    }
    return { t, m, cut };
  }
  // the 10% to 90% test strip: wavy bands from light to dark, or any plain background texture
  function ramp(bands = 5, seed = 4) {
    const N = noise(seed);
    return (u, v) => { const k = Math.floor(v * bands + (N(u * 5, v * 3) - 0.5) * 0.7); return 0.1 + 0.8 * clamp(k / (bands - 1)); };
  }

  /* ---------- shared drawing ---------- */
  // paint every pixel: fn returns coverage 0..1, colour fixed; or fn writes rgba itself
  function pixels(S, fn) {
    const { g, w, h } = S, im = g.createImageData(w, h), d = im.data, c = S.ink;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const r = fn(x, y, i); if (!r) continue;
      if (typeof r === "number") { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = r * 255; }
      else { d[i * 4] = r[0]; d[i * 4 + 1] = r[1]; d[i * 4 + 2] = r[2]; d[i * 4 + 3] = (r[3] === undefined ? 1 : r[3]) * 255; }
    }
    g.putImageData(im, 0, 0);
  }
  // stripes that swell with tone. phase = which stripe a pixel is on; cov = how much of the stripe is inked
  function stripes(S, phase, cov) {
    const { w, h } = S, p = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) p[i] = phase(x, y, i);
    return (x, y, i) => {
      const c = cov(x, y, i); if (c <= 0) return 0; if (c >= 1) return 1;
      const dx = p[i] - p[x ? i - 1 : i + 1], dy = p[i] - p[y ? i - w : i + w], aa = Math.min(0.5, Math.hypot(dx, dy) * 0.6 + 1e-4);
      const f = p[i] - Math.floor(p[i]), dist = Math.abs(f - 0.5);
      return 1 - smooth(c / 2 - aa, c / 2 + aa, dist);
    };
  }
  // line segments along f = level (marching squares)
  function iso(f, w, h, level, step, keep, emit) {
    const at = (x, y) => f[Math.min(h - 1, y) * w + Math.min(w - 1, x)] - level;
    for (let y = 0; y < h - 1; y += step) for (let x = 0; x < w - 1; x += step) {
      const a = at(x, y), b = at(x + step, y), c = at(x + step, y + step), d = at(x, y + step), q = [];
      if (a > 0 === b > 0 && b > 0 === c > 0 && c > 0 === d > 0) continue;
      if (keep && keep[y * w + x] < 0.5) continue;
      if (a > 0 !== b > 0) q.push([x + step * a / (a - b), y]);
      if (b > 0 !== c > 0) q.push([x + step, y + step * b / (b - c)]);
      if (c > 0 !== d > 0) q.push([x + step * d / (d - c), y + step]);
      if (d > 0 !== a > 0) q.push([x, y + step * a / (a - d)]);
      for (let k = 0; k + 1 < q.length; k += 2) emit(q[k], q[k + 1]);
    }
  }
  function strokeIso(S, f, level, width, keep, color = css(S.ink)) {
    const g = S.g; g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round"; g.beginPath();
    iso(f, S.w, S.h, level, Math.max(1, Math.round(1.5 * S.u)), keep, (a, b) => { g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }); g.stroke();
  }
  // drop specks smaller than min pixels
  function despeckle(on, w, h, min) {
    const seen = new Uint8Array(on.length), st = [];
    for (let s = 0; s < on.length; s++) {
      if (seen[s] || on[s] < 0.5) continue; const part = []; st.push(s); seen[s] = 1;
      while (st.length) { const i = st.pop(), x = i % w; part.push(i); for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < on.length && !seen[j] && on[j] >= 0.5) { seen[j] = 1; st.push(j); } }
      if (part.length < min) for (const i of part) on[i] = 0;
    }
  }
  const outline = (S, width) => { if (S.cut) strokeIso(S, blur(S.m, S.w, S.h, 2 * S.u), 0.5, width * S.u); };
  // points spread evenly, no two closer than r(x,y)
  function scatter(S, rOf, rMin, tries) {
    const { w, h, R } = S, cell = rMin, gw = Math.ceil(w / cell) + 1, gh = Math.ceil(h / cell) + 1, grid = new Map(), pts = [];
    for (let k = 0; k < tries; k++) {
      const x = R() * w, y = R() * h, r = rOf(x, y); if (!r) continue;
      const cx = (x / cell) | 0, cy = (y / cell) | 0, n = Math.ceil(r / cell); let ok = true;
      for (let j = Math.max(0, cy - n); ok && j <= Math.min(gh, cy + n); j++) for (let i = Math.max(0, cx - n); ok && i <= Math.min(gw, cx + n); i++) {
        const p = grid.get(j * gw + i); if (p) for (const q of p) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < r * r) { ok = false; break; }
      }
      if (ok) { const key = cy * gw + cx, p = [x, y]; pts.push(p); grid.has(key) ? grid.get(key).push(p) : grid.set(key, [p]); }
    }
    return pts;
  }
  function delaunay(pts, w, h) { // sweep Bowyer-Watson
    const P = pts.map((p) => p).sort((a, b) => a[0] - b[0]), n = P.length, M = 20 * Math.max(w, h);
    P.push([-M, -M], [w + M, -M], [w / 2, h + M]);
    const circ = (a, b, c) => {
      const [ax, ay] = P[a], [bx, by] = P[b], [cx, cy] = P[c], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)); if (Math.abs(d) < 1e-9) return null;
      const A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy, x = (A * (by - cy) + B * (cy - ay) + C * (ay - by)) / d, y = (A * (cx - bx) + B * (ax - cx) + C * (bx - ax)) / d;
      return { a, b, c, x, y, r: (ax - x) ** 2 + (ay - y) ** 2 };
    };
    let open = [circ(n, n + 1, n + 2)]; const done = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = P[i], edges = new Map(), next = [];
      for (const t of open) {
        const dx = x - t.x; if (dx > 0 && dx * dx > t.r) { done.push(t); continue; }
        if (dx * dx + (y - t.y) ** 2 > t.r) { next.push(t); continue; }
        for (const [p, q] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const k = p < q ? p * (n + 3) + q : q * (n + 3) + p; edges.has(k) ? edges.set(k, null) : edges.set(k, [p, q]); }
      }
      for (const e of edges.values()) if (e) { const t = circ(e[0], e[1], i); if (t) next.push(t); }
      open = next;
    }
    return done.concat(open).filter((t) => t.a < n && t.b < n && t.c < n).map((t) => [P[t.a], P[t.b], P[t.c]]);
  }
  // triangle mesh over the picture: small triangles where there is detail
  function mesh(S, size) {
    const { w, h, u } = S, soft = blur(S.t, w, h, 5 * u), at = (x, y) => clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1), e = 4 * u;
    const edge = (x, y) => clamp(Math.hypot(soft[at(x + e, y)] - soft[at(x - e, y)], soft[at(x, y + e)] - soft[at(x, y - e)]) * 5);
    const inside = S.cut ? blur(S.m, w, h, 2 * u) : S.m, rim = [];
    if (S.cut) { let last = []; iso(inside, w, h, 0.5, Math.max(2, Math.round(4 * u)), null, (a) => { if (last.every((q) => Math.hypot(q[0] - a[0], q[1] - a[1]) > size * u * 0.55)) { last.push(a); rim.push(a); } });
      for (const [n, f] of [[w, (i) => [i, 0]], [w, (i) => [i, h]], [h, (i) => [0, i]], [h, (i) => [w, i]]]) for (let i = 0; i <= n; i += size * u * 0.6) { const p = f(i); if (inside[at(...p)] > 0.5) rim.push(p); } }
    else for (const k of [0, 1]) { const s = size * u, nx = Math.ceil(w / s), ny = Math.ceil(h / s); for (let i = 0; i <= nx; i++) rim.push([i * w / nx, k * h]); for (let i = 1; i < ny; i++) rim.push([k * w, i * h / ny]); }
    const pts = scatter(S, (x, y) => (inside[at(x, y)] < 0.6 ? 0 : size * u * Math.max(0.4, (1.2 - 0.5 * S.t[at(x, y)]) * (1 - 0.5 * edge(x, y)))), size * u * 0.38, Math.round(60 * w * h / (size * u) ** 2))
      .filter((p) => rim.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > size * u * 0.35));
    const tris = delaunay(pts.concat(rim), w, h).filter((T) => { const x = (T[0][0] + T[1][0] + T[2][0]) / 3, y = (T[0][1] + T[1][1] + T[2][1]) / 3; return inside[at(x, y)] > 0.45 && (!S.cut || [0, 1, 2].every((k) => { const a = T[k], b = T[(k + 1) % 3]; return inside[at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)] > 0.3; })); });
    return { tris, tone: (T) => { let s = 0; for (const [a, b, c] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) s += soft[at((T[0][0] * a + T[1][0] * b + T[2][0] * c) / (a + b + c), (T[0][1] * a + T[1][1] * b + T[2][1] * c) / (a + b + c))]; return s / 4; } };
  }
  const shade = (S, k) => (k < 0.8 ? mix(S.paper, S.ink, 0.12 + k * 1.1) : mix(S.ink, rgb("ink"), (k - 0.8) * 1.6)); // light tint, full ink, then deeper

  /* ---------- the 17 styles ---------- */
  const DRAW = {
    cel(S) { // three flat tones, crisp edges
      const f = blur(S.t, S.w, S.h, 5 * S.u), aa = 0.012, C = [0.3, 0.6, 1].map((k) => mix(S.paper, S.ink, k));
      pixels(S, (x, y, i) => { const c = mix(mix(C[0], C[1], smooth(0.36 - aa, 0.36 + aa, f[i])), C[2], smooth(0.62 - aa, 0.62 + aa, f[i])); c.push(S.m[i]); return c; });
    },
    contour(S) { // one line per height, every fifth heavier
      const f = blur(S.t, S.w, S.h, (S.plain ? 45 : 13) * S.u), L = S.plain ? 30 : 18;
      for (let k = 1; k < L; k++) strokeIso(S, f, k / L, (k % 5 === 0 ? 3.6 : 1.4) * S.u, S.m);
      outline(S, 1.4);
    },
    engraving(S) { // parallel lines that swell and bend with the form
      const f = blur(S.t, S.w, S.h, 22 * S.u), t = blur(S.t, S.w, S.h, 1.5 * S.u), gap = 8.5 * S.u;
      const s = stripes(S, (x, y, i) => (y + x * 0.12 - f[i] * 62 * S.u) / gap, (x, y, i) => 0.1 + 0.86 * t[i]);
      pixels(S, (x, y, i) => s(x, y, i) * S.m[i]); outline(S, 2);
    },
    ascii(S) {
      const chars = " .:-=+coxO08#@", ch = 19 * S.u, cw = ch * 0.62, f = blur(S.t, S.w, S.h, ch / 3), g = S.g;
      g.fillStyle = css(S.ink); g.font = `700 ${ch * 1.06}px "Kode Mono", ui-monospace, Menlo, "DejaVu Sans Mono", monospace`; g.textAlign = "center"; g.textBaseline = "middle";
      for (let y = ch / 2; y < S.h; y += ch) for (let x = cw / 2; x < S.w; x += cw) {
        const i = (y | 0) * S.w + (x | 0); if (S.m[i] < 0.5) continue;
        g.fillText(chars[Math.round(clamp(f[i] * 1.02 + 0.06) * (chars.length - 1))], x, y);
      }
    },
    dither(S) { // Floyd-Steinberg on big square pixels
      const q = Math.max(1, Math.round(3.6 * S.u)), w = Math.ceil(S.w / q), h = Math.ceil(S.h / q), e = new Float32Array(w * h), f = blur(S.t, S.w, S.h, q / 2), g = S.g; g.fillStyle = css(S.ink);
      const src = (x, y) => Math.min(S.h - 1, y * q + (q >> 1)) * S.w + Math.min(S.w - 1, x * q + (q >> 1));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) e[y * w + x] = 0.02 + f[src(x, y)] * 0.98 + (S.R() - 0.5) * 0.12;
      for (let y = 0; y < h; y++) { const d = y % 2 ? -1 : 1; for (let k = 0; k < w; k++) {
        const x = d > 0 ? k : w - 1 - k, i = y * w + x, on = e[i] > 0.5 ? 1 : 0, r = e[i] - on, add = (X, Y, v) => { if (X >= 0 && X < w && Y < h) e[Y * w + X] += r * v; };
        add(x + d, y, 7 / 16); add(x - d, y + 1, 3 / 16); add(x, y + 1, 5 / 16); add(x + d, y + 1, 1 / 16);
        if (on && S.m[src(x, y)] > 0.5) g.fillRect(x * q, y * q, q, q);
      } }
    },
    grain(S) { // sprayed speckle
      const N = noise(S.seed), k = 1 / Math.max(1, 1.5 * S.u);
      pixels(S, (x, y, i) => { const n = clamp((N(x * k, y * k) - 0.5) * 1.25 + 0.5) * 0.86 + S.R() * 0.14; return smooth(-0.05, 0.05, S.t[i] * 1.08 - n - 0.02) * S.m[i]; });
    },
    knit(S) { // V stitches in four yarns
      const cw = 14 * S.u, chh = 11 * S.u, f = blur(S.t, S.w, S.h, cw / 2.5), g = S.g, yarn = [0.1, 0.4, 0.7, 0.98].map((k) => shade(S, k));
      for (let r = -1; r * chh < S.h + chh; r++) for (let c = 0; c * cw < S.w; c++) {
        const x = c * cw, y = r * chh, i = clamp(Math.round(y + chh / 2), 0, S.h - 1) * S.w + clamp(Math.round(x + cw / 2), 0, S.w - 1); if (S.m[i] < 0.5) continue;
        const col = yarn[clamp(Math.floor(f[i] * 4), 0, 3)], lift = (S.R() - 0.5) * 0.08;
        g.fillStyle = css(mix(col, rgb("ink"), 0.3)); g.fillRect(x - 0.5, y, cw + 1, chh + 1);
        for (const d of [-1, 1]) { // one leg of the V each side
          const m = x + cw / 2, o = m + d * cw * 0.5, a = m + d * cw * 0.03;
          g.beginPath(); g.moveTo(o, y - chh * 0.32); g.quadraticCurveTo(o, y + chh * 0.25, a, y + chh * 1.02); g.quadraticCurveTo(a, y + chh * 0.45, m + d * cw * 0.16, y + chh * 0.14); g.quadraticCurveTo(m + d * cw * 0.3, y - chh * 0.25, o, y - chh * 0.32);
          g.fillStyle = css(mix(col, rgb("paper"), 0.06 + lift + (d < 0 ? 0.07 : 0))); g.fill();
        }
      }
    },
    wireframe(S) {
      const { tris } = mesh(S, 46), g = S.g, seen = new Set(); g.strokeStyle = g.fillStyle = css(S.ink); g.lineCap = "round";
      for (const T of tris) for (let k = 0; k < 3; k++) {
        const a = T[k], b = T[(k + 1) % 3], key = [a, b].map((p) => p.map((v) => v.toFixed(1)).join()).sort().join("|"); if (seen.has(key)) continue; seen.add(key);
        const i = clamp(Math.round((a[1] + b[1]) / 2), 0, S.h - 1) * S.w + clamp(Math.round((a[0] + b[0]) / 2), 0, S.w - 1);
        g.lineWidth = (0.7 + 2.6 * S.t[i]) * S.u; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      }
      g.beginPath(); for (const T of tris) for (const p of T) { g.moveTo(p[0] + 2.6 * S.u, p[1]); g.arc(p[0], p[1], 2.6 * S.u, 0, 7); } g.fill();
    },
    lineart(S) { // ink only where the picture changes
      if (S.plain) { // no picture to trace: loose lines that get heavier with tone
        const N = noise(S.seed), u = S.u, s = stripes(S, (x, y) => (y + (N(x / 150 / u, y / 90 / u) - 0.5) * 60 * u) / (15 * u), (x, y, i) => 0.06 + S.t[i] * 0.62);
        return pixels(S, s);
      }
      const a = blur(S.t, S.w, S.h, 2.8 * S.u), b = blur(S.t, S.w, S.h, 7.5 * S.u);
      const e = new Float32Array(a.length); for (let i = 0; i < e.length; i++) e[i] = a[i] - b[i];
      const s = blur(e, S.w, S.h, 1.2 * S.u);
      const on = s.map((v) => smooth(0.02, 0.036, v)), keep = on.map((v) => (v > 0.05 ? 1 : 0)); despeckle(keep, S.w, S.h, 170 * S.u * S.u);
      pixels(S, (x, y, i) => on[i] * keep[i] * S.m[i]); outline(S, 4.5);
    },
    chalk(S) { // dry strokes at one angle, catching the paper
      const N = noise(S.seed), M = noise(S.seed + 9), c = Math.cos(0.62), s = Math.sin(0.62), f = blur(S.t, S.w, S.h, 2 * S.u), u = S.u;
      pixels(S, (x, y, i) => {
        const p = (x * c + y * s) / u, q = (y * c - x * s) / u, n = N(p / 34, q / 2.6) * 0.62 + M(x / u / 2.2, y / u / 2.2) * 0.38;
        return smooth(-0.05, 0.05, 0.06 + f[i] * 0.98 - ((n - 0.5) * 1.35 + 0.5)) * S.m[i] * 0.95;
      }); outline(S, 6);
    },
    linocut(S) { // gouge cuts: patches of lines at different angles, solid darks, stray marks
      const { w, h, u } = S, N = noise(S.seed), f = blur(S.t, w, h, 5 * u), size = 120 * u, gw = Math.ceil(w / size) + 2, cells = [];
      for (let y = -1; y * size < h + size; y++) for (let x = -1; x < gw; x++) cells.push([(x + S.R()) * size, (y + S.R()) * size, S.R() * 1.5 - 0.75]);
      const cols = gw + 1, ang = new Float32Array(w * h);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const X = x + (N(x / 40 / u, y / 40 / u) - 0.5) * 40 * u, Y = y, cx = Math.floor(X / size) + 1, cy = Math.floor(Y / size) + 1; let best = 1e9;
        for (let b = cy - 1; b <= cy + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) { const q = a >= 0 && a < cols && cells[b * cols + a]; if (q) { const d = (q[0] - X) ** 2 + (q[1] - Y) ** 2; if (d < best) { best = d; ang[i] = q[2]; } } }
      }
      const line = stripes(S, (x, y, i) => (y * Math.cos(ang[i]) - x * Math.sin(ang[i]) + (N(x / 60 / u, y / 60 / u) - 0.5) * 30 * u) / (11 * u),
        (x, y, i) => { const v = (S.m[i] < 0.5 ? Math.min(0.4, f[i]) : f[i]) + (N(x / 26 / u + 50, y / 9 / u) - 0.5) * 0.34; return v > 0.74 ? 1 : v < 0.05 ? 0 : 0.1 + v * 1.02; });
      const speck = noise(S.seed + 3), near = S.cut ? blur(S.m, w, h, 26 * u) : null;
      pixels(S, (x, y, i) => {
        let k = S.m[i]; if (near && k < 0.5) k = near[i] > 0.03 && N(x / 55 / u + 9, y / 22 / u) > 0.7 ? 0.9 : 0; // chatter round the cut-out
        return k && line(x, y, i) * k * (speck(x / 1.9 / u, y / 1.9 / u) > 0.94 ? 0.25 : 1);
      }); outline(S, 3.5);
    },
    watercolor(S) { // washes laid one over another, darker where they pool
      const { w, h, u } = S, A = noise(S.seed), B = noise(S.seed + 1), G = noise(S.seed + 2), f = blur(S.t, w, h, 9 * u), L = [0, 0.2, 0.42, 0.62, 0.8], ink2 = S.ink2 || S.ink, deep = rgb("ink");
      pixels(S, (x, y, i) => {
        if (S.m[i] < 0.02) return 0;
        const v = f[i] + (A(x / 34 / u, y / 34 / u) - 0.5) * 0.1 + (B(x / 9 / u, y / 9 / u) - 0.5) * 0.035; let d = 0;
        for (const l of L) { const e = v - l; if (l && e < -0.004) break; d += 0.19 * (l ? smooth(-0.004, 0.004, e) : 1); if (l) d += 0.07 * Math.exp(-Math.max(0, e) * 60) * smooth(-0.004, 0.004, e); }
        d += (A(x / 160 / u + 7, y / 160 / u) - 0.5) * 0.16 + (G(x / 1.7 / u, y / 1.7 / u) - 0.5) * 0.09;
        const hue = mix(S.ink, ink2, smooth(0.36, 0.78, B(x / 230 / u + A(x / 90 / u, y / 90 / u) * 0.7, y / 230 / u + G(x / 80 / u, y / 80 / u) * 0.7))), c = d < 0.75 ? mix(S.paper, hue, clamp(0.08 + d * 1.2)) : mix(hue, deep, clamp((d - 0.75) * 1.5)); c.push(S.m[i]); return c;
      });
    },
    mosaic(S) { // jittered tiles with grout, a few in a second colour
      const { w, h, u, g } = S, s = 21 * u, sy = s * 0.88, f = blur(S.t, w, h, s / 3), P = new Map(), key = (a, b) => b * 10000 + a, rows = Math.ceil(h / sy) + 2, cols = Math.ceil(w / s) + 2;
      for (let r = -2; r <= rows; r++) for (let c = -2; c <= cols; c++) P.set(key(c + 9, r + 9), [(c + (r & 1) / 2 + (S.R() - 0.5) * 0.46) * s, (r + (S.R() - 0.5) * 0.46) * sy, S.R(), S.R()]);
      for (let r = -1; r < rows; r++) for (let c = -1; c < cols; c++) {
        const p = P.get(key(c + 9, r + 9)), i = clamp(Math.round(p[1]), 0, h - 1) * w + clamp(Math.round(p[0]), 0, w - 1); if (S.m[i] < 0.5) continue;
        let poly = [[-s, -s], [s, -s], [s, s], [-s, s]].map((q) => [q[0] + p[0], q[1] + p[1]]);
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = (a || b) && P.get(key(c + a + 9, r + b + 9)); if (!q) continue; // clip to the side nearer p
          const nx = q[0] - p[0], ny = q[1] - p[1], len = Math.hypot(nx, ny), side = (v) => ((v[0] - p[0]) * nx + (v[1] - p[1]) * ny) / len - len / 2 + 1.3 * u, out = [];
          for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length], da = side(A), db = side(B); if (da <= 0) out.push(A); if (da > 0 !== db > 0) { const z = da / (da - db); out.push([A[0] + (B[0] - A[0]) * z, A[1] + (B[1] - A[1]) * z]); } } poly = out; }
        const lone = p[2] < 0.045 ? S.ink2 || S.ink : p[2] > 0.965 ? rgb("silver") : null, col = lone || shade(S, clamp(Math.round(f[i] * 4) / 4 * 0.95 + 0.03 + (p[3] - 0.5) * 0.1));
        g.fillStyle = g.strokeStyle = css(col); g.lineJoin = "round"; g.lineWidth = 1.4 * u; g.beginPath(); poly.forEach((v, k) => (k ? g.lineTo(...v) : g.moveTo(...v))); g.closePath(); g.fill(); g.stroke();
      }
    },
    lowpoly(S) {
      const { tris, tone } = mesh(S, 62), g = S.g; g.lineWidth = 0.8; g.lineJoin = "round";
      for (const T of tris) { g.fillStyle = g.strokeStyle = css(shade(S, clamp(tone(T) + (S.R() - 0.5) * 0.09))); g.beginPath(); g.moveTo(...T[0]); g.lineTo(...T[1]); g.lineTo(...T[2]); g.closePath(); g.fill(); g.stroke(); }
    },
    hatching(S) { // up to four passes of pen lines, more where it is darker
      const { u } = S, N = noise(S.seed), K = noise(S.seed + 5), f = blur(S.t, S.w, S.h, 3 * u), form = blur(S.t, S.w, S.h, 26 * u);
      const pass = [[-0.62, 0.16], [0.5, 0.42], [-1.35, 0.62], [0.05, 0.8]].map(([a, from], k) => stripes(S,
        (x, y, i) => (y * Math.cos(a) - x * Math.sin(a) + (N(x / 90 / u + k * 20, y / 90 / u) - 0.5) * 16 * u - form[i] * 26 * u) / (8.5 * u),
        (x, y, i) => { const v = f[i] - from + (K(x / 14 / u + k * 31, y / 14 / u) - 0.5) * 0.16; return v <= 0 ? 0 : Math.min(0.36, 0.1 + v * 0.9); }));
      pixels(S, (x, y, i) => { let c = 0; for (const s of pass) c = Math.max(c, s(x, y, i)); return c * S.m[i]; }); outline(S, 2);
    },
    pointillism(S) { // dots of pure filament colour that mix in the eye
      const { w, h, u, g, R } = S, f = blur(S.t, w, h, 3 * u), at = (x, y) => (y | 0) * w + (x | 0);
      const C = S.colors || { light: ["paper", "silver", "sage"], mid: ["sage", "silver", "green", "cobalt"], dark: ["cobalt", "ink", "green", "ink"] }, white = rgb("paper");
      for (const back of [1, 0]) for (const [x, y] of scatter(S, (x, y) => (S.m[at(x, y)] < 0.5 ? 0 : (back ? 5.4 : 4.6) * u), 4.6 * u, Math.round(w * h / (u * u) / 5))) {
        const v = clamp(f[at(x, y)] + (R() - 0.5) * 0.24), set = v < 0.3 ? C.light : v < 0.64 ? C.mid : C.dark, c = rgb(set[(R() * set.length) | 0]);
        g.fillStyle = css(mix(c, white, v < 0.3 ? 0.35 : R() * 0.22)); g.beginPath(); g.arc(x, y, (3.1 + R() * 1.3) * u, 0, 7); g.fill();
      }
    },
    cutpaper(S) { // stacked sheets with real drop shadows
      const { w, h, u, g } = S, N = noise(S.seed), F = noise(S.seed + 2), f = blur(S.t, w, h, 10 * u), L = [-1, 0.27, 0.46, 0.66];
      L.forEach((l, k) => {
        const c = makeCanvas(w, h), q = Object.assign({}, S, { g: c.getContext("2d") }), col = shade(S, [0.12, 0.36, 0.6, 0.86][k]);
        pixels(q, (x, y, i) => { const e = l < 0 ? 1 : smooth(-0.012, 0.012, f[i] - l); if (!e) return 0; const p = (F((x + y * 0.4) / 9 / u, y / 1.6 / u) + N(x / 2 / u, y / 2 / u) - 1) * 9; return [col[0] + p, col[1] + p, col[2] + p, e * S.m[i]]; });
        if (k || S.cut) { g.shadowColor = "rgba(21,21,20,.62)"; g.shadowBlur = 11 * u; g.shadowOffsetX = 3 * u; g.shadowOffsetY = 6 * u; }
        g.drawImage(c, 0, 0); g.shadowColor = "transparent";
      });
    },
  };

  function render(name, source, opts = {}) {
    if (!DRAW[name]) throw new Error(`No style called "${name}". Pick one of: ${Object.keys(DRAW).join(", ")}`);
    const o = Object.assign({ width: 1080, height: 1080, paper: "paper", detail: 1, seed: 7, contrast: 1, gamma: 1, invert: false, levels: true, focus: [0.5, 0.5], fit: "cover", pad: 0.1 }, STYLES[name], opts);
    const c = makeCanvas(o.width, o.height), g = c.getContext("2d"), src = read(source, o);
    // u is the unit everything is sized in, so a style looks the same at any export size
    const S = { g, w: o.width, h: o.height, u: Math.min(o.width, o.height) / 1000 / o.detail, R: rng(o.seed), seed: o.seed, ink: rgb(o.ink), ink2: o.ink2 && rgb(o.ink2), paper: rgb(o.paper || "paper"), colors: o.colors, plain: typeof source === "function", ...src };
    DRAW[name](S);
    if (o.paper) { g.globalCompositeOperation = "destination-over"; g.fillStyle = css(S.paper); g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = "source-over"; }
    return c;
  }
  const api = { STYLES, COLORS, names: Object.keys(STYLES), render, ramp };
  if (typeof window !== "undefined") window.PrintStyles = api;
  if (typeof module !== "undefined") module.exports = api;
})();

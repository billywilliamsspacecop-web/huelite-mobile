// The depth solve. Port of the desktop's core/solve.py - see that file for
// the reasoning. In short: filament order is fixed, every pixel gets one
// integer height, and the colour at height h is determined by the stack
// below it. So we precompute one colour per height (the LUT) and map
// every pixel to its nearest entry. No blurring happens after this.

import * as shape from "./shape.js";

const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
].map((row) => row.map((v) => v / 64 - 0.5));

export function hexToRgb(value) {
  const v = value.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
}

export function rgbToHex(rgb) {
  return "#" + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c)))
    .toString(16).padStart(2, "0").toUpperCase()).join("");
}

// Python's round() is round-half-to-even; match it so band tints agree
// with the desktop at exact .5 boundaries.
function roundHalfEven(x) {
  const f = Math.floor(x), d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/** The bands to stack, bottom to top. Normally one per filament, in the filament order. With a
 *  repeat stack (`stack`: [{slot, layers}]) a filament can come back, e.g. white under each colour,
 *  and the stack decides the order and the thickness. A band is a filament plus its layer count. */
export function bandsOf(s) {
  const st = s && s.stack;
  if (!Array.isArray(st) || !st.length) return s.filaments;
  const out = [];
  for (const e of st) {
    const f = s.filaments.find((x) => x.slot === e.slot);
    if (f) out.push({ ...f, band_layers: Math.max(0, e.layers | 0) });
  }
  return out.length ? out : s.filaments;
}

/** Colour of the print at every possible height, and the slot that owns
 *  each layer. lut is an array of [r, g, b]. */
export function buildLut(filaments, layerHeight, mode = "solid") {
  let current = hexToRgb(filaments[0].hex);
  const lut = [current.slice()];
  const owner = [filaments[0].slot];
  for (const fil of filaments) {
    const colour = hexToRgb(fil.hex);
    const td = Math.max(1e-4, Number(fil.td_mm ?? 1));
    const alpha = Math.min(1, Math.max(0, layerHeight / td));
    const nT = Math.min(3, Math.max(1, roundHalfEven(td / layerHeight * 0.25)));
    for (let k = 0; k < (fil.band_layers | 0); k++) {
      const wgt = mode === "solid" ? (k >= nT ? 1 : 0.6 + 0.4 * k / nT) : alpha;
      current = current.map((c, i) => colour[i] * wgt + c * (1 - wgt));
      lut.push(current.slice());
      owner.push(fil.slot);
    }
  }
  return { lut, owner };
}

/** The same stack as buildLut, but as weights: lut[k] = sum over slots of
 *  weights[k][slot] * colour[slot]. Every row is a convex mix of the
 *  filament colours, which is what lets fitFilaments solve for the colours
 *  directly instead of guessing. */
export function lutWeights(filaments, layerHeight, mode = "solid") {
  const n = filaments.length;
  let cur = new Float64Array(n);
  cur[0] = 1;
  const rows = [cur.slice()];
  filaments.forEach((fil, i) => {
    const td = Math.max(1e-4, Number(fil.td_mm ?? 1));
    const alpha = Math.min(1, Math.max(0, layerHeight / td));
    const nT = Math.min(3, Math.max(1, roundHalfEven(td / layerHeight * 0.25)));
    for (let k = 0; k < (fil.band_layers | 0); k++) {
      const wgt = mode === "solid" ? (k >= nT ? 1 : 0.6 + 0.4 * k / nT) : alpha;
      cur = cur.map((c) => c * (1 - wgt));
      cur[i] += wgt;
      rows.push(cur.slice());
    }
  });
  return rows;
}

/** Map every pixel to the height whose colour is closest (redmean).
 *  rgba is ImageData.data; returns a Uint16Array of heights. */
export function solveHeights(rgba, w, h, lut, { dither = true, amount = 1, bias = null } = {}) {
  const n = lut.length;
  const L = new Float32Array(n * 3);
  lut.forEach((c, i) => { L[i * 3] = c[0]; L[i * 3 + 1] = c[1]; L[i * 3 + 2] = c[2]; });
  let amp = 0;
  if (dither && amount > 0 && n > 1) {
    const steps = [];
    for (let i = 1; i < n; i++) {
      steps.push(Math.hypot(L[i * 3] - L[i * 3 - 3], L[i * 3 + 1] - L[i * 3 - 2], L[i * 3 + 2] - L[i * 3 - 1]));
    }
    steps.sort((a, b) => a - b);
    // numpy's median averages the middle pair on an even count
    const m = steps.length;
    amp = m % 2 ? steps[m >> 1] : (steps[m / 2 - 1] + steps[m / 2]) / 2;
    amp *= amount;
  }
  // the first filament's own layers (same colour as the base): nothing sits under them
  let baseRun = 0;
  while (baseRun + 1 < n && L[baseRun * 3 + 3] === L[0] && L[baseRun * 3 + 4] === L[1] && L[baseRun * 3 + 5] === L[2]) baseRun++;
  const out = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) {
    const brow = BAYER8[y % 8];
    for (let x = 0; x < w; x++) {
      const p = y * w + x, i = p * 4;
      const t = amp ? brow[x % 8] * amp : 0;
      const r = rgba[i] + t, g = rgba[i + 1] + t, b = rgba[i + 2] + t;
      let best = 0, bestD = Infinity;
      for (let k = 0; k < n; k++) {
        const lr = L[k * 3], lg = L[k * 3 + 1], lb = L[k * 3 + 2];
        const rbar = (r + lr) * 0.5;
        const dr = r - lr, dg = g - lg, db = b - lb;
        let d = (2 + rbar / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rbar) / 256) * db * db;
        if (bias) d *= bias[k];
        // an exact tie goes to the later entry (above the first filament's run): with a repeat stack the
        // same colour can sit in several bands, and the topmost one gives the whole stack of it
        if (d < bestD || (d === bestD && k > baseRun)) { bestD = d; best = k; }
      }
      // Solid bands repeat one colour for every layer of a band, so a pixel that matches it exactly
      // ties across all of them, and the first (lowest) one won: a 7-layer white band printed only
      // 2 layers of white, see-through over the colour under it, and the layers setting did nothing.
      // Take the top of the tie so the pixel gets the whole band. The first filament's run is left
      // alone: nothing sits under it, and it would only lift every dark pixel for no reason.
      if (best > baseRun) {
        while (best + 1 < n && L[best * 3 + 3] === L[best * 3] && L[best * 3 + 4] === L[best * 3 + 1] && L[best * 3 + 5] === L[best * 3 + 2]) best++;
      }
      out[p] = best;
    }
  }
  return out;
}

// ---- colour reach. Every pixel takes the filament tone it is closest to, so a filament with
// more layers (or a colour close to the photo's) claims more of the picture. Reach tilts that:
// a filament at +100 counts as twice as close as it really is, at -100 twice as far. An exact
// match always still wins, so it only decides the in-between pixels.

/** Per-tone distance multipliers from each filament's `reach` (-100..100), or null when all are 0. */
export function reachBias(filaments, owner) {
  const by = new Map(filaments.map((f) => [f.slot, Math.max(-100, Math.min(100, Number(f.reach) || 0))]));
  if (![...by.values()].some((r) => r)) return null;
  const b = new Float32Array(owner.length);
  owner.forEach((slot, k) => { b[k] = Math.pow(4, -(by.get(slot) || 0) / 100); });
  return b;
}

// ---- colour rules: "everything close to this colour in the photo gets less colour, or becomes
// slot N's tone". Closeness is measured in Lab (how different two colours look), and "any shade"
// compares only the hue and richness so a dark purple and a light purple both count.

const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const labF = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
export function rgbToLab(r, g, b) {
  const R = LIN[r | 0], G = LIN[g | 0], B = LIN[b | 0];
  const fx = labF((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const fy = labF(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const fz = labF((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const labCache = new WeakMap();
/** Lab of every pixel (L, a, b interleaved), kept per pixel array so tweaking a rule doesn't redo it. */
export function labOf(rgba) {
  let lab = labCache.get(rgba);
  if (!lab) {
    const n = rgba.length >> 2;
    lab = new Float32Array(n * 3);
    for (let p = 0; p < n; p++) {
      const [L, a, b] = rgbToLab(rgba[p * 4], rgba[p * 4 + 1], rgba[p * 4 + 2]);
      lab[p * 3] = L; lab[p * 3 + 1] = a; lab[p * 3 + 2] = b;
    }
    labCache.set(rgba, lab);
  }
  return lab;
}
export const ruleActive = (r) => !!r && /^#[0-9a-f]{6}$/i.test(r.hex || "") && (r.tol || 0) > 0 &&
  (r.action === "slot" ? (r.slot | 0) >= 1 : (r.amount ?? 100) > 0);
/** How much each pixel belongs to the rule: 1 = right on the colour, 0 = outside the tolerance. */
export function ruleWeights(lab, n, rule, out = new Float32Array(n)) {
  const [L0, a0, b0] = rgbToLab(...hexToRgb(rule.hex));
  const R = Math.max(0.5, rule.tol * 0.6), lo = R * 0.55, any = rule.shade !== "this";
  for (let p = 0; p < n; p++) {
    const da = lab[p * 3 + 1] - a0, db = lab[p * 3 + 2] - b0;
    const d = any ? Math.hypot(da, db) : Math.hypot(lab[p * 3] - L0, da, db);
    if (d >= R) { out[p] = 0; continue; }
    const t = d <= lo ? 0 : (d - lo) / (R - lo);
    out[p] = 1 - t * t * (3 - 2 * t);
  }
  return out;
}
/** The photo with the colour rules applied (a copy; the same array back when there are none).
 *  toneFor(slot) is the [r,g,b] that slot's band prints as at its top. */
export function applyColourRules(rgba, rules, toneFor) {
  const act = (rules || []).filter(ruleActive);
  if (!act.length) return rgba;
  const n = rgba.length >> 2, lab = labOf(rgba), out = new Uint8ClampedArray(rgba);
  const wts = new Float32Array(n);
  for (const r of act) {
    ruleWeights(lab, n, r, wts);
    const tone = r.action === "slot" ? toneFor(r.slot | 0) : null;
    if (r.action === "slot" && !tone) continue;
    const amt = (r.amount ?? 100) / 100;
    for (let p = 0; p < n; p++) {
      const c = wts[p];
      if (!c) continue;
      const i = p * 4;
      if (tone) {
        out[i] += (tone[0] - out[i]) * c; out[i + 1] += (tone[1] - out[i + 1]) * c; out[i + 2] += (tone[2] - out[i + 2]) * c;
      } else {
        const l = 0.299 * out[i] + 0.587 * out[i + 1] + 0.114 * out[i + 2], t = c * amt;
        out[i] += (l - out[i]) * t; out[i + 1] += (l - out[i + 1]) * t; out[i + 2] += (l - out[i + 2]) * t;
      }
    }
  }
  return out;
}

// ---- print-sized detail. The printer lays lines about 0.4 mm wide, so a colour decision per
// 0.1-0.2 mm pixel (and a dither pattern at that scale) can't be printed: the slicer drops the
// thin specks, highlights vanish and backgrounds smear. Solving in blocks about the size of a line
// keeps every dot printable, so what the preview shows is what Studio slices.

/** Pixels per block side for a smallest-detail size (mm) at a pixel size (mm): 1 = off. */
export const detailBlock = (detailMm, pxMm) => (detailMm > 0 && pxMm > 0 ? Math.max(1, Math.ceil(0.9 * detailMm / pxMm)) : 1);

/** The image averaged in f x f blocks (only pixels inside the outline count, when there is one). */
export function blockAverage(rgba, mask, w, h, f) {
  const w2 = Math.ceil(w / f), h2 = Math.ceil(h / f), out = new Uint8ClampedArray(w2 * h2 * 4);
  for (let by = 0; by < h2; by++) for (let bx = 0; bx < w2; bx++) {
    let r = 0, g = 0, b = 0, n = 0, ra = 0, ga = 0, ba = 0, na = 0;
    for (let y = by * f; y < Math.min(h, by * f + f); y++) for (let x = bx * f; x < Math.min(w, bx * f + f); x++) {
      const p = y * w + x, i = p * 4;
      ra += rgba[i]; ga += rgba[i + 1]; ba += rgba[i + 2]; na++;
      if (!mask || mask[p]) { r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
    }
    const o = (by * w2 + bx) * 4;
    out[o] = n ? r / n : ra / na; out[o + 1] = n ? g / n : ga / na; out[o + 2] = n ? b / n : ba / na; out[o + 3] = 255;
  }
  return { data: out, w: w2, h: h2 };
}

/** Block heights back out to the full-size grid. */
export function blockExpand(small, w2, h2, f, w, h) {
  const out = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = Math.min(h2 - 1, Math.floor(y / f)) * w2;
    for (let x = 0; x < w; x++) out[y * w + x] = small[row + Math.min(w2 - 1, Math.floor(x / f))];
  }
  return out;
}

/** Tall features get a sloped foundation instead of a sheer wall. */
export function applySlope(heights, w, h, pxMm, runMmPerLayer, maxIter = 600) {
  if (runMmPerLayer <= 0) return heights;
  const step = pxMm / runMmPerLayer;
  const diag = step * 1.4142;
  let cur = Float32Array.from(heights);
  const dirs = [[1, 0, step], [-1, 0, step], [0, 1, step], [0, -1, step],
                [1, 1, diag], [1, -1, diag], [-1, 1, diag], [-1, -1, diag]];
  for (let it = 0; it < maxIter; it++) {
    const prev = cur;
    cur = prev.slice();
    for (const [dy, dx, cost] of dirs) {
      const y0 = Math.max(0, -dy), y1 = h - Math.max(0, dy);
      const x0 = Math.max(0, -dx), x1 = w - Math.max(0, dx);
      for (let y = y0; y < y1; y++) {
        let s = y * w + x0, d = (y + dy) * w + x0 + dx;
        for (let x = x0; x < x1; x++, s++, d++) {
          const v = prev[s] - cost;
          if (v > cur[d]) cur[d] = v;
        }
      }
    }
    let same = true;
    for (let i = 0; i < cur.length; i++) if (cur[i] !== prev[i]) { same = false; break; }
    if (same) break;
  }
  const out = new Uint16Array(heights.length);
  for (let i = 0; i < out.length; i++) out[i] = roundHalfEven(cur[i]);
  return out;
}

/** Zero everything outside the outline. */
export function applyMask(heights, mask) {
  if (!mask) return heights;
  const out = heights.slice();
  for (let i = 0; i < out.length; i++) if (!mask[i]) out[i] = 0;
  return out;
}

/** A frame around the plate - or around the outline, when there is one. */
export function applyBorder(heights, w, h, { widthPx, mode, rimLayers, maxLayers, mask = null }) {
  if (widthPx <= 0 || mode === "none") return heights;
  const value = mode === "raised" ? Math.min(maxLayers, Math.max(0, rimLayers)) : 0;
  const out = heights.slice();
  if (mask) {
    const r = shape.rim(mask, w, h, widthPx);
    for (let i = 0; i < out.length; i++) if (r[i]) out[i] = value;
    return out;
  }
  const b = widthPx;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y < b || y >= h - b || x < b || x >= w - b) out[y * w + x] = value;
    }
  }
  return out;
}

export const layersForMm = (mm, lh) => Math.max(0, roundHalfEven(mm / Math.max(1e-6, lh)));

export function bandEndLayer(filaments, slot) {
  let total = 0;
  for (const f of filaments) {
    total += f.band_layers | 0;
    if (f.slot === slot) return total;
  }
  return total;
}

export function swapPlan(filaments, layerHeight, baseLayers) {
  const plan = [];
  let layer = baseLayers;
  filaments.forEach((fil, i) => {
    let bands = fil.band_layers | 0;
    if (i === 0) { bands += baseLayers; layer = 0; }
    if (bands <= 0) return;
    plan.push({
      slot: fil.slot, name: fil.name || `Slot ${fil.slot}`, hex: fil.hex,
      start_layer: layer, layers: bands,
      start_z_mm: +(layer * layerHeight).toFixed(3),
      end_z_mm: +((layer + bands) * layerHeight).toFixed(3),
    });
    layer += bands;
  });
  return plan;
}

export function totals(filaments, layerHeight, baseLayers) {
  const colour = filaments.reduce((s, f) => s + (f.band_layers | 0), 0);
  const total = colour + baseLayers;
  return {
    colour_layers: colour, total_layers: total,
    base_mm: +(baseLayers * layerHeight).toFixed(3),
    total_mm: +(total * layerHeight).toFixed(3),
  };
}

export function rigidityNote(baseMm, thinnestMm, widthMm) {
  const span = Math.max(1, widthMm);
  if (thinnestMm < 1.0) return "thin - likely to curl or warp";
  if (thinnestMm < 1.6 && span > 120) return "thin for this size - consider a deeper base";
  if (thinnestMm < 1.6) return "workable, a deeper base prints flatter";
  if (thinnestMm >= 2.4) return "rigid";
  return "good";
}

export function distinctColours(lut, threshold = 2) {
  if (lut.length < 2) return lut.length;
  let keep = 1, last = lut[0];
  for (const c of lut.slice(1)) {
    if (Math.hypot(c[0] - last[0], c[1] - last[1], c[2] - last[2]) > threshold) { keep++; last = c; }
  }
  return keep;
}

/** n representative colours from the pixels inside the outline, darkest
 *  first.
 *
 *  Pixels are binned coarsely and bins too small to matter (JPEG noise,
 *  anti-aliased edges) are dropped. Seeds are then picked farthest-first
 *  among the bins that are left, so a small but real area - black lettering
 *  on a red badge - still gets a slot instead of the big colour taking
 *  three. A few k-means passes then settle each seed on its cluster's
 *  true average. Deterministic: the same photo always gives the same
 *  colours. */
export function importColours(rgba, mask, n) {
  const total = rgba.length / 4;
  const stride = Math.max(1, Math.floor(total / 80000));
  const px = [];
  for (let p = 0; p < total; p += stride) {
    if (mask && !mask[p]) continue;
    px.push(rgba[p * 4], rgba[p * 4 + 1], rgba[p * 4 + 2]);
  }
  const count = px.length / 3;
  if (!count) return [];

  // 4 bits per channel: 4096 bins
  const bins = new Map();
  for (let i = 0; i < count; i++) {
    const key = ((px[i * 3] >> 4) << 8) | ((px[i * 3 + 1] >> 4) << 4) | (px[i * 3 + 2] >> 4);
    let b = bins.get(key);
    if (!b) bins.set(key, (b = [0, 0, 0, 0]));
    b[0] += px[i * 3]; b[1] += px[i * 3 + 1]; b[2] += px[i * 3 + 2]; b[3]++;
  }
  const all = [...bins.values()].map((b) => [b[0] / b[3], b[1] / b[3], b[2] / b[3], b[3]])
    .sort((a, b) => b[3] - a[3]);
  const keep = all.filter((c) => c[3] >= count * 0.01);

  const dist = (a, b) => {
    const rbar = (a[0] + b[0]) * 0.5, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return (2 + rbar / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rbar) / 256) * db * db;
  };
  const seeds = [(keep[0] || all[0]).slice(0, 3)];
  // significant colours first; if the picture has fewer than n of them,
  // fill the remaining slots from everything, so no slot is left on a
  // stock colour that isn't in the picture at all
  for (const cand of [keep, all]) {
    while (seeds.length < n) {
      let best = null, bestD = -1;
      for (const c of cand) {
        let d = Infinity;
        for (const s of seeds) d = Math.min(d, dist(c, s));
        if (d > bestD) { bestD = d; best = c; }
      }
      if (!best || bestD < 1) break;
      seeds.push(best.slice(0, 3));
    }
  }

  for (let iter = 0; iter < 8; iter++) {
    const acc = seeds.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < count; i++) {
      const q = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
      let k = 0, kd = Infinity;
      seeds.forEach((s, j) => { const d = dist(q, s); if (d < kd) { kd = d; k = j; } });
      acc[k][0] += q[0]; acc[k][1] += q[1]; acc[k][2] += q[2]; acc[k][3]++;
    }
    acc.forEach((a, j) => { if (a[3]) seeds[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return seeds.sort((a, b) => lum(a) - lum(b)).map(rgbToHex);
}

/** Choose the filament colours that make the *printed* stack look most like
 *  the photo.
 *
 *  importColours finds the photo's own colours, but a stack does not print
 *  its swatches: in translucent mode a light, high-TD filament never gets
 *  opaque within its band, so the top of the stack comes out darker and
 *  greyer than the colour that was picked (a #8DA573 green topped out at a
 *  muddy #6F6F61). Because every tone in the stack is a fixed mix of the
 *  filament colours (lutWeights), the best colours are a small linear
 *  least-squares problem: assign each pixel to its nearest tone, solve for
 *  the colours that bring those tones closest to their pixels, repeat.
 *  Colours are kept inside 0..255, so where the stack simply cannot reach a
 *  tone it gets as close as it can. Solid bands reduce to plain averaging.
 *
 *  Returns hex colours, one per filament (unchanged for a slot with no
 *  layers), starting from `start` (hex list; defaults to the filaments'). */
export function fitFilaments(rgba, mask, filaments, layerHeight, mode = "solid",
                             { start = null, rounds = 8 } = {}) {
  const N = filaments.length;
  const total = rgba.length / 4;
  const stride = Math.max(1, Math.floor(total / 24000));
  const px = [];
  for (let p = 0; p < total; p += stride) {
    if (mask && !mask[p]) continue;
    px.push(rgba[p * 4], rgba[p * 4 + 1], rgba[p * 4 + 2]);
  }
  const count = px.length / 3;
  const colours = (start || filaments.map((f) => f.hex)).map(hexToRgb);
  if (!count || !N) return colours.map(rgbToHex);

  const W = lutWeights(filaments, layerHeight, mode);
  const K = W.length;
  const used = filaments.map((f) => (f.band_layers | 0) > 0);

  for (let round = 0; round < rounds; round++) {
    // the stack's tones for the colours as they stand
    const L = W.map((row) => [0, 1, 2].map((c) => row.reduce((s, wt, i) => s + wt * colours[i][c], 0)));
    // nearest tone per pixel, same metric the solve uses
    const cnt = new Float64Array(K);
    const sum = new Float64Array(K * 3);
    for (let i = 0; i < count; i++) {
      const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2];
      let best = 0, bestD = Infinity;
      for (let k = 0; k < K; k++) {
        const lr = L[k][0], lg = L[k][1], lb = L[k][2];
        const rbar = (r + lr) * 0.5, dr = r - lr, dg = g - lg, db = b - lb;
        const d = (2 + rbar / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rbar) / 256) * db * db;
        if (d < bestD) { bestD = d; best = k; }
      }
      cnt[best]++; sum[best * 3] += r; sum[best * 3 + 1] += g; sum[best * 3 + 2] += b;
    }
    // normal equations: A = sum cnt[k] w w^T, rhs = sum w * (sum of pixels at k)
    const A = Array.from({ length: N }, () => new Float64Array(N));
    const rhs = [0, 1, 2].map(() => new Float64Array(N));
    for (let k = 0; k < K; k++) {
      if (!cnt[k]) continue;
      const w = W[k];
      for (let i = 0; i < N; i++) {
        if (!w[i]) continue;
        for (let j = 0; j < N; j++) A[i][j] += cnt[k] * w[i] * w[j];
        for (let c = 0; c < 3; c++) rhs[c][i] += w[i] * sum[k * 3 + c];
      }
    }
    // a whisper of pull toward where each colour already is, so a slot the
    // photo barely uses doesn't swing to an extreme
    const ridge = count * 1e-3;
    for (let i = 0; i < N; i++) {
      A[i][i] += ridge;
      for (let c = 0; c < 3; c++) rhs[c][i] += ridge * colours[i][c];
    }
    // box-constrained least squares by projected Gauss-Seidel
    for (let c = 0; c < 3; c++) {
      const x = colours.map((col) => col[c]);
      for (let sweep = 0; sweep < 60; sweep++) {
        for (let i = 0; i < N; i++) {
          if (!used[i]) continue;
          let v = rhs[c][i];
          for (let j = 0; j < N; j++) if (j !== i) v -= A[i][j] * x[j];
          x[i] = Math.min(255, Math.max(0, v / A[i][i]));
        }
      }
      colours.forEach((col, i) => { col[c] = x[i]; });
    }
  }
  return colours.map(rgbToHex);
}

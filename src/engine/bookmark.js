// The bookmark's front: a flat picture drawn from a line-art design and a verse instead of a photo.
// It is made in exactly the filaments' colours (background, art, text) and every pixel is snapped to
// one of them, so the solve matches each pixel to a filament and no in-between colours appear.

import { designCoverage } from "./lineart.js";
import { BOOKMARK_DEFAULTS } from "../state.js";
import { placeBraille, BORDER_MM, DOT } from "./braille.js";

export { BOOKMARK_DEFAULTS, cleanBookmark } from "../state.js";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) || 0);

/** Wrap text to a width in pixels with the context's current font. */
function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text).split(/\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Draw on a see-through layer with `draw(ctx)`, then set each pixel it covers at least half of to `colour`
 *  (2026-12-21). Drawing text straight onto the front left grey edge pixels, and the final snap sent those to
 *  whichever filament was nearest, often the line colour: blue specks round white words. */
export function stampCoverage(alpha, d, colour) {
  for (let p = 0, i = 0; p < alpha.length; p++, i += 4) if (alpha[p] >= 128) { d[i] = colour[0]; d[i + 1] = colour[1]; d[i + 2] = colour[2]; d[i + 3] = 255; }
}
function stamp(ctx, w, h, colour, draw) {
  const layer = document.createElement("canvas");
  layer.width = w; layer.height = h;
  const lc = layer.getContext("2d", { willReadFrequently: true });
  draw(lc);
  const src = lc.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
  for (let p = 0; p < alpha.length; p++) alpha[p] = src[p * 4 + 3];
  const img = ctx.getImageData(0, 0, w, h);
  stampCoverage(alpha, img.data, colour);
  ctx.putImageData(img, 0, 0);
}

/** Draw the front. `filaments` is the project's [{ slot, hex }]; px = mm per pixel.
 *  Returns { canvas, textBottomMm } (where the text ends, so a slider can show room left). */
export function renderFront(bm, filaments, { widthMm, heightMm, px = 0.125, braille = null } = {}) {
  const w = Math.max(8, Math.round(widthMm / px)), h = Math.max(8, Math.round(heightMm / px));
  const hexOf = (slot) => (filaments.find((f) => f.slot === slot) || filaments[0]).hex;
  const pal = [rgb(hexOf(bm.bg_slot)), rgb(hexOf(bm.art_slot)), rgb(hexOf(bm.text_slot))];
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = hexOf(bm.bg_slot);
  ctx.fillRect(0, 0, w, h);

  // the design: coverage 0..1, drawn in the art colour
  let thin = Infinity;
  if (bm.design) {
    const { cov, thinnest: t } = designCoverage(bm.design, { w, h, px, widthMm, heightMm, seed: 0, weight: bm.weight,
      zoom: bm.zoom, shiftX: bm.shift_x, shiftY: bm.shift_y });
    thin = t;
    const img = ctx.getImageData(0, 0, w, h), d = img.data, a = pal[1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = cov[y * w + (bm.mirror ? w - 1 - x : x)];
      if (c > 0.5) { const i = (y * w + x) * 4; d[i] = a[0]; d[i + 1] = a[1]; d[i + 2] = a[2]; }
    }
    ctx.putImageData(img, 0, 0);
  }

  // a frame line round the front, flush with everything else
  if (bm.frame_mm > 0) stamp(ctx, w, h, pal[1], (c) => {
    const lw = bm.frame_mm / px, inset = 1.8 / px + lw / 2;
    c.strokeStyle = "#000"; c.lineWidth = lw; c.lineJoin = "round";
    const r = Math.max(0, 3 / px - inset);
    c.beginPath();
    c.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r);
    c.stroke();
  });

  // the verse: the reference on top, the verse under it, centred, on a clear patch of the background colour
  let textBottom = 0;
  if ((bm.ref || bm.verse).trim()) {
    // with braille the 7 mm border is the dots' (2026-12-28): the words keep 1.5 mm clear of it
    const brOn = !!braille?.text?.trim();
    const size = bm.text_mm / px, margin = Math.max(2, (brOn ? BORDER_MM + 1.5 : 2.5) / px), maxW = w - 2 * margin;
    const font = (mult, wt) => `${wt} ${size * mult}px "JetBrains Mono Variable", ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
    ctx.font = font(1.12, 800);
    const refLines = bm.ref.trim() ? wrap(ctx, bm.ref.trim(), maxW) : [];
    ctx.font = font(1, 800);
    const verseLines = bm.verse.trim() ? wrap(ctx, bm.verse.trim(), maxW) : [];
    const items = [...refLines.map((t) => ({ t, m: 1.12, wt: 800 })), ...verseLines.map((t) => ({ t, m: 1, wt: 800 }))];
    const gap = size * 0.28;
    let y = bm.text_y / px;
    const top = y;
    for (const it of items) { y += size * it.m * 1.18 + gap; }
    const bottom = y;
    // clear patch behind the block, on whole pixels so its edges stay the background colour
    const y0 = Math.max(0, Math.floor(top - size * 0.35)), y1 = Math.min(h, Math.ceil(bottom + size * 0.2));
    ctx.fillStyle = hexOf(bm.bg_slot);
    ctx.fillRect(Math.floor(margin * 0.5), y0, Math.ceil(w - margin), y1 - y0);
    // the words: drawn on their own layer, then set in the text colour wherever they cover half a pixel
    stamp(ctx, w, h, pal[2], (c) => {
      c.textAlign = "center"; c.textBaseline = "top"; c.fillStyle = "#000";
      let yy = top;
      for (const it of items) {
        c.font = font(it.m, it.wt);
        c.fillText(it.t, w / 2, yy, maxW);
        yy += size * it.m * 1.18 + gap;
      }
    });
    textBottom = bottom * px;
  }

  // braille: the dots in the text colour, where they stand up from the border (the model raises them: mesh dots)
  if (braille?.text?.trim()) {
    const pl = placeBraille(braille, { widthMm, heightMm, bookmark: true });
    stamp(ctx, w, h, pal[2], (c) => { c.fillStyle = "#000";
      for (const d of pl.dots) { c.beginPath(); c.arc(d.x / px, d.y / px, DOT / 2 / px, 0, Math.PI * 2); c.fill(); } });
  }

  // snap every pixel to the nearest of the three colours (anti-aliased edges would otherwise print as other tones)
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let best = 0, bd = Infinity;
    for (let k = 0; k < 3; k++) {
      const dr = d[i] - pal[k][0], dg = d[i + 1] - pal[k][1], db = d[i + 2] - pal[k][2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bd) { bd = dist; best = k; }
    }
    d[i] = pal[best][0]; d[i + 1] = pal[best][1]; d[i + 2] = pal[best][2]; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, textBottomMm: textBottom, thinnestMm: thin };
}

/** Heights for a drawn front (2026-12-21): every pixel is exactly one filament's colour (renderFront snaps them),
 *  so each takes the top layer of that filament's band, with no colour matching, blending or dither in between.
 *  Matching by colour, as for a photo, averaged letter edges into in-between shades that printed as specks of
 *  the middle filament on the white words. bands: solve.bandsOf(s); bandEnd(slot): solve.bandEndLayer(bands, slot). */
export function exactHeights(rgba, w, h, bands, bandEnd) {
  const used = bands.filter((b) => (b.band_layers | 0) > 0);
  const pal = used.map((b) => ({ c: rgb(b.hex), z: bandEnd(b.slot) }));
  const out = new Uint16Array(w * h);
  if (!pal.length) return out;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    let best = pal[0], bd = Infinity;
    for (const q of pal) {
      const dr = rgba[i] - q.c[0], dg = rgba[i + 1] - q.c[1], db = rgba[i + 2] - q.c[2], d = dr * dr + dg * dg + db * db;
      if (d < bd) { bd = d; best = q; }
    }
    out[p] = best.z;
  }
  return out;
}

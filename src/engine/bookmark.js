// The bookmark's front: a flat picture drawn from a line-art design and a verse instead of a photo.
// It is made in exactly the filaments' colours (background, art, text) and every pixel is snapped to
// one of them, so the solve matches each pixel to a filament and no in-between colours appear.

import { designCoverage } from "./lineart.js";
import { BOOKMARK_DEFAULTS } from "../state.js";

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

/** Draw the front. `filaments` is the project's [{ slot, hex }]; px = mm per pixel.
 *  Returns { canvas, textBottomMm } (where the text ends, so a slider can show room left). */
export function renderFront(bm, filaments, { widthMm, heightMm, px = 0.125 } = {}) {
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
  if (bm.frame_mm > 0) {
    const lw = bm.frame_mm / px, inset = 1.8 / px + lw / 2;
    ctx.strokeStyle = hexOf(bm.art_slot); ctx.lineWidth = lw; ctx.lineJoin = "round";
    const r = Math.max(0, 3 / px - inset);
    ctx.beginPath();
    ctx.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r);
    ctx.stroke();
  }

  // the verse: the reference on top, the verse under it, centred, on a clear patch of the background colour
  let textBottom = 0;
  if ((bm.ref || bm.verse).trim()) {
    const size = bm.text_mm / px, margin = Math.max(2, 2.5 / px), maxW = w - 2 * margin;
    const font = (mult, wt) => `${wt} ${size * mult}px "JetBrains Mono Variable", ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
    ctx.font = font(1.12, 800);
    const refLines = bm.ref.trim() ? wrap(ctx, bm.ref.trim(), maxW) : [];
    ctx.font = font(1, 700);
    const verseLines = bm.verse.trim() ? wrap(ctx, bm.verse.trim(), maxW) : [];
    const items = [...refLines.map((t) => ({ t, m: 1.12, wt: 800 })), ...verseLines.map((t) => ({ t, m: 1, wt: 700 }))];
    const gap = size * 0.28;
    let y = bm.text_y / px;
    const top = y;
    for (const it of items) { y += size * it.m * 1.18 + gap; }
    const bottom = y;
    // clear patch behind the block
    ctx.fillStyle = hexOf(bm.bg_slot);
    ctx.fillRect(margin * 0.5, Math.max(0, top - size * 0.35), w - margin, Math.min(h, bottom + size * 0.2) - Math.max(0, top - size * 0.35));
    ctx.fillStyle = hexOf(bm.text_slot);
    y = top;
    for (const it of items) {
      ctx.font = font(it.m, it.wt);
      ctx.fillText(it.t, w / 2, y, maxW);
      y += size * it.m * 1.18 + gap;
    }
    textBottom = bottom * px;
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

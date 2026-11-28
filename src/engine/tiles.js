// Big prints in pieces. A print larger than the A1's plate is cut into a grid
// of pieces that join with jigsaw tabs: along every seam, each piece segment
// has one round tab on a neck, poking into its neighbour, alternating sides so
// the pieces lock both ways. Everything here works on the solved height map's
// pixels: a pixel belongs to exactly one piece, so the pieces fit back
// together with no gaps or overlaps (the fit clearance comes from Studio's
// X-Y contour compensation, set in the 3MF).

// the tab, in mm: a neck from the seam to a round head inside the neighbour
export const TAB = { neck: 5.5, head: 5.5, reach: 6.5 };   // neck width, head radius, seam to head centre
const TAB_DEPTH = TAB.reach + TAB.head;                      // how far a tab pokes past its seam

// The A1 plate takes a piece up to 240 mm deep, but only about 200 mm wide:
// the prime tower needs the plate's right-hand side (see bambu3mf.placement).
export const PIECE_MAX = { w: 200, h: 240 };

/** Rows and columns: as many as given (0 = auto), else the fewest pieces that
 *  fit, tabs included (maxW across, maxH front to back). */
export function planGrid(widthMm, heightMm, { rows = 0, cols = 0, maxW = PIECE_MAX.w, maxH = PIECE_MAX.h } = {}) {
  const fitW = Math.max(20, maxW - 2 * TAB_DEPTH - 2), fitH = Math.max(20, maxH - 2 * TAB_DEPTH - 2);
  return {
    cols: Math.max(1, cols | 0 || Math.ceil(widthMm / fitW - 1e-9)),
    rows: Math.max(1, rows | 0 || Math.ceil(heightMm / fitH - 1e-9)),
  };
}

/** The pieces' largest size including their tabs, in mm. */
export function pieceMm(widthMm, heightMm, { rows, cols }) {
  return { w: widthMm / cols + 2 * TAB_DEPTH, h: heightMm / rows + 2 * TAB_DEPTH };
}

/** Piece names: rows A, B, C... from the top, columns 1, 2, 3... from the left. */
export const pieceName = (r, c) => `${String.fromCharCode(65 + (r % 26))}${c + 1}`;

/** Which piece each pixel belongs to (index r * cols + c), on a w x h grid of
 *  cellMm pixels. Tabs alternate: across a vertical seam the left piece's tab
 *  pokes right when (r + c) is even; across a horizontal seam the upper
 *  piece's tab pokes down when (r + c) is odd. */
export function ownerMap(w, h, cellMm, { rows, cols }) {
  const own = new Uint16Array(w * h);
  const xs = Array.from({ length: cols + 1 }, (_, k) => Math.round(k * w / cols));
  const ys = Array.from({ length: rows + 1 }, (_, k) => Math.round(k * h / rows));
  for (let r = 0; r < rows; r++) for (let y = ys[r]; y < ys[r + 1]; y++) {
    for (let c = 0; c < cols; c++) for (let x = xs[c]; x < xs[c + 1]; x++) own[y * w + x] = r * cols + c;
  }
  const P = (mm) => mm / cellMm;
  const neckHalf = P(TAB.neck) / 2, headR = P(TAB.head), reach = P(TAB.reach);
  // stamp one tab: seam at (sx, sy), pointing along (dx, dy), for piece `to`
  const stamp = (sx, sy, dx, dy, to) => {
    const hx = sx + dx * reach, hy = sy + dy * reach;
    const x0 = Math.floor(Math.min(sx, hx) - headR - 2), x1 = Math.ceil(Math.max(sx, hx) + headR + 2);
    const y0 = Math.floor(Math.min(sy, hy) - headR - 2), y1 = Math.ceil(Math.max(sy, hy) + headR + 2);
    for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) {
        const px = x + 0.5, py = y + 0.5;
        const along = (px - sx) * dx + (py - sy) * dy;                // distance past the seam
        const across = Math.abs((px - sx) * -dy + (py - sy) * dx);    // distance from the tab's middle line
        const inHead = (px - hx) ** 2 + (py - hy) ** 2 <= headR * headR;
        const inNeck = along >= 0 && along <= reach && across <= neckHalf;
        if (along >= 0 && (inHead || inNeck)) own[y * w + x] = to;
      }
    }
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const sx = xs[c + 1], sy = (ys[r] + ys[r + 1]) / 2;
    if ((r + c) % 2 === 0) stamp(sx, sy, 1, 0, r * cols + c);         // left piece pokes right
    else stamp(sx, sy, -1, 0, r * cols + c + 1);                       // right piece pokes left
  }
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c < cols; c++) {
    const sx = (xs[c] + xs[c + 1]) / 2, sy = ys[r + 1];
    if ((r + c) % 2 === 1) stamp(sx, sy, 0, 1, r * cols + c);          // upper piece pokes down
    else stamp(sx, sy, 0, -1, (r + 1) * cols + c);                     // lower piece pokes up
  }
  return { own, xs, ys };
}

/** One piece cut from the whole: its pixel box, its heights and its mask
 *  (its own pixels, and inside the print's outline). */
export function cutPiece(k, { own, w, h, heights, mask }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (own[row + x] !== k || (mask && !mask[row + x])) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const pw = x1 - x0 + 1, ph = y1 - y0 + 1;
  const hts = new Uint16Array(pw * ph), m = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) {
    const src = (y0 + y) * w + x0, dst = y * pw;
    for (let x = 0; x < pw; x++) {
      const i = src + x;
      if (own[i] === k && (!mask || mask[i])) { m[dst + x] = 1; hts[dst + x] = heights[i]; }
    }
  }
  return { x0, y0, w: pw, h: ph, heights: hts, mask: m };
}

/** A small picture of the layout: each piece a shade, its name on it. */
export function layoutCanvas({ own, w, h, rows, cols, mask = null, maxPx = 520 }) {
  const k = Math.min(1, maxPx / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(cw, ch), d = img.data;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const sx = Math.min(w - 1, Math.floor(x / k)), sy = Math.min(h - 1, Math.floor(y / k)), i = sy * w + sx;
    const o = (y * cw + x) * 4;
    if (mask && !mask[i]) { d[o + 3] = 0; continue; }
    const p = own[i], r = Math.floor(p / cols), cc = p % cols, shade = (r + cc) % 2 ? 70 : 110;
    d[o] = shade; d[o + 1] = shade + 8; d[o + 2] = shade; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = "#f4f4ef";
  ctx.font = `bold ${Math.max(10, Math.round(Math.min(cw / cols, ch / rows) / 4))}px monospace`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let r = 0; r < rows; r++) for (let cc = 0; cc < cols; cc++) {
    ctx.fillText(pieceName(r, cc), (cc + 0.5) * cw / cols, (r + 0.5) * ch / rows);
  }
  return c;
}

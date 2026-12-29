// Braille on a print's front border (2026-12-28, Bryce: the dots can't print on the back, so they go on the border, and the
// border is at least 7 mm wide when an order has braille). Uncontracted (grade 1) Unified English Braille, the same
// cells and spacing as the Print-Brick site (printbricks-site-starter src/assets/braille.js): dots 1.5 mm wide,
// 2.5 mm apart in a cell, cells 6.2 mm apart. The site's bookmark form lets the customer pick the side and how far
// down it starts; Bryce can change both here, like the text position.
// TODO Bryce: not test-printed on the A1 yet. DOME_MM (dot height) may need tuning.

export const BORDER_MM = 7;      // the border is at least this wide with braille
export const DOME_MM = 0.6;      // how far a dot stands up from the border

export const DOT = 1.5, IN = 2.5, CELL = 6.2, LINE = 10;
// dots 1-6: 1 2 3 down the left, 4 5 6 down the right; bit (n - 1) set for dot n
const d = (...n) => n.reduce((m, k) => m | (1 << (k - 1)), 0);
const AJ = [d(1), d(1, 2), d(1, 4), d(1, 4, 5), d(1, 5), d(1, 2, 4), d(1, 2, 4, 5), d(1, 2, 5), d(2, 4), d(2, 4, 5)];
const L = {};
"abcdefghij".split("").forEach((c, i) => { L[c] = AJ[i]; });
"klmnopqrst".split("").forEach((c, i) => { L[c] = AJ[i] | d(3); });
"uvxyz".split("").forEach((c, i) => { L[c] = AJ[i] | d(3, 6); });
L.w = d(2, 4, 5, 6);
const P = { ",": d(2), ".": d(2, 5, 6), "?": d(2, 3, 6), "!": d(2, 3, 5), "'": d(3), "’": d(3), ":": d(2, 5), ";": d(2, 3), "-": d(3, 6) };
const NUM = d(3, 4, 5, 6), CAP = d(6), G1 = d(5, 6);

/** text -> { cells: [mask, ...] (0 is a blank cell), dropped: "chars left out" } */
export function cells(text) {
  const out = [], dropped = new Set();
  const words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  words.forEach((word) => {
    const w = [];
    const letters = word.replace(/[^A-Za-z]/g, "");
    const allCaps = letters.length > 1 && letters === letters.toUpperCase();
    if (allCaps) w.push(CAP, CAP);
    let num = false;
    for (const ch of word) {
      const lo = ch.toLowerCase();
      if (/[0-9]/.test(ch)) { if (!num) { w.push(NUM); num = true; } w.push(AJ[(+ch + 9) % 10]); continue; }
      if (L[lo]) {
        if (num && "abcdefghij".includes(lo)) w.push(G1);   // a letter right after a number would read as a digit
        num = false;
        if (!allCaps && ch !== lo) w.push(CAP);
        w.push(L[lo]); continue;
      }
      if (P[ch] !== undefined) { num = false; w.push(P[ch]); continue; }
      dropped.add(ch);
    }
    if (w.length) { if (out.length) out.push(0); out.push(...w); }   // a word of only left-out marks adds no blank cell
  });
  return { cells: out, dropped: [...dropped].join(" ") };
}
/** how many cells fit across `widthMm` */
export const perLine = (widthMm) => Math.max(1, Math.floor((widthMm - (IN + DOT)) / CELL) + 1);
/** text -> { lines: [[mask...]], fits, used, dropped } wrapped at spaces into `per` cells a line, at most `maxLines` */
export function layout(text, per, maxLines) {
  const { cells: c, dropped } = cells(text), lines = [];
  let line = [], word = [];
  const flush = () => {
    if (!word.length) return;
    if (line.length && line.length + 1 + word.length > per) { lines.push(line); line = []; }
    while (word.length > per) { lines.push(word.slice(0, per)); word = word.slice(per); }   // a word longer than a line breaks
    line = line.length ? [...line, 0, ...word] : word; word = [];
  };
  for (const m of c) { if (m === 0) flush(); else word.push(m); }
  flush(); if (line.length) lines.push(line);
  return { lines: lines.slice(0, maxLines || lines.length), fits: !maxLines || lines.length <= maxLines, used: c.length, total: lines.length, dropped };
}

export const cellHeight = () => 2 * IN + DOT;            // across the border: 6.5 mm, so it fits a 7 mm border
export const runLength = (line) => (line.length - 1) * CELL + IN + DOT;   // along the border, mm

export const BRAILLE_DEFAULTS = { text: "", side: "auto", pos: null };   // side: auto | left | right | both | top; pos: mm from the start, null = centred

/** Tidy braille settings (prep.braille) from a saved project or an order. */
export function cleanBraille(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  return {
    text: typeof o.text === "string" ? o.text.replace(/\s+/g, " ").slice(0, 80) : "",
    side: ["auto", "left", "right", "both", "top"].includes(o.side) ? o.side : "auto",
    pos: Number.isFinite(+o.pos) && o.pos !== null && o.pos !== "" ? Math.max(0, Math.min(400, +o.pos)) : null,
  };
}

/** Where the dots go on a front of widthMm x heightMm. bookmark: true runs them along the long sides (left reads down,
 *  right reads up, as the site draws them); anything else runs one line along the top border.
 *  -> { dots: [{ x, y }] (centres, mm from the top left), side, pos, posMax, per, fits, used, dropped, lines } */
export function placeBraille(br, { widthMm, heightMm, bookmark = false, borderMm = BORDER_MM }) {
  const b = cleanBraille(br);
  const out = { dots: [], side: b.side, pos: 0, posMin: borderMm, posMax: borderMm, per: 0, fits: true, used: 0, dropped: "", lines: [] };
  if (!b.text.trim()) return out;
  const long = bookmark ? heightMm : widthMm, per = perLine(long - 2 * borderMm);
  let side = b.side;
  if (!bookmark) side = "top";
  else if (side === "auto" || side === "top") side = layout(b.text, per, 1).fits ? "left" : "both";
  const lay = layout(b.text, per, side === "both" ? 2 : 1);
  const len = Math.max(0, ...lay.lines.map(runLength)), posMin = borderMm, posMax = Math.max(posMin, long - borderMm - len);
  const pos = b.pos == null ? Math.round((long - len) / 2 * 2) / 2 : Math.min(posMax, Math.max(posMin, b.pos));
  const ch = cellHeight(), inset = (borderMm - ch) / 2;    // centred across the border
  const dots = [];
  lay.lines.forEach((line, li) => {
    const right = side === "right" || (side === "both" && li === 1), lw = runLength(line);
    line.forEach((m, ci) => { for (let k = 0; k < 6; k++) if (m & (1 << k)) {
      const u = ci * CELL + (k > 2 ? IN : 0) + DOT / 2, v = (k % 3) * IN + DOT / 2;   // along the line, and across it (dot 1 at v small)
      if (side === "top") dots.push({ x: pos + u, y: inset + v });
      else if (!right) dots.push({ x: inset + ch - v, y: pos + u });                    // left border, reading downwards
      else dots.push({ x: widthMm - inset - ch + v, y: pos + lw - u });                  // right border, reading upwards
    } });
  });
  return { dots, side, pos, posMin, posMax, per, fits: lay.fits, used: lay.used, dropped: lay.dropped, lines: lay.lines };
}

/** Boxes for raised dots, as mesh.buildModel's parts take them: each dot a stepped dome, one layer at a time, each layer
 *  a disc in strips `step` mm wide. dots: model coordinates (mm, centred), zAt(x, y): the surface height under a dot. */
export function domeBoxes(dots, { layerH, zAt, heightMm = DOME_MM, step = 0.125 }) {
  const n = Math.max(1, Math.round(heightMm / layerH)), R = DOT / 2, out = [];
  for (const { x, y } of dots) {
    const z0 = zAt(x, y);
    for (let k = 0; k < n; k++) {
      const r = R * Math.sqrt(Math.max(0, 1 - ((k + 0.5) / n) ** 2));
      if (r < step / 2) break;
      for (let yy = -r + step / 2; yy < r; yy += step) {
        const c = Math.sqrt(Math.max(0, r * r - yy * yy));
        if (c < step / 4) continue;
        out.push(x - c, y + yy - step / 2, z0 + k * layerH, x + c, y + yy + step / 2, z0 + (k + 1) * layerH);
      }
    }
  }
  return out;
}

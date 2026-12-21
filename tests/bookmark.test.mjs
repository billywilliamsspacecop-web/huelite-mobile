import { exactHeights, stampCoverage } from "../src/engine/bookmark.js";
import * as solve from "../src/engine/solve.js";
import * as mesh from "../src/engine/mesh.js";
import { cleanBookmark, BOOKMARK_DEFAULTS } from "../src/state.js";
let fails = 0, runs = 0; const ok = (c, m) => { runs++; if (!c) { fails++; console.log("FAIL", m); } };
const fil = [{ slot: 1, hex: "#101010", band_layers: 5 }, { slot: 2, hex: "#0B39B5", band_layers: 4 }, { slot: 3, hex: "#F2F4F0", band_layers: 4 }, { slot: 4, hex: "#2C7A2E", band_layers: 0 }];
const s = { filaments: fil }, bands = solve.bandsOf(s), end = (k) => solve.bandEndLayer(bands, k);
// a 50 x 125 mm front at 0.125 mm: background, a white letter block, a blue line, and an off-colour edge pixel
const w = 400, h = 1000, px = new Uint8ClampedArray(w * h * 4);
const put = (x, y, hex) => { const i = (y * w + x) * 4; [px[i], px[i + 1], px[i + 2]] = [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16)); px[i + 3] = 255; };
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, "#101010");
for (let y = 100; y < 140; y++) for (let x = 50; x < 70; x++) put(x, y, "#F2F4F0");
for (let x = 0; x < w; x++) put(x, 500, "#0B39B5");
const H = exactHeights(px, w, h, bands, end);
ok(H[0] === end(1) && H[100 * w + 60] === end(3) && H[500 * w + 3] === end(2), "each colour gets its own band's top layer");
// stampCoverage: a soft-edged letter becomes solid white or background, never a grey that snaps to blue
const d = new Uint8ClampedArray(4 * 4).fill(16), a = new Uint8Array([0, 90, 140, 255]);
stampCoverage(a, d, [242, 244, 240]);
ok(d[0] === 16 && d[4] === 16 && d[8] === 242 && d[12] === 242, "edges are all-or-nothing: " + [d[0], d[4], d[8], d[12]]);
ok(new Set(H).size <= 3, "only the filaments' own heights");
// the old way (colour matching on 0.3 mm blocks) did put blue at white edges: show it, for the record
const lut = solve.buildLut(bands, 0.08, "solid").lut;
const blk = solve.blockAverage(px, null, w, h, 2);
const old = solve.blockExpand(solve.solveHeights(blk.data, blk.w, blk.h, lut, { dither: false }), blk.w, blk.h, 2, w, h);
let oldBlue = 0; for (let y = 98; y < 142; y++) for (let x = 47; x < 73; x++) if (old[y * w + x] > end(1) && old[y * w + x] <= end(2)) oldBlue++;
console.log("old method: blue pixels around the white block =", oldBlue);
// flat mesh at every pixel: parts for black, blue, white, and white keeps its exact footprint (no 0.2 mm cells)
const bm = cleanBookmark({ ...BOOKMARK_DEFAULTS, on: true });
ok(bm.inlay === 10, "deeper colour inlay by default: " + bm.inlay);
ok(cleanBookmark({ inlay: 6 }).inlay === 6, "saved bookmarks keep their own inlay");
const args = { heights: H, w, h, mask: null, physicalW: 50, layerH: 0.08, baseLayers: 12, filaments: bands, name: "t", flat: { inlayLayers: bm.inlay } };
const fine = mesh.buildModel({ ...args, detail: "fine" }), std = mesh.buildModel({ ...args, detail: "standard" });
ok(fine.parts.length === 3, "three parts: " + fine.parts.map((p) => p.name || p.extruder));
const g = mesh.modelGrid({ ...args, detail: "fine" });
ok(g.cell === 0.125 && Math.abs(g.heightMm - 125) < 1e-9, `every pixel, 50 x 125: cell ${g.cell}, ${g.widthMm} x ${g.heightMm}`);
const gs = mesh.modelGrid({ ...args, detail: "standard" });
console.log(`standard (old) cell ${gs.cell} mm; fine (new) ${g.cell} mm; triangles fine ${fine.stats.triangles}, standard ${std.stats.triangles}`);
// white box footprint area at fine = exactly the drawn 20 x 40 px block
const white = fine.parts.find((p) => p.extruder === 3); let area = 0;
for (let i = 0; i < white.boxes.length; i += 6) area += (white.boxes[i + 3] - white.boxes[i]) * (white.boxes[i + 4] - white.boxes[i + 1]);
ok(Math.abs(area - 20 * 40 * 0.125 ** 2) < 1e-6 || Math.abs(area - (20 * 40 + 1) * 0.125 ** 2) < 1e-6, "white footprint exact: " + area);
console.log(`${runs - fails}/${runs} checks passed`); process.exit(fails ? 1 : 0);

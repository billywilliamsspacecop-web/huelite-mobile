// braille on the front border (2026-12-28): placement, the 7 mm border, raised dots in the model, and orders from the site
import * as B from "../src/engine/braille.js";
import * as mesh from "../src/engine/mesh.js";
import * as solve from "../src/engine/solve.js";
import { brailleFrom } from "../src/orders.js";
let fails = 0, runs = 0; const ok = (c, m) => { runs++; if (!c) { fails++; console.log("FAIL", m); } };
const bm = { widthMm: 50, heightMm: 125, bookmark: true };
const a = B.placeBraille({ text: "Psalm 119:105" }, bm);
ok(a.side === "left" && a.fits && a.per === 18, "fits one long border: " + a.side + a.per);
ok(a.dots.every((d) => d.x > 0 && d.x < 7), "left dots inside the 7 mm border");
ok(Math.abs(a.pos - (125 - B.runLength(a.lines[0])) / 2) <= 0.5, "centred by default");
const r = B.placeBraille({ text: "Kona", side: "right", pos: 20 }, bm);
ok(r.pos === 20 && r.dots.every((d) => d.x > 43 && d.x < 50 && d.y >= 20 && d.y <= 20 + B.runLength(r.lines[0])), "right side, 20 mm down");
const far = B.placeBraille({ text: "Kona", side: "left", pos: 999 }, bm);
ok(far.pos === far.posMax && far.posMax <= 125 - 7, "position held on the border");
const both = B.placeBraille({ text: "Thy word is a lamp unto my feet" }, bm);
ok(both.side === "both" && both.dots.some((d) => d.x < 7) && both.dots.some((d) => d.x > 43), "too long for one side: both");
const top = B.placeBraille({ text: "Kona 2026" }, { widthMm: 89, heightMm: 129 });
ok(top.side === "top" && top.dots.every((d) => d.y > 0 && d.y < 7), "prints: the top border");
ok(B.placeBraille({ text: "  " }, bm).dots.length === 0, "no words, no dots");
// cells match the site: K (dots 1,3) is the first cell of Kona
const k = B.placeBraille({ text: "k", side: "left", pos: 10 }, bm).dots;
ok(k.length === 2, "k has two dots: " + k.length);
// the model: a braille part standing 0.6 mm on the flat top
const w = 100, h = 250, heights = new Uint16Array(w * h).fill(5);
const fil = [{ slot: 1, hex: "#101010", band_layers: 5 }, { slot: 2, hex: "#0B39B5", band_layers: 4 }, { slot: 3, hex: "#F2F4F0", band_layers: 4 }];
const args = { heights, w, h, mask: null, physicalW: 50, layerH: 0.08, baseLayers: 12, filaments: solve.bandsOf({ filaments: fil }), detail: "fine" };
const plain = mesh.buildModel({ ...args, flat: { inlayLayers: 10 } });
const withBr = mesh.buildModel({ ...args, flat: { inlayLayers: 10 }, braille: { dots: a.dots, extruder: 3 } });
const part = withBr.parts.find((p) => p.name === "braille");
ok(part && part.extruder === 3 && withBr.parts.length === plain.parts.length + 1, "a braille part in the text filament");
let zmin = Infinity, zmax = 0, xmin = Infinity, xmax = -Infinity;
for (let i = 0; i < part.boxes.length; i += 6) { zmin = Math.min(zmin, part.boxes[i + 2]); zmax = Math.max(zmax, part.boxes[i + 5]); xmin = Math.min(xmin, part.boxes[i]); xmax = Math.max(xmax, part.boxes[i + 3]); }
const flatTop = mesh.snappedBaseMm(12 + 13, 0.08);
ok(Math.abs(zmin - flatTop) < 1e-4 && Math.abs(zmax - zmin - B.DOME_MM) < 0.05, `dots stand ${(zmax - zmin).toFixed(2)} mm on the top (${zmin.toFixed(2)})`);
ok(xmin >= -25 && xmax <= -25 + 7, `dots on the left border: x ${xmin.toFixed(2)}..${xmax.toFixed(2)}`);
// orders from the site
ok(JSON.stringify(brailleFrom({ braille: "Kona", braille_side: "right", braille_y: 40 }, true)) === JSON.stringify({ text: "Kona", side: "right", pos: 40 }), "bookmark order keeps side and place");
ok(brailleFrom({ braille: "Kona" }, true).pos === null && brailleFrom({ braille: "Kona" }, false).side === "top", "no place sent: centred; prints: top");
ok(brailleFrom({}, true).text === "", "no braille in the order");
console.log(`${runs - fails}/${runs} checks passed`); process.exit(fails ? 1 : 0);

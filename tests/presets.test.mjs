// Switch sizes back and forth and check regular prints come out exactly as a fresh project of that size.
import * as st from "../src/state.js";
const { defaultData, switchPreset, presetDetail, applyPresetSolve, SIZE_PRESETS, presetSize } = st;
const fresh = (key) => { const d = defaultData("t"); d.solve.detail_mm = presetDetail(d.prep.preset); applyPresetSolve(d.solve, d.prep.preset);
  switchPreset(d, key); return d; };
const pick = (d) => JSON.stringify({ prep: { preset: d.prep.preset, tiled: d.prep.tiled, w: d.prep.physical_width_mm },
  solve: { thickness: d.solve.thickness, rim: d.solve.border?.width_mm, detail: d.solve.detail_mm, border_mode: d.solve.border?.mode,
           fil: d.solve.filaments, dither: d.solve.dither, lh: d.solve.layer_height_mm } });
// the logic as it was on master (main.js preset row handler), to prove the move changed nothing
function oldSwitch(d, key) {
  const p = d.prep, was = p.preset; p.preset = key;
  applyPresetSolve(d.solve, key, was);
  const pre = SIZE_PRESETS.find((x) => x.key === key);
  if (pre) p.tiled = !!pre.tiled;
  const sv = d.solve;
  if (pre && [0.3, 0.45].includes(sv.detail_mm)) sv.detail_mm = presetDetail(key);
  if (pre?.tiled) { const t = sv.thickness = sv.thickness || {}; t.min_mm = Math.max(t.min_mm || 0, 2.5); t.total_mm = Math.max(t.total_mm || 0, 4.5); }
  if (pre) p.physical_width_mm = presetSize(pre).w;
}
const regular = ["brick", "block", "signature"];
let fails = 0, runs = 0;
const ok = (c, msg) => { runs++; if (!c) { fails++; console.log("FAIL", msg); } };
for (const start of regular) {
  const want = pick(fresh(start));
  const d = fresh(start);
  for (let i = 0; i < 6; i++) {
    switchPreset(d, "bookmark");
    ok(d.solve.thickness.total_mm === 2 && d.solve.thickness.min_mm === 1 && d.solve.border.width_mm === 3, `${start}: bookmark thickness/rim on round ${i}`);
    ok(presetSize(SIZE_PRESETS.find((x) => x.key === "bookmark")).h === 125 && d.prep.physical_width_mm === 50, "bookmark is 50 x 125");
    const other = regular[(regular.indexOf(start) + 1 + i) % 3];
    switchPreset(d, other); switchPreset(d, "bookmark"); switchPreset(d, start);
    ok(pick(d) === want, `${start}: after round ${i} back to ${start}\n  got  ${pick(d)}\n  want ${want}`);
  }
}
// random sequences: new switchPreset == old inline logic, every step
const keys = [...SIZE_PRESETS.map((x) => x.key), "custom"];
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
for (let r = 0; r < 300; r++) {
  const a = defaultData("a"), b = defaultData("b");
  for (const d of [a, b]) { d.solve.detail_mm = presetDetail(d.prep.preset); applyPresetSolve(d.solve, d.prep.preset); }
  for (let s = 0; s < 12; s++) {
    const k = keys[Math.floor(rnd() * keys.length)];
    if (rnd() < 0.15) { a.solve.detail_mm = b.solve.detail_mm = 0.6; }   // Detail set by hand
    switchPreset(a, k); oldSwitch(b, k);
    ok(pick(a) === pick(b), `random ${r}.${s} -> ${k}`);
  }
}
// a regular print never picks up bookmark front settings from switching
const d = fresh("brick"); switchPreset(d, "bookmark"); switchPreset(d, "brick");
ok(d.prep.bookmark?.on !== true, "bookmark front stays off on a photo project");
console.log(`${runs - fails}/${runs} checks passed`); process.exit(fails ? 1 : 0);

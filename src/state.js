import { cleanBraille } from "./engine/braille.js";
// Project state. Mirrors the desktop project.json schema (core/project.py)
// so a project can move between the phone and the Mac later without a
// translation layer. Fields the phone doesn't use yet are kept anyway.

export const STAGES = ["prep", "solve", "back", "export", "size"];
export const STAGE_LABELS = { prep: "Prep", solve: "Solve", back: "Back", export: "Export", size: "Size" };
// Size (real size, AR and comparisons) only needs a solve; looking at it is never "work left to do"
export const STAGE_REQUIRES = { prep: null, solve: "prep", back: "solve", export: "back", size: "solve" };
/** The stages that make a print; "next: …" and progress ignore Size. */
export const WORK_STAGES = STAGES.filter((s) => s !== "size");
export const PENDING = "pending";
export const COMPLETE = "complete";

// Phone default. Desktop solves at 1800px; that's too heavy for a phone
// and far more detail than a 100-250 mm print can show anyway.
export const MOBILE_OUTPUT_PX = 800;

// ---------------------------------------------------------------- folders
// A project's folder is a path: "Christmas/Smith family" is the folder
// "Smith family" inside "Christmas". Folders exist only through the
// projects filed in them, so there is nothing else to keep in step.
export const FOLDER_PATH_MAX = 160;
export const FOLDER_NAME_MAX = 40;
export const FOLDER_DEPTH_MAX = 5;

/** Tidy a path: trimmed names, no empty parts, at most FOLDER_DEPTH_MAX deep. */
export function folderPath(p) {
  return String(p || "").split("/").map((s) => s.trim().slice(0, FOLDER_NAME_MAX)).filter(Boolean)
    .slice(0, FOLDER_DEPTH_MAX).join("/").slice(0, FOLDER_PATH_MAX);
}
/** A folder name typed by hand: "/" would start a new level, so it becomes "-". */
export const folderName = (s) => String(s || "").replace(/\//g, "-").trim().slice(0, FOLDER_NAME_MAX);
export const folderParent = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
export const folderLeaf = (p) => p.slice(p.lastIndexOf("/") + 1);
export const joinFolder = (parent, name) => folderPath(parent ? `${parent}/${name}` : name);
/** Every folder the paths imply, ancestors included, sorted so a parent comes before its children. */
export function allFolders(paths) {
  const out = new Set();
  for (const p of paths) {
    const parts = folderPath(p).split("/").filter(Boolean);
    for (let i = 1; i <= parts.length; i++) out.add(parts.slice(0, i).join("/"));
  }
  return [...out].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
}

export const DEFAULT_FILAMENTS = [
  { slot: 1, name: "Black", hex: "#101010", td_mm: 0.4, band_layers: 6 },
  { slot: 2, name: "Blue", hex: "#0B39B5", td_mm: 0.8, band_layers: 6 },
  { slot: 3, name: "Green", hex: "#2C7A2E", td_mm: 0.9, band_layers: 6 },
  { slot: 4, name: "White", hex: "#F2F4F0", td_mm: 1.6, band_layers: 6 },
];

const now = () => new Date().toISOString().slice(0, 19);

// crypto.randomUUID only exists in a secure context (https or localhost).
// Opening the dev server from a phone over Wi-Fi is plain http, so fall
// back to a v4 UUID built from getRandomValues, which works everywhere.
export function uuid() {
  if (globalThis.crypto?.randomUUID) {
    try { return crypto.randomUUID(); } catch { /* not a secure context */ }
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Print-Brick's three sizes. A preset fixes the crop's shape and the print's
 *  width, so its height follows; the border and corners are the defaults below. */
export const SIZE_PRESETS = [
  // frame: the border added round the picture (the 7 mm rim), so the picture inside is w x h
  // detail_mm: Solve > Detail for a new project at this size. The Brick has far fewer dots across than the
  // bigger sizes, so it plans in finer ones (0.3 mm; the others use 0.45 mm, about one printed line)
  { key: "brick", label: "The Brick", w: 75, h: 115, frame: 7, detail_mm: 0.3 },
  // The bookmark: a thin print for line art and words, 2-3 colours. No picture border (the print is the
  // 50 x 100), a slim rim, and a much thinner print: total_mm / min_mm replace the usual 4 / 2.5 while it is picked.
  { key: "bookmark", label: "Bookmark", w: 50, h: 125, detail_mm: 0.3, thickness: { total_mm: 2, min_mm: 1 }, rim_mm: 3 },
  { key: "block", label: "The Block", w: 150, h: 150 },
  { key: "signature", label: "The Signature", w: 200, h: 200 },
  // bigger than the plate: printed in jigsaw pieces (engine/tiles.js)
  { key: "mural", label: "The Mural", w: 1000, h: 1000, tiled: true },
];
export const TILED_MAX_MM = 2000;

/** Solve > Detail a new print at this size starts with. */
export const presetDetail = (key) => SIZE_PRESETS.find((x) => x.key === key)?.detail_mm ?? 0.45;

/** A preset's whole print, border included: its picture size plus `frame` mm on every side. */
/** What a preset sets on Solve (thickness, rim), or null when it leaves the usual 4 / 2.5 mm and 7 mm rim. */
export const presetSolve = (key) => {
  const pre = SIZE_PRESETS.find((x) => x.key === key);
  return pre?.thickness ? { thickness: { ...pre.thickness }, rim_mm: pre.rim_mm } : null;
};
/** Apply (or undo) a preset's Solve settings on a project's solve object; `was` is the preset before. */
export function applyPresetSolve(sv, key, was = null) {
  const mine = presetSolve(key);
  if (mine) { sv.thickness = { ...(sv.thickness || {}), ...mine.thickness }; sv.border = { ...(sv.border || {}), width_mm: mine.rim_mm }; return; }
  if (presetSolve(was)) {   // leaving a preset that thinned the print: back to the usual
    sv.thickness = { ...(sv.thickness || {}), total_mm: 4, min_mm: 2.5 };
    sv.border = { ...(sv.border || {}), width_mm: 7 };
  }
}
/** Picking a size on Prep: what it changes on the project's Prep and Solve (moved here from main.js, 2026-12-21,
 *  unchanged, so switching sizes back and forth can be tested). was: the size before, when p.preset is already key.
 *  Returns the preset, or null for "custom". */
export function switchPreset(project, key, was = project.prep.preset) {
  const p = project.prep, sv = project.solve;
  p.preset = key;
  applyPresetSolve(sv, key, was);
  const pre = SIZE_PRESETS.find((x) => x.key === key) || null;
  if (pre) p.tiled = !!pre.tiled;
  // the size picks the Detail it starts with, unless Detail was set by hand to something else
  if (pre && [0.3, 0.45].includes(sv.detail_mm)) sv.detail_mm = presetDetail(key);
  if (pre?.tiled) {
    // big thin pieces warp: start them thicker (Solve › thickness can change it)
    const t = sv.thickness = sv.thickness || {};
    t.min_mm = Math.max(t.min_mm || 0, 2.5);
    t.total_mm = Math.max(t.total_mm || 0, 4.5);
  }
  if (pre) p.physical_width_mm = presetSize(pre).w;
  return pre;
}

/** The style kit's 17 textures, in the kit's order (engine/print-styles.js draws them). */
export const STYLE_NAMES = ["cel", "contour", "engraving", "ascii", "dither", "grain", "knit", "wireframe", "lineart",
  "chalk", "linocut", "watercolor", "mosaic", "lowpoly", "hatching", "pointillism", "cutpaper"];
/** Prep's style: name "" = the plain photo; ink "" = the style's own; fitted = the style the slot colours were last fitted to. */
export function cleanStyle(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  return {
    name: STYLE_NAMES.includes(o.name) ? o.name : "",
    ink: ["ink", "cobalt", "green"].includes(o.ink) ? o.ink : "",
    detail: Number.isFinite(+o.detail) && +o.detail > 0 ? Math.min(2, Math.max(0.5, +o.detail)) : 1,
    invert: o.invert === true,
    fitted: typeof o.fitted === "string" ? o.fitted.slice(0, 40) : "",
  };
}

export const BOOKMARK_DEFAULTS = {
  on: false,            // false = the bookmark is cut from a photo as usual
  design: "",           // line-art design id ("" = no design)
  mirror: false,        // flip the design left to right
  zoom: 1, shift_x: 0, shift_y: 0, weight: 1,
  ref: "", verse: "",
  text_mm: 4,           // type size
  text_y: 5,            // gap above the text, in mm
  frame_mm: 0,          // a frame line round the front, inset from the edge (0 = none)
  flat: true,           // true = one flat top (colours inlaid in its top layers); false = stacked relief
  inlay: 10,            // layers of colour in the flat top (10 x 0.08 mm: white needs this much to hide the dark under it)
  bg_slot: 1, art_slot: 2, text_slot: 3,
};

/** Tidy a bookmark settings object (from a saved project or a typed value). */
export function cleanBookmark(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  const num = (v, fb, lo, hi) => (Number.isFinite(+v) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, +v)) : fb);
  const slot = (v, fb) => Math.round(num(v, fb, 1, 8));
  const d = BOOKMARK_DEFAULTS;
  return {
    on: o.on === true,
    design: typeof o.design === "string" ? o.design.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) : "",
    mirror: o.mirror === true,
    zoom: num(o.zoom, d.zoom, 0.5, 3), shift_x: num(o.shift_x, 0, -100, 100), shift_y: num(o.shift_y, 0, -100, 100),
    weight: num(o.weight, 1, 0.6, 2.2),
    ref: typeof o.ref === "string" ? o.ref.slice(0, 80) : "",
    verse: typeof o.verse === "string" ? o.verse.slice(0, 600) : "",
    text_mm: num(o.text_mm, d.text_mm, 2.5, 9), text_y: num(o.text_y, d.text_y, 0, 60),
    frame_mm: num(o.frame_mm, 0, 0, 4), flat: o.flat !== false, inlay: Math.round(num(o.inlay, 6, 2, 12)),
    bg_slot: slot(o.bg_slot, 1), art_slot: slot(o.art_slot, 2), text_slot: slot(o.text_slot, 3),
  };
}

export const presetSize = (pre) => ({ w: pre.w + 2 * (pre.frame || 0), h: pre.h + 2 * (pre.frame || 0) });

export function defaultData(name) {
  return {
    schema_version: 1,
    id: uuid(),
    name,
    created: now(),
    modified: now(),
    folder: "",
    status: { prep: PENDING, solve: PENDING, back: PENDING, export: PENDING, size: PENDING },
    source: { filename: "", width_px: 0, height_px: 0 },
    prep: {
      crop: null, // [x, y, w, h] in source pixels (after rotate/flip)
      rotate_deg: 0,
      flip_h: false,
      output_px: [MOBILE_OUTPUT_PX, MOBILE_OUTPUT_PX],
      physical_width_mm: 200.0,   // the user's usual size (Prep still trims it to fit the A1 plate)
      preset: "signature",        // SIZE_PRESETS key, or "custom"
      corner_radius_mm: 3,        // rounded corners: square corners are where a print starts to peel
      adjustments: {
        brightness: 0, contrast: 0, saturation: 0,
        denoise: 0, sharpen: 0, pixelize: 0, decimate: 0,
      },
      focal_regions: [],
      // Print outline: rect | ellipse | alpha | knockout (engine/shape.js)
      shape: { mode: "rect", tolerance: 0.25, min_feature_mm: 0.8 },
    },
    solve: {
      layer_height_mm: 0.08,
      base_layers: 7,
      max_layers: 45,
      filaments: DEFAULT_FILAMENTS.map((f) => ({ ...f })),
      dither: "bayer8",
      dither_amount: 1.0,
      // the smallest dot the solve uses, in mm (0 = every pixel): about a printed line wide, so the
      // slicer doesn't drop the fine specks and the preview matches Studio. Older projects have 0.
      detail_mm: 0.45,
      band_mode: "solid",          // new projects start on solid bands (the user switches to blend to compare); older projects keep what they saved
      slope_mm_per_layer: 0.05,      // foundations
      // thickness: the base (slot 1, under everything) grows until the print is total_mm tall and
      // no spot is thinner than min_mm. null = off (older projects keep their base as it was)
      thickness: { total_mm: 4, min_mm: 2.5 },
      colours_seeded: false,
      colours_auto: false,   // colours were picked by the fit, so they follow the stack
      // height: the rim's share of the print's height (1 = full height, which holds the edges down);
      // null on older projects = up to the top of the frame slot's band
      border: { enabled: true, width_mm: 7.0, mode: "raised", frame_slot: 1, height: 1 },
    },
    export: {
      mesh_mode: "banded_slabs",
      formats: ["3mf"],
      last_export: null,
      price_per_kg: 25.0,
      // art printed on the plate side (engine/backart.js), set on the Back stage; slot 0 = pick the most
      // contrasting filament. pattern: topo (built-in topo lines) | design (a line-art design, by id) | plain.
      // seed 0 = pattern from the name; weight = line-weight multiplier; zoom / shift_x / shift_y = frame of a
      // design on the plate (zoom 0.5-3, shift in mm of the 200 mm design); info = the title block.
      back: { enabled: true, slot: 0, layers: 2, pattern: "topo", design: "", seed: 0, weight: 1, zoom: 1, shift_x: 0, shift_y: 0, info: true },
      // a band round the print in place of the rim, with the back's design on its top face (set on the Back
      // stage). style: inlay (flush, two colours) | raised (the lines stand up). height = fraction of the print's.
      art_border: { enabled: false, style: "inlay", width_mm: 4, height: 0.5 },
      // "PRINT-BRICK" and the logo, raised on the front of the rim's bottom edge; slot 0 = most contrasting
      brand: { enabled: true, slot: 0 },
    },
  };
}

/** Make a loaded project.json safe to use. Projects arrive from IndexedDB, a
 *  .zip someone sent, or a hand edit, and the UI trusts their fields: colours
 *  go into style attributes, cut loops into polygon fills, sizes into canvas
 *  allocations. Anything missing or out of range falls back to the default. */
export function sanitizeProject(raw) {
  const d = raw && typeof raw === "object" ? raw : {};
  const base = defaultData(typeof d.name === "string" ? d.name : "project");
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const num = (v, fb, lo, hi) => (Number.isFinite(+v) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, +v)) : fb);
  const pick = (v, list, fb) => (list.includes(v) ? v : fb);
  const hex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toUpperCase() : fb);
  const text = (v, fb, max) => (typeof v === "string" ? v.slice(0, max) : fb);

  const out = { ...d };
  out.schema_version = 1;
  out.id = typeof d.id === "string" && /^[0-9a-f-]{8,64}$/i.test(d.id) ? d.id : base.id;
  out.name = text(d.name, base.name, 120) || base.name;
  out.created = text(d.created, base.created, 40);
  out.modified = text(d.modified, base.modified, 40);
  out.folder = text(d.folder, "", 200);
  // phone-only: the folder it is filed under on the home screen, as a path ("Christmas/Smith family")
  out.group = folderPath(text(d.group, "", FOLDER_PATH_MAX));
  const st = obj(d.status);
  out.status = Object.fromEntries(STAGES.map((k) => [k, st[k] === COMPLETE ? COMPLETE : PENDING]));
  // projects from before the Back stage chose their back art on Export: a solved one has done "Back"
  if (!("back" in st) && st.solve === COMPLETE) out.status.back = COMPLETE;
  out.source = { ...base.source, ...obj(d.source) };
  out.source.filename = text(out.source.filename, "", 200);

  const p = obj(d.prep), bp = base.prep;
  const crop = Array.isArray(p.crop) && p.crop.length === 4 && p.crop.every((v) => Number.isFinite(+v)) ? p.crop.map(Number) : null;
  const sh = obj(p.shape);
  const cuts = (Array.isArray(sh.cuts) ? sh.cuts : []).slice(0, 500).flatMap((c) => {
    const pts = Array.isArray(c?.pts) ? c.pts.slice(0, 4000) : [];
    if (!["cut", "back", "only"].includes(c?.tool) || pts.length < 3) return [];
    if (!pts.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === "number" && Math.abs(v) < 100))) return [];
    return [{ tool: c.tool, pts: pts.map(([u, v]) => [u, v]) }];
  });
  const adj = obj(p.adjustments);
  out.prep = {
    ...p,
    bookmark: cleanBookmark(p.bookmark),
    style: cleanStyle(p.style),         // the style kit (engine/styles.js), 2027-01-01
    braille: cleanBraille(p.braille),   // braille on the front border (engine/braille.js), 2026-12-28
    crop,
    rotate_deg: pick(+p.rotate_deg, [0, 90, 180, 270], 0),
    flip_h: p.flip_h === true,
    output_px: Array.isArray(p.output_px) && p.output_px.length === 2
      ? p.output_px.map((v) => num(v, MOBILE_OUTPUT_PX, 1, 4096)) : bp.output_px,
    physical_width_mm: num(p.physical_width_mm, bp.physical_width_mm, 5, 2000),
    // older projects keep their square corners and free size
    preset: pick(p.preset, ["custom", ...SIZE_PRESETS.map((x) => x.key)], "custom"),
    tiled: p.tiled === true || p.preset === "mural",
    corner_radius_mm: +num(p.corner_radius_mm, 0, 0, 20).toFixed(1),
    adjustments: Object.fromEntries(Object.entries(bp.adjustments).map(([k, v]) => [k, num(adj[k], v, -1, k === "decimate" ? 256 : 1)])),
    focal_regions: Array.isArray(p.focal_regions) ? p.focal_regions : [],
    shape: { mode: pick(sh.mode, ["rect", "ellipse", "alpha", "knockout"], "rect"),
             tolerance: num(sh.tolerance, 0.25, 0, 1), min_feature_mm: num(sh.min_feature_mm, 0.8, 0, 20), cuts },
  };

  const so = obj(d.solve), bs = base.solve;
  const fils = (Array.isArray(so.filaments) ? so.filaments : []).slice(0, 8).map((f, i) => ({
    ...obj(f),
    slot: i + 1,
    name: text(f?.name, "", 40),
    hex: hex(f?.hex, (DEFAULT_FILAMENTS[i] || DEFAULT_FILAMENTS[0]).hex),
    td_mm: num(f?.td_mm, 1, 0.05, 6),
    band_layers: Math.round(num(f?.band_layers, 12, 0, 120)),
    reach: Math.round(num(f?.reach, 0, -100, 100)),
  }));
  const bo = obj(so.border);
  out.solve = {
    ...so,
    layer_height_mm: num(so.layer_height_mm, bs.layer_height_mm, 0.02, 1),
    base_layers: Math.round(num(so.base_layers, bs.base_layers, 1, 400)),
    max_layers: Math.round(num(so.max_layers, bs.max_layers, 1, 2000)),
    filaments: fils.length ? fils : bs.filaments,
    dither: pick(so.dither, ["bayer8", "none"], "bayer8"),
    dither_amount: num(so.dither_amount, 1, 0, 4),
    detail_mm: so.detail_mm == null ? 0 : num(so.detail_mm, 0, 0, 2),
    colour_rules: (Array.isArray(so.colour_rules) ? so.colour_rules : []).slice(0, 12).filter((r) => r && /^#[0-9a-f]{6}$/i.test(r.hex || "")).map((r) => ({
      hex: r.hex.toUpperCase(),
      tol: Math.round(num(r.tol, 30, 1, 100)),
      shade: r.shade === "this" ? "this" : "any",
      action: r.action === "slot" ? "slot" : "less",
      slot: Math.round(num(r.slot, 1, 1, 8)),
      amount: Math.round(num(r.amount, 100, 0, 100)),
    })),
    band_mode: pick(so.band_mode, ["solid", "blend"], "blend"),
    slope_mm_per_layer: num(so.slope_mm_per_layer, 0.05, 0, 5),
    colours_seeded: so.colours_seeded === true,
    thickness: (() => {
      const t = obj(so.thickness);
      const mm = (v) => (v == null || v === "" ? null : +num(v, 0, 0, 60).toFixed(1));
      return { total_mm: mm(t.total_mm) || null, min_mm: mm(t.min_mm) || null };
    })(),
    colours_auto: so.colours_auto === true,
    border: { ...bs.border, ...bo,
      enabled: bo.enabled !== false,
      width_mm: num(bo.width_mm, 3, 0, 100),
      mode: pick(bo.mode, ["raised", "flush", "none"], "raised"),
      frame_slot: Math.round(num(bo.frame_slot, 1, 1, 8)),
      height: bo.height == null ? null : +num(bo.height, 1, 0.1, 1).toFixed(2) },
  };
  const ex = obj(d.export);
  out.export = { ...base.export, ...ex, price_per_kg: num(ex.price_per_kg, 25, 0, 100000),
                 formats: Array.isArray(ex.formats) ? ex.formats.filter((f) => f === "3mf" || f === "stl") : ["3mf"] };
  const bk = obj(ex.back);
  out.export.back = { enabled: bk.enabled !== false, slot: Math.round(num(bk.slot, 0, 0, 8)),
                      layers: Math.round(num(bk.layers, 2, 1, 3)), pattern: pick(bk.pattern, ["topo", "plain", "design"], "topo"),
                      design: text(bk.design, "", 40).replace(/[^a-z0-9_-]/gi, ""),
                      seed: Math.round(num(bk.seed, 0, 0, 4294967295)),
                      weight: +num(bk.weight, 1, 0.6, 2.2).toFixed(2),
                      zoom: +num(bk.zoom, 1, 0.5, 3).toFixed(2), shift_x: Math.round(num(bk.shift_x, 0, -100, 100)),
                      shift_y: Math.round(num(bk.shift_y, 0, -100, 100)), info: bk.info !== false };
  const ab = obj(ex.art_border);
  out.export.art_border = { enabled: ab.enabled === true, style: pick(ab.style, ["inlay", "raised"], "inlay"),
                            width_mm: +num(ab.width_mm, 4, 1, 15).toFixed(1), height: +num(ab.height, 0.5, 0.1, 1).toFixed(2) };
  const br = obj(ex.brand);
  // older projects were made without the front branding
  out.export.brand = { enabled: br.enabled === true, slot: Math.round(num(br.slot, 0, 0, 8)) };
  return out;
}

// In memory for now; saving projects between launches (IndexedDB) is next.
export const app = {
  project: null,
  sourceBitmap: null,   // ImageBitmap of the picked photo
  sourceHasAlpha: false,
  prepped: null,        // { canvas, data: ImageData (flattened), mask, w, h }
  proxy: null,          // same, small, for the live solve
  solved: null,         // { heights, w, h, lut } at full prepped size
  stage: "prep",
  reach: 0,             // furthest stage index this project could open this session
};

export function canOpen(stage) {
  const req = STAGE_REQUIRES[stage];
  if (!req) return true;
  return !!app.project && app.project.status[req] === COMPLETE;
}

/** Remember how far this project has got, before an edit locks later stages,
 *  so the stepper can offer to bring them up to date instead of locking them. */
export function noteReach() {
  if (!app.project) return;
  STAGES.forEach((s, i) => { if (canOpen(s)) app.reach = Math.max(app.reach, i); });
}

/** A stage that was open before an earlier stage changed: its settings are
 *  kept, it only needs the earlier stages re-run to open again. */
export function isStale(stage) {
  return !!app.project && !canOpen(stage) && STAGES.indexOf(stage) <= app.reach;
}

export function setStatus(stage, value) {
  noteReach();
  app.project.status[stage] = value;
  app.project.modified = now();
  // Changing an earlier stage invalidates everything after it.
  if (value !== COMPLETE) {
    const i = STAGES.indexOf(stage);
    for (const s of STAGES.slice(i + 1)) app.project.status[s] = PENDING;
  }
}

/** Copy one project's settings onto another (both project.json objects, `to`
 *  changed in place): everything except the photo. That is all of Solve (colours,
 *  layer height, thickness, foundations, bands, rim), all of Back and Export (back
 *  art, art border, branding, price, formats, pieces) and Prep's size, corners and
 *  adjustments. What belongs to `to`'s own photo stays: its name, crop, rotation,
 *  flip, focus areas, lasso cuts, and a transparent-PNG outline. The colours are
 *  copied exactly and held there, not re-fitted to the new photo. Every stage is
 *  left to redo. */
export function copySettings(from, to) {
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const t = to.prep;
  const own = { crop: t.crop, rotate_deg: t.rotate_deg, flip_h: t.flip_h, focal_regions: t.focal_regions };
  const keepCuts = t.shape?.cuts || [], keepAlpha = t.shape?.mode === "alpha";
  to.prep = { ...clone(from.prep), ...own };
  to.prep.shape = { ...clone(from.prep.shape), cuts: keepCuts };
  if (keepAlpha) to.prep.shape.mode = "alpha";
  else if (to.prep.shape.mode === "alpha") to.prep.shape.mode = "rect";
  to.solve = clone(from.solve);
  to.solve.colours_auto = false;      // these exact colours, not a fresh fit to this photo
  to.solve.colours_seeded = true;
  const last = to.export?.last_export ?? null;
  to.export = { ...clone(from.export), last_export: last };
  for (const k of Object.keys(to.status)) to.status[k] = PENDING;
  return to;
}

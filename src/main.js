import { allFolders, app, canOpen, COMPLETE, SIZE_PRESETS, TILED_MAX_MM, presetDetail, isStale, noteReach, DEFAULT_FILAMENTS, defaultData, folderLeaf, folderName, folderParent,
         joinFolder, MOBILE_OUTPUT_PX, PENDING, sanitizeProject, setStatus, STAGE_LABELS, STAGE_REQUIRES, WORK_STAGES,
         STAGES, folderPath } from "./state.js";
import { backWords, bookmarkSetup, bookmarkWords, listenForSite, projectSetup } from "./orders.js";
import { ASPECTS, createCropper, loadPhoto } from "./crop.js";
import * as shape from "./engine/shape.js";
import * as solve from "./engine/solve.js";
import * as mesh from "./engine/mesh.js";
import * as bambu3mf from "./engine/bambu3mf.js";
import * as backart from "./engine/backart.js";
import * as lineart from "./engine/lineart.js";
import * as imaging from "./engine/imaging.js";
import { createView3D, renderSideThumb } from "./engine/view3d.js";
import { attachSwipe } from "./swipe.js";
import * as sfx from "./sfx.js";
import * as store from "./store.js";
import * as projectzip from "./engine/projectzip.js";
import { makeZip, readZip } from "./engine/zip.js";
import { uuid, copySettings, presetSize, applyPresetSolve, switchPreset, cleanBookmark, cleanStyle, BOOKMARK_DEFAULTS } from "./state.js";
import { applyStyle, INKS, STYLES, styleLabel, thumbMaker } from "./engine/styles.js";
import { renderFront, exactHeights } from "./engine/bookmark.js";
import { placeBraille, cleanBraille, BORDER_MM as BRAILLE_BORDER_MM } from "./engine/braille.js";
import { h } from "./dom.js";
import { actionSheet, attachRail, colourRuleSheet, colourSheet, folderSheet, slider } from "./ui.js";
import { hexToRgb, toHex } from "./colour.js";
import { amsIcon, amsName, paintSpool, slotBadge, spool } from "./spool.js";
import { createShelf } from "./shelf.js";
import * as tiles from "./engine/tiles.js";
import { makeGlb } from "./engine/glb.js";
import { OBJECTS, comparisonSvg, facts as sizeFacts, feetInches, inches } from "./sizeview.js";
import { celebrate, checkUpdated, showUpdateReady, unseenChanges } from "./celebrate.js";
import { APP_VERSION, CLAUDE_NOTES, VERSIONS } from "./devinfo.js";

const root = document.getElementById("app");
const SOLVE_PROXY = 360;      // live solve resolution (long edge)
const PREP_OVERLAY_PX = 320;  // shape preview resolution (long edge)
const PREP_RESULT_PX = 420;   // adjusted-result preview resolution (long edge)
let cropper = null;
let swReg = null, updateWaiting = false;   // set by the service worker code at the end
let aspectKey = "free";
let solveView = "sim";
let solveTab = "colours";     // which tab of the Solve controls is open
let solveTimer = 0;
let exportOpts = { detail: "fine", formats: { "3mf": true, stl: false } };   // fine: barely bigger files, more detail
const BED_MM = bambu3mf.BUILD_VOLUME_MM;   // the Bambu Lab A1 plate: 256 x 256 x 256 mm
// the most a print can be and still fit with its 5 mm brim, 3 mm from each edge
const PRINT_MAX_MM = BED_MM - 2 * (5 + 3);
const TILE_PX_MM = 0.4;       // a big print's pixel: each 200 mm piece is about as detailed as a normal print
/** Big prints (The Mural, or a custom size made from it) are cut into pieces. */
const isTiled = (p = app.project?.prep) => !!p && (p.tiled === true || p.preset === "mural");
/** The prepped image's long edge in pixels: 800, or for a big print enough for TILE_PX_MM. */
/** The bookmark's three filaments (background, lines, text) and a spare 4th at 0 layers: 2-3 colours print, a 4th can be switched on in Solve. */
const BOOKMARK_FILAMENTS = [
  { slot: 1, name: "", hex: "#101010", td_mm: 0.4, band_layers: 5 },
  { slot: 2, name: "", hex: "#0B39B5", td_mm: 0.8, band_layers: 4 },
  { slot: 3, name: "", hex: "#F2F4F0", td_mm: 1.6, band_layers: 4 },
  { slot: 4, name: "", hex: "#2C7A2E", td_mm: 0.9, band_layers: 0 },
];
const bookmarkSize = () => presetSize(SIZE_PRESETS.find((x) => x.key === "bookmark"));
/** True when this project's picture is the drawn bookmark front, not a photo. */
const bookmarkFront = (p) => p.preset === "bookmark" && p.bookmark?.on === true;
// braille on the front border (2026-12-28, Bryce): a bookmark's runs along its long sides, a print's along its top border.
// With braille the border is at least BRAILLE_BORDER_MM (7) wide, and the dots stand up from it (mesh braille part).
const brailleOn = (p) => !!p.braille?.text?.trim();
/** The dots for this project, mm from the front's top left. hPx/wPx: the prepped picture's size, for its height in mm. */
function braillePlan(p, wPx, hPx) {
  const bm = p.preset === "bookmark", sz = bm ? bookmarkSize() : null;
  const widthMm = bm ? sz.w : p.physical_width_mm, heightMm = bm ? sz.h : p.physical_width_mm * (hPx / Math.max(1, wPx));
  return placeBraille(p.braille, { widthMm, heightMm, bookmark: bm });
}

function outputPx(p = app.project.prep, crop = p.crop) {
  if (!isTiled(p)) return MOBILE_OUTPUT_PX;
  const [, , w, hgt] = crop || [0, 0, 1, 1];
  const longMm = p.physical_width_mm * Math.max(1, hgt / Math.max(1, w));
  return Math.max(MOBILE_OUTPUT_PX, Math.min(3000, Math.ceil(longMm / TILE_PX_MM)));
}
let lastFiles = [];           // [{ name, url }] from the last export
let prepView = "crop";        // crop | result
let preSuggest = null;        // adjustments before the last "suggest", for undo
let lassoTool = "cut";        // cut | back | only
let solveShaded = false;      // relief lighting on the top-down print (off = flat, exact colours)
let exportView = "top";
let studioLook = false;        // export: flat filament colours, as Bambu Studio draws them (not the see-through blend)
let splitPieces = false;
let arBusy = false;
let arTriedOnce = false;       // an AR start failed on this page: model-viewer won't offer it again until a reload            // AR starting or on: full screen keeps out of its way       // export: a big print's pieces pulled apart in the previews       // top | angle | back, when the preview pane is too small for all
let rail = null;              // scroll rail on the controls pane
let currentSheet = null;      // open colour sheet, if any
let enter = "rise";             // how the next render comes in: fwd | back | rise (reset after use)
const disposers = [];         // things a screen must release before the next one draws (GL contexts)

// ---------------------------------------------------------------- helpers
const head = (text) => h("div", { class: "section-head" }, `[ ${text} ]`);
const sub = (text) => h("p", { class: "meta sect-sub" }, text);
const subHead = (text) => h("div", { class: "sub-head" }, text);
// Desktop view panel: corner marks + optional caption.
const frame = (caption, ...kids) => h("div", { class: "frame" },
  h("i"), h("i"), h("i"), h("i"),
  caption ? h("div", { class: "frame-caption" }, caption) : null, ...kids);
const kv = (pairs) => h("dl", { class: "kv" },
  pairs.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));
/** A screen is a preview pane plus a controls pane. Controls are split at
 *  each [ heading ] into groups, so a wide pane can lay them out in columns
 *  without tearing a heading away from its controls. */
function pane(cls, ...kids) {
  const flat = kids.flat(Infinity).filter((k) => k != null && k !== false);
  if (!cls.split(" ").includes("ctrl")) return h("div", { class: `pane ${cls}` }, ...flat);
  const inner = h("div", { class: "ctrl-inner" });
  let group = null;
  for (const k of flat) {
    if (!group || (k instanceof Element && k.classList.contains("section-head"))) {
      group = h("div", { class: cls.split(" ").includes("boxed") ? "group box" : "group" });
      inner.append(group);
    }
    group.append(k);
  }
  return h("div", { class: `pane ${cls}` }, inner);
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

function canvasOf(imageData) {
  const c = document.createElement("canvas");
  c.width = imageData.width;
  c.height = imageData.height;
  c.getContext("2d").putImageData(imageData, 0, 0);
  return c;
}

/** Checker out pixels outside mask m. Over an image (composited) when
 *  `under` is given, else on a transparent layer for the crop overlay. */
function checkered(m, w, hh, under = null) {
  const out = under ? new ImageData(new Uint8ClampedArray(under.data), w, hh) : new ImageData(w, hh);
  const cell = Math.max(3, Math.round(w / 40));
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (m[i]) continue;
      const v = ((Math.floor(x / cell) + Math.floor(y / cell)) & 1) ? 44 : 28;
      out.data.set([v, v, v - 3, under ? 255 : 240], i * 4);
    }
  }
  return out;
}

/** The crop, small, as plain RGBA ImageData (before any flattening). */
function cropSample(oriented, [x, y, w, hh], longEdge) {
  const k = Math.min(1, longEdge / Math.max(w, hh));
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(hh * k));
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(oriented, x, y, w, hh, 0, 0, cw, ch);
  return ctx.getImageData(0, 0, cw, ch);
}

/** Chip row where exactly one is on. */
function chipGroup(options, current, onPick) {
  const row = h("div", { class: "chips" });
  for (const o of options) {
    const b = h("button", { class: `chip${o.key === current ? " on" : ""}`,
      disabled: o.disabled || false, title: o.tip || null, onclick: () => {
        row.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
        b.classList.add("on");
        onPick(o.key);
      } }, o.label);
    row.append(b);
  }
  return row;
}

function numField(labelText, value, { step, min, max, fmt = (v) => String(v), onchange }) {
  return h("label", { class: "field" }, labelText,
    h("input", { class: "val", type: "number", inputmode: "decimal", step, min, max,
      value: fmt(value), onchange: (e) => {
        const v = Math.min(max, Math.max(min, parseFloat(e.target.value)));
        const ok = Number.isFinite(v) ? v : value;
        e.target.value = fmt(ok);
        onchange(ok);
      } }));
}

function rangeField(labelText, value, { min, max, step = 1, fmt, oninput, key = false,
                                         typeScale = 1, typeMin = min / typeScale, typeMax = Infinity, typeUnit = "" }) {
  // tap the value to type one: it can go past the slider's ends (typeMin..typeMax,
  // in typed units; v = typed * typeScale), and the slider then sits at its end
  let cur = value;
  const out = h("button", { class: "range-val", type: "button", title: "tap to type a number" }, fmt(value));
  const sl = slider({ min, max, step, value, fmt, onInput: (v) => { cur = v; out.textContent = fmt(v); oninput(v); } });
  out.onclick = () => {
    const inp = h("input", { class: "val range-type", type: "number", inputmode: "decimal", step: "any",
      value: String(+(cur / typeScale).toFixed(4)) });
    const done = (commit) => {
      if (!inp.isConnected) return;
      const t = parseFloat(inp.value);
      inp.replaceWith(out);
      if (!commit || !Number.isFinite(t)) return;
      const v = Math.min(typeMax, Math.max(typeMin, t)) * typeScale;
      cur = v;
      sl.set(v, false);
      out.textContent = fmt(v);
      oninput(v);
    };
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") done(true); else if (e.key === "Escape") done(false); });
    inp.addEventListener("blur", () => done(true));
    out.replaceWith(inp);
    inp.focus(); inp.select();
  };
  return h("div", { class: `range${key ? " key" : ""}` },
    h("div", { class: "range-head" }, h("span", {}, labelText, typeUnit ? h("small", { class: "range-unit" }, ` ${typeUnit}`) : null), out),
    sl);
}

const STAGE_SUB = {
  prep: "crop, orient, size and shape the source",
  solve: "filament stack and depth",
  back: "line art for the plate side",
  export: "mesh, package, and send to the printer",
  size: "real size, in AR and next to everyday things",
};

let toastTimer;
function toast(msg, ms = 1800) {
  if (/couldn't|can't|failed|too big|missing|damaged|unsupported/i.test(msg)) sfx.play("error");
  let t = document.querySelector(".toast");
  if (!t) { t = h("div", { class: "toast" }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

/** HueLite's loading mark: filament layers stacking up under a print head. */
function loader(label, mini = false) {
  return h("div", { class: `loader${mini ? " mini" : ""}`, role: "status" },
    h("div", { class: "stack" }, h("i"), h("i"), h("i"), h("i"), h("b", { class: "nozzle" })),
    h("div", { class: "loader-label" }, label.replace(/[….]+$/, ""),
      h("span", { class: "dots" }, h("i", {}, "."), h("i", {}, "."), h("i", {}, "."))));
}

/** Re-run a one-shot CSS animation (view swaps) by restarting its class. */
function pulse(el, cls = "swap") {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Run something heavy with a "working" veil, after the veil has painted. */
async function busy(label, fn, { quiet = false } = {}) {
  const veil = h("div", { class: "veil" }, loader(label));
  document.body.append(veil);
  const done = sfx.loading();
  await nextFrame();
  try {
    const result = await fn();
    done(true, quiet);                 // quiet where the work ends by changing page
    return result;
  } catch (err) {
    done(false);
    throw err;
  } finally { veil.remove(); }
}

async function sourceHasAlpha(bmp) {
  const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return shape.hasAlpha(ctx.getImageData(0, 0, c.width, c.height).data);
}

/** The Dev page's choices for new projects. */
function applyNewDefaults(d) {
  let nd = {};
  try { nd = JSON.parse(pref("newDefaults", "{}")) || {}; } catch { /* keep the built-in defaults */ }
  const pre = SIZE_PRESETS.find((x) => x.key === nd.preset);
  if (nd.preset === "custom") d.prep.preset = "custom";
  else if (pre) { d.prep.preset = pre.key; d.prep.physical_width_mm = presetSize(pre).w; }
  if ([0, 3, 6].includes(nd.corners)) d.prep.corner_radius_mm = nd.corners;
  if (typeof nd.brand === "boolean") d.export.brand.enabled = nd.brand;
}

/** Start a new project from a picked photo (gallery, camera or files). */
async function startFromFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (/\.zip$/i.test(file.name) || /zip/.test(file.type)) {
      await importProjectZip(file);
      menuGo("projects");
      return;
    }
    try {
      await openPhoto(file);
    } catch (err) {
      console.error(err);
      toast("Couldn't open that photo");
    }
}
/** Start a project from a photo file. setup(bmp), for an order: name, folder, size and back (orders.js). */
async function openPhoto(file, setup = null) {
  const bmp = await loadPhoto(file);
  app.sourceBitmap?.close?.();
  app.sourceBitmap = bmp;
  app.sourceHasAlpha = await sourceHasAlpha(bmp);
  const name = (file.name || "photo").replace(/\.[^.]+$/, "");
  app.project = defaultData(name);
  app.reach = 0;
  applyNewDefaults(app.project);
  app.project.source = { filename: file.name, width_px: bmp.width, height_px: bmp.height };
  if (setup) {
    const s = setup(bmp), d = app.project;
    d.name = s.name;
    d.group = folderPath(s.folder);
    Object.assign(d.prep, s.prep);
    Object.assign(d.export.back, s.back);
  }
  app.project.solve.detail_mm = presetDetail(app.project.prep.preset);
  applyPresetSolve(app.project.solve, app.project.prep.preset);
  // a transparent PNG almost always means "cut it out"
  if (app.sourceHasAlpha) app.project.prep.shape.mode = "alpha";
  app.prepped = app.proxy = app.solved = null;
  app.sourceFile = file;
  lastFiles = [];
  aspectKey = "free";
  prepView = "crop";
  preSuggest = null;
  go("prep");
  await store.putFile(app.project.id, "source", file);
  await persistNow(await thumbBlob(bmp));
}
/** A new bookmark: no photo, a drawn front (a line-art design and a verse) in three filaments.
 *  order: a bookmark the site sent (orders.bookmarkSetup + the file name to find it again), or none for a blank one. */
async function startBookmark(order = null) {
  try {
    const first = lineart.DESIGNS[0]?.id || "";
    const bm = cleanBookmark({ ...BOOKMARK_DEFAULTS, on: true, design: first, ...(order?.setup.bookmark || {}) });
    const br = cleanBraille(order?.setup.braille);
    const sz = bookmarkSize();
    const { canvas } = renderFront(bm, BOOKMARK_FILAMENTS, { widthMm: sz.w, heightMm: sz.h, px: 0.125, braille: br });
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const file = new File([blob], order ? order.filename : "bookmark-front.png", { type: "image/png" });
    await openPhoto(file, () => order ? { name: order.setup.name, folder: order.setup.folder, prep: { preset: "bookmark", physical_width_mm: sz.w, bookmark: bm, braille: br }, back: order.setup.back }
      : { name: "Bookmark", folder: "", prep: { preset: "bookmark", physical_width_mm: sz.w, bookmark: bm }, back: {} });
    const s = app.project.solve;
    s.filaments = BOOKMARK_FILAMENTS.map((f) => ({ ...f }));
    s.colours_seeded = true;       // the colours are the drawing's own: no photo fit
    s.dither = "none";             // flat colours, no pattern between them
    s.border = { ...s.border, mode: "flush" };   // a flat top has no raised rim; the frame line (Prep) is the border
    app.project.export.back.info = false;   // 50 mm is too narrow for the info block: border only
    await persistNow();
    render();
  } catch (err) {
    console.error(err);
    toast("Couldn't start a bookmark");
    if (order) throw err;
  }
}
// Three ways in. "image/*" opens the phone's photo gallery (Android's photo
// picker, iOS's library); capture opens the camera; no accept at all opens the
// file browser (Android only uses the photo picker when every accepted type
// is an image, so this is how to reach Files / Downloads / Drive).
const picker = h("input", { type: "file", accept: "image/*", hidden: true, onchange: startFromFile });
const cameraPicker = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, onchange: startFromFile });
const filePicker = h("input", { type: "file", hidden: true, onchange: startFromFile });
/** Swap this project's photo and keep its settings: the new photo is cropped
 *  afresh (the size preset keeps its shape), and every stage is redone. */
async function swapPhoto(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  const want = pendingSwap;
  pendingSwap = null;
  if (!file) return;
  try {
    if (want && app.project?.id !== want) await openProject(want);     // from the projects shelf
    if (!app.project) return;
    const bmp = await loadPhoto(file);
    app.sourceBitmap?.close?.();
    app.sourceBitmap = bmp;
    app.sourceFile = file;
    app.sourceHasAlpha = await sourceHasAlpha(bmp);
    const d = app.project, p = d.prep;
    d.source = { filename: file.name, width_px: bmp.width, height_px: bmp.height };
    Object.assign(p, { crop: null, rotate_deg: 0, flip_h: false, focal_regions: [] });
    p.shape.cuts = [];
    if (p.shape.mode === "alpha" && !app.sourceHasAlpha) p.shape.mode = "rect";
    else if (app.sourceHasAlpha) p.shape.mode = "alpha";
    for (const k of Object.keys(d.status)) d.status[k] = PENDING;
    app.prepped = app.proxy = app.solved = null;
    app.reach = 0;
    lastFiles = [];
    prepView = "crop";
    preSuggest = null;
    await store.putFile(d.id, "source", file);
    await Promise.all(["prepped", "solved", "face", "backface", "side"].map((n) => store.deleteFile(d.id, n)));
    facesMade.delete(d.id);
    await persistNow(await thumbBlob(bmp));
    toast("new photo in, settings kept: crop it, then next", 2400);
    go("prep");
    render();
  } catch (err) {
    console.error(err);
    toast("Couldn't open that photo");
  }
}
const swapPicker = h("input", { type: "file", accept: "image/*", hidden: true, onchange: swapPhoto });
document.body.append(picker, cameraPicker, filePicker, swapPicker);

/** New project: the "new" page, with the gallery opened straight away (still
 *  inside the tap, which a browser requires before it opens a picker). */
function newProject() {
  menuGo("new");
  picker.click();
}

// ---------------------------------------------------------------- saving
let persistTimer = 0;
function persistSoon() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => persistNow(), 700);
}

/** Save project.json now (and a fresh thumbnail, if given). */
let lastSaved = null;              // { at: Date, ok: bool } for the "saved" line on Export
const saveWatchers = new Set();
async function persistNow(thumb = undefined) {
  clearTimeout(persistTimer);
  if (!app.project) return false;
  app.project.modified = new Date().toISOString().slice(0, 19);
  try {
    await store.saveProject(app.project, thumb);
    lastSaved = { at: new Date(), ok: true };
    return true;
  } catch (err) {
    console.error(err);
    lastSaved = { at: new Date(), ok: false };
    toast("couldn't save - is the phone's storage full?", 3000);
    return false;
  } finally {
    saveWatchers.forEach((f) => f());
  }
}

// Any edit anywhere in the app schedules a save; leaving the app saves now.
for (const ev of ["input", "change", "click", "pointerup"]) root.addEventListener(ev, persistSoon);
document.addEventListener("visibilitychange", () => { if (document.hidden) persistNow(); });

/** 256px square PNG for the project list. */
/** The whole print, not square-cropped, for the projects shelf: at most 480 px
 *  on its long edge, clear outside the outline. */
function faceBlob(source, mask = null, mirror = false) {
  const k = Math.min(1, 480 / Math.max(source.width, source.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(source.width * k)); c.height = Math.max(1, Math.round(source.height * k));
  const ctx = c.getContext("2d");
  if (mask) {
    // the outline as alpha, at full size, then scaled down with the picture
    const full = document.createElement("canvas");
    full.width = source.width; full.height = source.height;
    const fx = full.getContext("2d");
    fx.drawImage(source, 0, 0);
    const id = fx.getImageData(0, 0, full.width, full.height);
    for (let i = 0; i < mask.length && i * 4 < id.data.length; i++) if (!mask[i]) id.data[i * 4 + 3] = 0;
    fx.putImageData(id, 0, 0);
    source = full;
  }
  if (mirror) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, "image/png"));
}

function thumbBlob(source) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const side = Math.min(source.width, source.height);
  c.getContext("2d").drawImage(source, (source.width - side) / 2, (source.height - side) / 2,
    side, side, 0, 0, 256, 256);
  return new Promise((r) => c.toBlob(r, "image/png"));
}

/** The small copy of the prepped image the live solve runs on. */
function makeProxy(canvas, mask) {
  const w = canvas.width, hh = canvas.height;
  const k = Math.min(1, SOLVE_PROXY / Math.max(w, hh));
  const pw = Math.max(1, Math.round(w * k)), ph = Math.max(1, Math.round(hh * k));
  const pc = document.createElement("canvas");
  pc.width = pw; pc.height = ph;
  const pctx = pc.getContext("2d", { willReadFrequently: true });
  pctx.imageSmoothingQuality = "high";
  pctx.drawImage(canvas, 0, 0, pw, ph);
  return { data: pctx.getImageData(0, 0, pw, ph), mask: shape.resize(mask, w, hh, pw, ph), w: pw, h: ph };
}

async function openProject(id) {
  // let a shelf picture being drawn finish first: it borrows app.project
  facesStop = true;
  await facesQueue;
  facesStop = false;
  facesMade.clear();
  await busy("opening…", async () => {
    const rec = await store.getProject(id);
    const file = await store.getFile(id, "source");
    if (!rec || !file) { toast("That project is missing its photo", 2600); return; }
    const bmp = await loadPhoto(file);
    app.sourceBitmap?.close?.();
    app.sourceBitmap = bmp;
    app.sourceFile = file;
    app.sourceHasAlpha = await sourceHasAlpha(bmp);
    app.project = sanitizeProject(rec.data);
    app.reach = 0;
    app.prepped = app.proxy = app.solved = null;
    const prepped = app.project.status.prep === COMPLETE ? await store.getFile(id, "prepped") : null;
    if (prepped) {
      const canvas = document.createElement("canvas");
      canvas.width = prepped.w; canvas.height = prepped.h;
      const data = new ImageData(new Uint8ClampedArray(prepped.rgba), prepped.w, prepped.h);
      canvas.getContext("2d").putImageData(data, 0, 0);
      app.prepped = { canvas, data, mask: prepped.mask || null, w: prepped.w, h: prepped.h };
      app.proxy = makeProxy(canvas, app.prepped.mask);
    } else if (app.project.status.prep === COMPLETE) {
      setStatus("prep", PENDING);
    }
    const solved = app.prepped && app.project.status.solve === COMPLETE ? await store.getFile(id, "solved") : null;
    if (solved) {
      const { s, lh, mode } = solveSettings();
      app.solved = { heights: solved.heights, w: solved.w, h: solved.h,
                     lut: solve.buildLut(solve.bandsOf(s), lh, mode).lut };
    } else if (app.project.status.solve === COMPLETE) {
      setStatus("solve", PENDING);
    }
    lastFiles = [];
    prepView = "crop";
    preSuggest = null;
    aspectKey = "free";
    const st = app.project.status;
    go(st.back === COMPLETE ? "export" : st.solve === COMPLETE ? "back" : st.prep === COMPLETE ? "solve" : "prep");
  }, { quiet: true });
}

/** Share sheet if the browser can share this file, else a download. */
async function saveBlob(blob, filename) {
  const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return;
    }
  } catch (err) {
    if (err?.name === "AbortError") return;
  }
  const url = URL.createObjectURL(file);
  const a = h("a", { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast(`saved ${filename} to downloads`, 2600);
}

async function packProject(id) {
  const rec = await store.getProject(id);
  const [source, prepped, solved] = await Promise.all(
    ["source", "prepped", "solved"].map((n) => store.getFile(id, n)));
  const st = rec.data.status;
  return projectzip.pack({ data: rec.data, source,
    prepped: st.prep === COMPLETE ? prepped : null,
    solved: st.prep === COMPLETE && st.solve === COMPLETE ? solved : null });
}

/** Every project on this phone in one .zip (a project .zip each, inside).
 *  "import" on Projects takes it back whole. */
async function backupAllProjects() {
  if (app.project) await persistNow();
  const result = await busy("backing up every project…", async () => {
    const recs = await store.listProjects();
    if (!recs.length) throw new Error("there are no projects to back up");
    const entries = [], skipped = [];
    for (const [i, rec] of recs.entries()) {
      try {
        const { blob, filename } = await packProject(rec.id);
        entries.push({ name: `${String(i + 1).padStart(3, "0")}-${filename}`, chunks: [new Uint8Array(await blob.arrayBuffer())] });
      } catch (err) { console.error(err); skipped.push(rec.data?.name || rec.id); }
    }
    const day = new Date().toISOString().slice(0, 10);
    return { blob: await makeZip(entries), filename: `huelite-backup-${day}-${entries.length}-projects.zip`, count: entries.length, skipped };
  }).catch((err) => { console.error(err); toast(`couldn't back up: ${err.message}`, 3600); return null; });
  if (!result) return;
  if (result.skipped.length) toast(`${result.skipped.length} couldn't be packed: ${result.skipped.join(", ")}`, 5000);
  await saveBlob(result.blob, result.filename);
}

/** The whole project as a desktop project folder, zipped. */
async function exportProjectZip(id) {
  if (app.project?.id === id) await persistNow();
  const result = await busy("packing project…", () => packProject(id)).catch((err) => { console.error(err); toast(`couldn't pack it: ${err.message}`, 3000); return null; });
  if (result) await saveBlob(result.blob, result.filename);
}

async function importProjectZip(file) {
  await busy("importing…", async () => {
    if (file.size > 2048 * 1024 * 1024) throw new Error("that file is too big to be a HueLite project");
    const bytes = new Uint8Array(await file.arrayBuffer());
    // a "back up all projects" file: one project .zip per entry
    const inner = [...readZip(bytes)].filter(([n]) => /\.zip$/i.test(n) && !n.startsWith("__MACOSX/"));
    if (inner.length) {
      let ok = 0;
      const failed = [];
      for (const [n, read] of inner) {
        try { await importProjectBytes(await read()); ok++; } catch (err) { console.error(err); failed.push(n); }
      }
      toast(`restored ${ok} project${ok === 1 ? "" : "s"}${failed.length ? ` · ${failed.length} failed` : ""}`, 3600);
      return;
    }
    const data = await importProjectBytes(bytes);
    toast(`imported "${data.name}"`, 2400);
  }).catch((err) => { console.error(err); toast(`couldn't import: ${err.message}`, 3600); });
  render();
}

async function importProjectBytes(bytes) {
  {
    const { data, source, prepped, solved } = await projectzip.unpack(bytes);
    if (!data.id || await store.getProject(data.id)) {
      // already on this phone: keep both
      if (data.id) data.name = `${data.name} (copy)`;
      data.id = uuid();
    }
    if (!prepped) data.status = { prep: PENDING, solve: PENDING, back: PENDING, export: PENDING };
    else if (!solved) data.status = { ...data.status, solve: PENDING, back: PENDING, export: PENDING };
    await store.putFile(data.id, "source", source);
    if (prepped) await store.putFile(data.id, "prepped", prepped);
    if (solved) await store.putFile(data.id, "solved", solved);
    let thumb = null;
    if (prepped) {
      const img = new ImageData(new Uint8ClampedArray(prepped.rgba), prepped.w, prepped.h);
      thumb = await thumbBlob(canvasOf(prepped.mask ? checkered(prepped.mask, prepped.w, prepped.h, img) : img));
    } else {
      thumb = await thumbBlob(await createImageBitmap(source));
    }
    await store.saveProject(data, thumb);
    return data;
  }
}

const zipPicker = h("input", { type: "file", accept: ".zip,application/zip", hidden: true,
  onchange: (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) importProjectZip(file);
  } });
document.body.append(zipPicker);

async function closeProject() {
  await persistNow();
  app.sourceBitmap?.close?.();
  app.sourceBitmap = null;
  app.sourceFile = null;
  app.project = app.prepped = app.proxy = app.solved = null;
  lastFiles.forEach((f) => URL.revokeObjectURL(f.url));
  lastFiles = [];
  menuPage = "main";
  go("prep");
}

// ---------------------------------------------------------------- layout
/** Stacked (preview over controls) on narrow/tall screens; side by side when
 *  the screen is square-ish or landscape; two previews at once when there is
 *  height to spare; a slim frame when the screen is short (phone on its side). */
const layout = { side: false, dual: false, short: false, tall: false };

function measureLayout() {
  const w = window.innerWidth, hh = window.innerHeight, ratio = w / Math.max(1, hh);
  const side = w >= 560 && ratio >= 0.85;
  // tall: room for three previews at once on Export (each would otherwise be a thumbnail on a square screen)
  return { side, dual: side && hh >= 780, short: hh < 520, tall: side && hh >= 1000 };
}

function applyLayout(next) {
  Object.assign(layout, next);
  const el = document.documentElement;
  el.dataset.side = layout.side ? "1" : "";
  el.dataset.dual = layout.dual ? "1" : "";
  el.dataset.short = layout.short ? "1" : "";
}

let layoutTimer = 0;
function onResize() {
  clearTimeout(layoutTimer);
  layoutTimer = setTimeout(() => {
    // a soft keyboard can shrink the window; never rebuild a screen mid-typing
    const a = document.activeElement;
    if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return;
    // AR takes the whole screen (and leaving full screen first resizes too): rebuilding
    // now would throw away the 3D viewer and end the AR session. Catch up when AR ends.
    if (arBusy) return;
    const next = measureLayout();
    const rebuild = next.side !== layout.side || next.dual !== layout.dual || next.short !== layout.short || next.tall !== layout.tall;
    const keep = root.querySelector(".pane.ctrl")?.scrollTop || 0;
    applyLayout(next);
    if (rebuild) {
      render();
      const c = root.querySelector(".pane.ctrl");
      if (c) c.scrollTop = keep;
    }
    cropper?.relayout();
    rail?.update();
  }, 150);
}
window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", onResize);
applyLayout(measureLayout());

// ---------------------------------------------------------------- shell
// ---- drawing another project's pictures while the menu is up: the stage
// helpers read app.project, so it is swapped in for a moment and put back.
// A render asked for meanwhile waits until it is back.
let ghost = 0, renderPending = false, facesQueue = Promise.resolve(), facesStop = false;
const facesMade = new Map();   // id -> Promise<{ front, back }>

async function withProject(state, fn) {
  const saved = { project: app.project, solved: app.solved, prepped: app.prepped, proxy: app.proxy };
  ghost++;
  try {
    Object.assign(app, state);
    return await fn();
  } finally {
    Object.assign(app, saved);
    ghost--;
    if (!ghost && renderPending) { renderPending = false; render(); }
  }
}

/** A project's front and back for the shelf, drawn from its saved solve and
 *  its Back settings, and kept so it is only drawn once. Projects from before
 *  the shelf never had these saved. */
function shelfFaces(rec) {
  if (!facesMade.has(rec.id)) {
    const job = facesQueue.then(async () => {
      if (facesStop) return { front: null, back: null };
      const [front0, back0] = await Promise.all([store.getFile(rec.id, "face"), store.getFile(rec.id, "backface")]);
      if (front0 && back0) return { front: front0, back: back0 };
      const [prepped, solved] = await Promise.all([store.getFile(rec.id, "prepped"), store.getFile(rec.id, "solved")]);
      if (!prepped || !solved || facesStop) return { front: front0, back: back0 };
      const d = sanitizeProject(rec.data), lh = d.solve.layer_height_mm;
      const { lut } = solve.buildLut(solve.bandsOf(d.solve), lh, d.solve.band_mode || "solid");
      const mask = prepped.mask || null;
      return withProject({ project: d, prepped: { mask, w: prepped.w, h: prepped.h }, proxy: null,
                           solved: { heights: solved.heights, w: solved.w, h: solved.h, lut } }, async () => {
        let front = front0, back = back0;
        if (!front) {
          const { baseLayers } = solveSettings();
          const top = canvasOf(mesh.renderTop({ heights: solved.heights, w: solved.w, h: solved.h, lut, mask, layerH: lh,
            baseMm: baseLayers * lh, cellMm: d.prep.physical_width_mm / solved.w, shaded: false }));
          front = await faceBlob(top, mask);
          if (front) await store.putFile(rec.id, "face", front);
        }
        if (!back) {
          const bk = backSettings(), plan = backPlan(bk);
          const art = await backart.renderBack(mesh.modelGrid(modelArgs()), { ...backArtOpts(bk), maxPixels: 600_000, minPx: 0.15 });
          const shown = bk.enabled && plan.usable ? art : { ...art, field: new Float32Array(art.field.length) };
          back = await faceBlob(canvasOf(backart.backPreview(shown, d.solve.filaments[0].hex, plan.hex)));
          if (back) await store.putFile(rec.id, "backface", back);
        }
        return { front, back };
      });
    });
    facesQueue = job.catch((err) => console.warn("shelf pictures for", rec.data?.name, err));
    facesMade.set(rec.id, job.catch(() => ({ front: null, back: null })));
  }
  return facesMade.get(rec.id);
}

function render() {
  if (ghost) { renderPending = true; return; }
  disposers.splice(0).forEach((fn) => fn());
  currentSheet?.close();
  currentSheet = null;
  cropper?.destroy();
  cropper = null;
  rail?.destroy();
  rail = null;
  root.innerHTML = "";
  // one-shot: resizes and rebuilds that follow don't replay the entrance
  if (enter) root.dataset.enter = enter; else delete root.dataset.enter;
  enter = null;
  noteReach();
  root.dataset.stage = app.stage;
  document.documentElement.dataset.stage = app.stage;
  sfx.setStage(app.stage);

  const home = !app.project;
  root.dataset.home = home ? "1" : "";
  const name = app.project?.name || "menu";
  sfx.setMenu(home);
  document.documentElement.dataset.menu = home && menuPage === "main" ? "1" : "";
  const n = STAGES.indexOf(app.stage) + 1;
  const header = h("header", { class: "top" },
    h("div", { class: "top-row" },
      h("h1", { class: "stage-title" }, home ? MENU_HEAD[menuPage][0] : `0${n} ${STAGE_LABELS[app.stage]}`),
      h("div", { class: "top-right" },
        soundButton(),
        app.project
          ? h("button", { class: "brand link", onclick: closeProject }, "☰ menu")
          : menuPage !== "main"
            ? h("button", { class: "brand link", onclick: () => menuGo("main") }, "‹ menu")
            : null)),
    home
      ? h("div", { class: "top-sub" }, MENU_HEAD[menuPage][1])
      : h("div", { class: "top-sub" },
          h("span", { class: "proj", onclick: rename }, name),
          h("span", { class: "dotsep" }, "·"),
          STAGE_SUB[app.stage]));

  const screen = h("main", { class: "screen" });
  const action = h("div", { class: "action" });
  try {
    ({ prep: renderPrep, solve: renderSolve, back: renderBackStage, export: renderExport, size: renderSize })[app.stage](screen, action);
  } catch (err) {
    // A stage that throws used to leave the page empty (black, no way out). Show what broke and keep the
    // stage buttons, so you can move to another stage and tell us the message.
    console.error(err);
    screen.replaceChildren(h("div", { class: "todo" }, h("b", {}, `${STAGE_LABELS[app.stage]} hit a problem`),
      h("p", {}, "Use the stages button to go to another stage, or ☰ menu to leave the project. Tell Claude this message:"),
      h("pre", { style: "white-space:pre-wrap;font-size:12px;user-select:text" }, String(err?.stack || err).slice(0, 900))));
  }
  const folded = !home && app.stage !== "prep";
  if (folded) {
    // beside the first button (Export has its save line above the buttons)
    const first = action.querySelector(":scope > .btn");
    if (first) action.insertBefore(stagePopButton(), first); else action.prepend(stagePopButton());
  }
  document.querySelector(".stage-stack")?.remove();
  const dock = h("div", { class: "dock" }, action.childElementCount ? action : null,
    home ? (menuPage === "main" ? menuFoot() : null) : folded ? null : renderStepper());
  const body = h("div", { class: "body" }, screen);
  root.append(header, body, dock);

  const ctrl = screen.querySelector(".pane.ctrl");
  if (ctrl) rail = attachRail(ctrl, screen);
  const groups = screen.querySelectorAll(".ctrl-inner > .group");
  groups.forEach((g, i) => g.style.setProperty("--i", String(Math.min(i, 9))));
  // the page arrives: a whoong that rises going forward and falls going back,
  // then a soft ping for each control group as it lands
  const how = root.dataset.enter;
  if (app.project && (how === "fwd" || how === "back")) {
    sfx.play(how === "fwd" ? "pageFwd" : "pageBack");
    sfx.play("arrive", groups.length);
  }

  // swipe left / right between stages
  if (app.project && pref("swipe", "on") !== "off") {
    const at = STAGES.indexOf(app.stage);
    disposers.push(attachSwipe(body, {
      drag: screen,
      canGo: (dir) => !!STAGES[at + dir] && (canOpen(STAGES[at + dir]) || isStale(STAGES[at + dir])),
      onGo: (dir) => (canOpen(STAGES[at + dir]) ? go(STAGES[at + dir]) : catchUp(STAGES[at + dir])),
      onBlocked: (dir) => {
        const to = STAGES[at + dir];
        if (to && !canOpen(to)) { sfx.play("blocked"); toast(`Finish ${STAGE_LABELS[STAGE_REQUIRES[to]]} first`); }
      },
    }));
  }
}

/** After Prep the stages fold into one small button in the action row; it opens
 *  them as a stack. Prep still shows the full row, to show the way. */
function stagePopButton() {
  const i = STAGES.indexOf(app.stage);
  const btn = h("button", { class: "stage-pop", type: "button", "aria-label": "stages", onclick: () => {
    const old = document.querySelector(".stage-stack");
    if (old) { old.remove(); btn.classList.remove("open"); return; }
    btn.classList.add("open");
    // Export at the top, Prep at the bottom, stacked up from the button
    const stack = h("div", { class: "stage-stack", role: "menu" }, [...renderStepper(true).children].reverse());
    const close = (e) => {
      if (stack.contains(e.target) && !e.target.closest(".step")) return;
      if (e.target.closest(".stage-pop")) return;
      stack.remove(); btn.classList.remove("open");
      document.removeEventListener("pointerdown", close, true);
    };
    setTimeout(() => document.addEventListener("pointerdown", close, true), 0);
    stack.addEventListener("click", (e) => { if (e.target.closest(".step")) { stack.remove(); document.removeEventListener("pointerdown", close, true); } });
    document.body.append(stack);
  } },
    h("b", {}, `0${i + 1}`),
    h("span", { class: "pips" }, STAGES.map((st) => h("i", { class: app.project?.status[st] === COMPLETE ? "on" : st === app.stage ? "here" : "" }))));
  return btn;
}

function renderStepper(inPopup = false) {
  return h("nav", { class: `stepper${inPopup ? " in-pop" : ""}` }, STAGES.map((s, i) => {
    const done = app.project?.status[s] === COMPLETE;
    const stale = isStale(s);
    const locked = !canOpen(s) && !stale;
    const cls = ["step", s === app.stage && "active", done && "done", stale && "stale", locked && "locked"]
      .filter(Boolean).join(" ");
    return h("button", { class: cls, title: stale ? "needs update" : null, onclick: () => {
      if (locked) { sfx.play("blocked"); return toast(`Finish ${STAGE_LABELS[STAGE_REQUIRES[s]]} first`); }
      if (stale) return catchUp(s);
      go(s);
    } }, h("span", { class: "num" }, `0${i + 1}`), STAGE_LABELS[s]);
  }));
}

/** The first stage that has changes not carried forward yet. */
const firstPending = () => WORK_STAGES.find((s) => app.project.status[s] !== COMPLETE);

/** Jump to a stage that needs the earlier ones re-run: say what will be
 *  redone, then redo it with the settings already chosen and go there. */
function catchUp(to) {
  const from = firstPending();
  const at = STAGES.indexOf(from), ti = STAGES.indexOf(to);
  if (at < 0 || at >= ti) return go(to);
  const redo = STAGES.slice(at + 1, ti).map((s) => STAGE_LABELS[s]);
  const what = [`apply your ${STAGE_LABELS[from]} changes`, redo.length ? `redo ${redo.join(" and ")}` : null]
    .filter(Boolean).join(", then ");
  actionSheet({
    title: `${STAGE_LABELS[from]} has changed`,
    actions: [
      [`update and go to ${STAGE_LABELS[to]}`, `This will ${what}. Your ${[...redo, STAGE_LABELS[to]].join(", ")} settings are kept.`,
        () => applyThrough(from, to)],
      [`stay on ${STAGE_LABELS[app.stage]}`, null, () => {}],
    ],
  });
}

async function applyThrough(from, to) {
  if (from === "prep") {
    if (app.stage !== "prep" || !cropper) { go("prep"); return toast("Finish Prep first"); }
    return commitPrep(to);
  }
  if (from === "solve") {
    if (!app.prepped) { go("solve"); return; }
    return commitSolve(to);
  }
  setStatus(from, COMPLETE);
  await persistNow();
  go(to);
}

/** Said once when an edit puts later, already-done stages out of date. */
function warnLater(stage) {
  const later = STAGES.slice(STAGES.indexOf(stage) + 1, app.reach + 1).map((s) => STAGE_LABELS[s]);
  if (later.length) toast(`${later.join(", ")} will update when you continue. Their settings are kept.`, 3200);
}

function refreshStepper() {
  root.querySelector(".stepper:not(.in-pop)")?.replaceWith(renderStepper());
  root.querySelector(".stage-pop")?.replaceWith(stagePopButton());
}

function go(stage) {
  const from = STAGES.indexOf(app.stage), to = STAGES.indexOf(stage);
  enter = app.project && from !== to ? (to > from ? "fwd" : "back") : "rise";
  app.stage = stage;
  render();
}

function rename() {
  if (!app.project) return;
  const next = prompt("Project name", app.project.name);
  if (next && next.trim()) { app.project.name = next.trim(); render(); }
}

// ---------------------------------------------------------------- prep
function renderPrep(screen, action) {
  if (!app.sourceBitmap) {
    renderHome(screen);
    return;
  }

  const p = app.project.prep;
  p.shape = { ...shape.DEFAULT_SHAPE, ...(p.shape || {}) };
  if (!Array.isArray(p.shape.cuts)) p.shape.cuts = [];   // lasso loops, in photo coordinates
  const invalidate = () => {
    if (app.project.status.prep === COMPLETE) { setStatus("prep", PENDING); refreshStepper(); warnLater("prep"); }
  };

  const cropHost = h("div");
  const readout = h("div");
  const shapeNote = h("p", { class: "meta shape-note" }, "");
  let widthField = null;
  /** The widest print of this crop that still fits the A1 plate (256 mm each way). */
  const fitToBed = (mm) => {
    const [, , w, hgt] = p.crop || cropper?.getCrop() || [0, 0, 1, 1];
    const most = isTiled(p) ? TILED_MAX_MM : PRINT_MAX_MM;
    return Math.max(20, Math.min(mm, Math.floor(most / Math.max(1, hgt / w))));
  };
  const updateReadout = (crop) => {
    const [, , w, hgt] = crop;
    const k = Math.min(1, outputPx(p, crop) / Math.max(w, hgt));
    const mmH = p.physical_width_mm * (hgt / w);
    const over = p.physical_width_mm > PRINT_MAX_MM + 0.5 || mmH > PRINT_MAX_MM + 0.5;
    const rows = [
      ["crop", `${w} × ${hgt} px`],
      ["solve", `${Math.round(w * k)} × ${Math.round(hgt * k)} px`],
      ["print", `${p.physical_width_mm.toFixed(0)} × ${mmH.toFixed(0)} mm${over && !isTiled(p) ? `  ⚠ over ${PRINT_MAX_MM} mm: won't fit the A1 plate with its brim` : ""}`],
    ];
    if (isTiled(p)) {
      const g = tiles.planGrid(p.physical_width_mm, mmH);
      const pc = tiles.pieceMm(p.physical_width_mm, mmH, g);
      rows.push(["pieces", `${g.cols} × ${g.rows} = ${g.cols * g.rows}, each up to ${pc.w.toFixed(0)} × ${pc.h.toFixed(0)} mm with tabs`]);
    }
    readout.replaceChildren(kv(rows));
  };

  // live shape preview, painted over the crop box by the cropper
  const painter = (oriented, [x, y, w, hgt]) => {
    queueResult();
    if (p.shape.mode === "rect" && !p.shape.cuts.length && !(p.corner_radius_mm > 0)) {
      shapeNote.textContent = "prints the whole crop";
      return null;
    }
    const id = cropSample(oriented, [x, y, w, hgt], PREP_OVERLAY_PX);
    const m = buildMask(id, [x, y, w, hgt]);
    shapeNote.textContent = shapeVerdict(p.shape.mode, m);
    if (!m) return null;
    return canvasOf(checkered(m, id.width, id.height));
  };

  // what Prep will actually hand to Solve: adjusted, with the shape cut
  const resultHost = h("div", { class: "result-view" });
  let resultTimer = 0;
  const renderResult = () => {
    if (!cropper || resultHost.hidden) return;
    const crop = cropper.getCrop();
    // a style is drawn at the size Prep commits (a big print: 800 px), so what you see is what Solve gets
    const styled = p.style.name && !bookmarkFront(p);
    const id = cropSample(cropper.oriented(), crop, styled ? MOBILE_OUTPUT_PX : PREP_RESULT_PX);
    const m = buildMask(id, crop);
    shape.flatten(id);
    // Pixel blocks and the denoise window are measured in pixels at output
    // resolution, and this preview is smaller than that. Scale both to the
    // preview, or it would show a smoother picture than Prep commits.
    const adj = { ...imaging.DEFAULT_ADJUSTMENTS, ...p.adjustments };
    const outW = Math.round(crop[2] * Math.min(1, outputPx(p, crop) / Math.max(crop[2], crop[3])));
    const shrink = id.width / Math.max(1, outW);
    if (adj.pixelize > 0) {
      const blockPreview = (1 + adj.pixelize * 23) * shrink;
      adj.pixelize = Math.max(0, Math.min(1, (blockPreview - 1) / 23));
    }
    if (adj.denoise > 0.01 && shrink < 1) {
      const radiusOut = Math.max(1, Math.round(adj.denoise * 4));
      adj.denoise = Math.max(1, Math.round(radiusOut * shrink)) / 4;
    }
    let done = imaging.finish(id, adj);
    if (styled) done = applyStyle(done, p.style, styleMask(m));
    const img = new ImageData(done.data, done.width, done.height);
    const c = canvasOf(m ? checkered(m, img.width, img.height, img) : img);
    c.className = "preview-out";
    resultHost.replaceChildren(c);
  };
  const queueResult = () => { clearTimeout(resultTimer); resultTimer = setTimeout(renderResult, p.style.name ? 260 : 120); queueKitThumbs(); };

  // ---- style kits: the 17 print textures, each shown on this photo. One tap redraws the picture in that texture.
  p.style = cleanStyle(p.style);
  const KIT_PX = 176;
  const kitTiles = new Map();          // style key ("" = the photo) -> { btn, pic }
  let kitOpen = pref("kitsOpen", "0") === "1", kitTimer = 0, kitRun = 0, kitDrawn = "";
  const kitTile = (key, label) => {
    const pic = h("span", { class: "kit-pic" });
    const btn = h("button", { class: "kit-tile", type: "button", onclick: () => pickStyle(key) }, pic, h("b", {}, label));
    kitTiles.set(key, { btn, pic });
    return btn;
  };
  const kitGrid = h("div", { class: "kit-grid" }, kitTile("", "No style"), STYLES.map((x) => kitTile(x.key, x.label)));
  const kitNow = h("span", { class: "meta" }, "");
  const kitArrow = h("span", { class: "kit-go" }, "");
  const kitHead = h("button", { class: "kit-head", type: "button", onclick: () => {
    kitOpen = !kitOpen;
    setPref("kitsOpen", kitOpen ? "1" : "0");
    syncKit();
    queueKitThumbs(0);
  } }, h("span", { class: "kit-mark" }, h("i"), h("i"), h("i"), h("i")),
    h("span", { class: "kit-title" }, h("b", {}, "Style kits"), kitNow), kitArrow);
  const styleChanged = () => { syncKit(); adjusted(); };
  const inkChips = chipGroup([{ key: "", label: "its own ink" }, ...INKS.map((x) => ({ key: x.key,
    label: h("span", { class: "kit-ink" }, h("i", { style: `background:${x.hex}` }), { ink: "black", cobalt: "blue", green: "green" }[x.key]) }))],
    p.style.ink, (k) => { p.style.ink = k; styleChanged(); });
  const kitTune = h("div", { class: "kit-tune" },
    inkChips,
    rangeField("style detail", Math.round(p.style.detail * 100), { min: 50, max: 200, step: 10,
      fmt: (v) => (v === 100 ? "normal" : v < 100 ? `bigger marks · ${v}%` : `finer marks · ${v}%`),
      oninput: (v) => { p.style.detail = Math.min(2, Math.max(0.5, v / 100)); adjusted(); } }),
    chipGroup([{ key: "no", label: "dark on light" }, { key: "yes", label: "light on dark" }], p.style.invert ? "yes" : "no",
      (k) => { p.style.invert = k === "yes"; styleChanged(); }),
    h("p", { class: "meta hint" }, "fine lines haven't been test printed yet: bigger marks and a bigger print are the safe side."));
  const kitBox = h("div", { class: "kit-box" }, kitHead, kitGrid, kitTune);
  function syncKit() {
    const on = p.style.name;
    kitBox.classList.toggle("open", kitOpen);
    kitGrid.hidden = !kitOpen;
    kitTune.hidden = !on;
    kitArrow.textContent = kitOpen ? "▴" : "▾";
    kitNow.textContent = on ? `on: ${styleLabel(on)}` : "turn the photo into one of 17 print textures";
    kitTiles.forEach(({ btn }, key) => { btn.classList.toggle("on", key === on); btn.setAttribute("aria-pressed", String(key === on)); });
  }
  function pickStyle(key) {
    if (p.style.name === key) return;
    p.style.name = key;
    styleChanged();
  }
  /** Draw the tiles one at a time, so the screen stays usable; only when open, and only if the picture changed. */
  function queueKitThumbs(wait = 700) {
    clearTimeout(kitTimer);
    kitTimer = setTimeout(async () => {
      if (!kitOpen || !cropper || !kitGrid.isConnected || bookmarkFront(p)) return;
      const crop = cropper.getCrop();
      const key = JSON.stringify([crop, p.rotate_deg, p.flip_h, p.shape]);
      if (key === kitDrawn) return;
      const run = ++kitRun;
      const id = cropSample(cropper.oriented(), crop, 360);
      const m = styleMask(buildMask(id, crop));
      shape.flatten(id);
      const thumb = thumbMaker(id, m);
      kitTiles.get("").pic.replaceChildren(canvasOf(m ? checkered(m, id.width, id.height, id) : id));
      for (const x of STYLES) {
        await nextFrame();
        if (run !== kitRun || !kitGrid.isConnected) return;
        kitTiles.get(x.key).pic.replaceChildren(thumb({ name: x.key }, KIT_PX));
      }
      kitDrawn = key;
    }, wait);
  }
  syncKit();
  disposers.push(() => { kitRun++; clearTimeout(kitTimer); });

  // mount after it's in the DOM so it can measure its width
  let ready = false; // don't treat the initial layout as a user edit
  requestAnimationFrame(() => {
    cropper = createCropper(cropHost, app.sourceBitmap, {
      rotateDeg: p.rotate_deg, flipH: p.flip_h, crop: p.crop,
      onChange: (crop) => {
        p.crop = crop;
        updateReadout(crop);
        if (ready) invalidate();
      },
    });
    const pre = SIZE_PRESETS.find((x) => x.key === p.preset);
    const a = ASPECTS.find((x) => x.key === aspectKey);
    if (pre) cropper.setAspect(presetSize(pre).w / presetSize(pre).h);
    else if (a?.ratio) cropper.setAspect(a.ratio);
    cropper.setOverlay(painter);
    p.crop = cropper.getCrop();
    updateReadout(p.crop);
    ready = true;
    showView(prepView);
  });

  const viewChips = chipGroup([{ key: "crop", label: "crop" }, { key: "result", label: "result" }],
    prepView, (k) => showView(k));
  function showView(k) {
    if (k !== "crop" && lassoOn) setLassoOn(false);   // nothing to draw on in the result view
    const was = prepView;
    prepView = k;
    cropHost.hidden = !layout.dual && k !== "crop";
    resultHost.hidden = !layout.dual && k !== "result";
    viewChips.querySelectorAll(".chip").forEach((c, i) => c.classList.toggle("on", (i === 0) === (k === "crop")));
    if (!resultHost.hidden) renderResult();
    if (!layout.dual && was !== k) pulse(k === "crop" ? cropHost : resultHost);
  }
  /** an adjustment moved: show its effect */
  const adjusted = () => {
    invalidate();
    if (!layout.dual && prepView !== "result") showView("result"); else queueResult();
  };

  const aspectChips = () => chipGroup(ASPECTS.map((a) => ({ key: a.key, label: a.label })),
    SIZE_PRESETS.some((x) => x.key === p.preset) ? null : aspectKey,
    (key) => { aspectKey = key; setPreset("custom"); cropper?.setAspect(ASPECTS.find((a) => a.key === key).ratio); });

  // ---- size: Print-Brick's three presets fix the crop's shape and the print's width
  const presetRow = () => chipGroup([
    ...SIZE_PRESETS.map((x) => ({ key: x.key, label: h("span", { class: "two-line" }, h("b", {}, x.label.replace(/^The /, "")),
      h("span", {}, x.tiled ? "big · pieces" : `${x.w} × ${x.h} mm${x.frame ? " +" : ""}`)),
      tip: x.frame ? `${x.label}: a ${x.w} × ${x.h} mm picture, plus a ${x.frame} mm border all round (${presetSize(x).w} × ${presetSize(x).h} mm in all)` : `${x.label}: ${x.w} × ${x.h} mm` })),
    { key: "custom", label: h("span", { class: "two-line" }, h("b", {}, "custom"), h("span", {}, "any size")) },
  ], p.preset, (key) => {
    const was = p.preset;
    setPreset(key);
    const pre = switchPreset(app.project, key, was);   // state.js: what the size changes on Prep and Solve
    if (pre) {
      const whole = presetSize(pre);
      if (widthField) widthField.querySelector("input").value = String(whole.w);
      cropper?.setAspect(whole.w / whole.h);
      const fresh = aspectChips(); aspectRow.replaceWith(fresh); aspectRow = fresh;
    }
    if (p.crop) updateReadout(p.crop);
    invalidate();
    cropper?.refreshOverlay();
    syncBm();
  });
  let presetEl = presetRow();
  presetEl.classList.add("presets");
  function setPreset(key) {
    if (p.preset === key) return;
    p.preset = key;
    const fresh = presetRow(); fresh.classList.add("presets"); presetEl.replaceWith(fresh); presetEl = fresh;
  }
  const cornerChips = chipGroup([0, 3, 6].map((r) => ({ key: r, label: r ? `rounded ${r} mm` : "square" })),
    [0, 3, 6].includes(p.corner_radius_mm) ? p.corner_radius_mm : null,
    (k) => { p.corner_radius_mm = k; invalidate(); cropper?.refreshOverlay(); });
  let aspectRow = aspectChips();

  const tolerance = rangeField("background tolerance", Math.round(p.shape.tolerance * 100), {
    min: 0, max: 100, fmt: (v) => `${v}%`,
    oninput: (v) => { p.shape.tolerance = v / 100; invalidate(); cropper?.refreshOverlay(); } });
  tolerance.hidden = p.shape.mode !== "knockout";

  const shapeChips = chipGroup([
    { key: "rect", label: "rectangle", tip: "The whole crop prints, edge to edge." },
    { key: "ellipse", label: "circle / oval", tip: "A circle or oval filling the crop. 1:1 for a true circle." },
    { key: "alpha", label: "cut-out", disabled: !app.sourceHasAlpha,
      tip: app.sourceHasAlpha ? "Cut to the image's own transparency."
                              : "Needs a PNG with a transparent background." },
    { key: "knockout", label: "knock out bg", tip: "Remove a plain background around the subject." },
  ], p.shape.mode, (key) => {
    p.shape.mode = key;
    tolerance.hidden = key !== "knockout";
    if (key === "ellipse" && aspectKey === "free") {
      aspectKey = "1:1";
      cropper?.setAspect(1);
      const fresh = aspectChips();
      aspectRow.replaceWith(fresh);
      aspectRow = fresh;
    }
    invalidate();
    cropper?.refreshOverlay();
  });

  // ---- painting: presets, suggest, image sliders, tools
  p.adjustments = { ...imaging.DEFAULT_ADJUSTMENTS, ...(p.adjustments || {}) };
  const paintNote = h("p", { class: "meta hint" },
    "decimate flattens the photo to this many colours: the fewer, the cleaner the print. suggest picks a starting point.");
  const setAdjustments = (adj, note) => {
    p.adjustments = { ...imaging.DEFAULT_ADJUSTMENTS, ...adj };
    const [freshKey, freshFine] = [buildKeySliders(), buildFineSliders()];
    keySliders.replaceWith(freshKey);
    fineSliders.replaceWith(freshFine);
    keySliders = freshKey;
    fineSliders = freshFine;
    if (note) paintNote.textContent = note;
    adjusted();
  };
  const undoBtn = h("button", { class: "chip", disabled: !preSuggest, onclick: () => {
    if (!preSuggest) return;
    setAdjustments(preSuggest, "back to what you had before suggest");
    preSuggest = null;
    undoBtn.disabled = true;
  } }, "↺ undo suggest");
  const PRESET_NOTES = {
    poster: "smoothed, a little punchier, 12 colours",
    painterly: "soft with edges kept, 18 colours",
    flat: "bold shapes only, 6 colours",
    pixel: "mosaic blocks, 8 colours",
  };
  const presets = h("div", { class: "chips" },
    Object.keys(imaging.PRESETS).map((k) => h("button", { class: "chip", onclick: () =>
      setAdjustments(imaging.PRESETS[k], `preset: ${k} - ${PRESET_NOTES[k]}`) }, k)));
  const suggestRow = h("div", { class: "suggest-row" },
    h("button", { class: "btn accent-btn", type: "button", onclick: () => {
      if (!cropper) return;
      preSuggest = { ...p.adjustments };
      undoBtn.disabled = false;
      const sample = cropSample(cropper.oriented(), cropper.getCrop(), 400);
      shape.flatten(sample);
      const { adjustments, reasons } = imaging.suggest(sample);
      setAdjustments(adjustments, `suggested - ${reasons.join("; ")}`);
    } }, "suggest for print"),
    undoBtn);

  const pct = (v) => (v ? `${v > 0 ? "+" : ""}${v}` : "0");
  const adjSlider = (label, key, min, max, fmt, { scale = 100, key: big = false } = {}) =>
    rangeField(label, Math.round(p.adjustments[key] * scale), { min, max, fmt, key: big,
      oninput: (v) => { p.adjustments[key] = v / scale; adjusted(); } });
  // decimate is the one that matters: first, biggest; sharpen rides along
  const buildKeySliders = () => h("div", { class: "decimate-box" },
    rangeField("decimate", p.adjustments.decimate || 1, { min: 1, max: 32, key: true,
      fmt: (v) => (v >= 2 ? `${v} colours` : "off"),
      oninput: (v) => { p.adjustments.decimate = v >= 2 ? v : 0; adjusted(); } }),
    adjSlider("sharpen", "sharpen", 0, 100, (v) => (v ? `${v}%` : "off")));
  // the rest live in "more adjustments", closed: suggest still sets them
  const buildFineSliders = () => h("div", {},
    adjSlider("saturation", "saturation", -100, 100, pct),
    adjSlider("brightness", "brightness", -60, 60, pct),
    adjSlider("contrast", "contrast", -60, 60, pct),
    adjSlider("denoise", "denoise", 0, 100, (v) => (v ? `${v}%` : "off")),
    adjSlider("pixelize", "pixelize", 0, 100, (v) => (v ? `${Math.round(1 + v / 100 * 23)} px blocks` : "off")),
    h("div", { class: "gap-top" }, presets),
    h("button", { class: "btn wide", style: "margin-top:8px",
      onclick: () => setAdjustments(imaging.DEFAULT_ADJUSTMENTS, "adjustments reset") }, "reset adjustments"));
  let keySliders = buildKeySliders();
  let fineSliders = buildFineSliders();
  const moreBox = h("details", { class: "more-box" },
    h("summary", {}, "saturation, brightness, contrast, denoise, pixelize, presets"),
    fineSliders);

  // ---- lasso: draw a loop around what you don't want; each loop chips more away
  let lassoOn = false;
  let bigBefore = null;           // preview size to go back to when the lasso closes
  const TOOLS = [
    { key: "cut", label: "cut away", tip: "Remove what's inside the loop." },
    { key: "back", label: "put back", tip: "Restore what a cut took away." },
    { key: "only", label: "keep only", tip: "Keep what's inside the loop, remove everything else." },
  ];
  const lassoNote = h("p", { class: "meta" }, "");
  const lassoBtn = h("button", { class: "btn wide lasso-btn", type: "button", onclick: () => setLassoOn(!lassoOn) }, "");
  const undoCut = h("button", { class: "chip", type: "button", onclick: () => {
    if (!p.shape.cuts.length) return;
    p.shape.cuts.pop();
    cutsChanged();
  } }, "↶ undo");
  const clearCuts = h("button", { class: "chip", type: "button", onclick: () => {
    if (!p.shape.cuts.length) return;
    if (p.shape.cuts.length > 1 && !confirm(`Remove all ${p.shape.cuts.length} cuts?`)) return;
    p.shape.cuts = [];
    cutsChanged();
  } }, "clear");
  const toolChips = chipGroup(TOOLS, lassoTool, (k) => { lassoTool = k; cropper?.setLassoTool(k); });
  const lassoBar = h("div", { class: "lasso-bar", hidden: true },
    toolChips, h("div", { class: "chips" }, undoCut, clearCuts,
      h("button", { class: "chip accent", type: "button", onclick: () => setLassoOn(false) }, "done")));

  function updateLassoUi() {
    const n = p.shape.cuts.length;
    lassoBtn.textContent = lassoOn ? "✓ done lassoing" : "✂ lasso cut";
    lassoBtn.classList.toggle("on", lassoOn);
    undoCut.disabled = !n;
    clearCuts.disabled = !n;
    lassoNote.textContent = lassoOn
      ? "draw a loop around the part to change with your finger. it works on top of the shape above."
      : n ? `${n} cut${n === 1 ? "" : "s"} so far. start the lasso to chip away more.`
          : "draw around anything you don't want printed. each loop chips a bit more away - undo steps back.";
  }
  function cutsChanged() {
    invalidate();
    cropper?.refreshOverlay();
    updateLassoUi();
  }
  function setLassoOn(on) {
    if (on && !cropper) return;
    lassoOn = on;
    const el = document.documentElement;
    if (on) {
      if (!layout.dual && prepView !== "crop") showView("crop");
      // a bigger photo to draw on (stacked layouts only)
      if (!layout.side) { bigBefore = el.dataset.big || ""; el.dataset.big = "1"; }
      cropper.setLasso({ tool: lassoTool, onStroke: (loop) => {
        p.shape.cuts.push({ tool: lassoTool, pts: loop });
        cutsChanged();
      } });
    } else {
      cropper?.setLasso(null);
      if (bigBefore !== null) { el.dataset.big = bigBefore; bigBefore = null; }
    }
    lassoBar.hidden = !on;
    updateLassoUi();
    requestAnimationFrame(() => { cropper?.relayout(); rail?.update(); });
  }
  updateLassoUi();
  disposers.push(() => {
    if (bigBefore !== null) document.documentElement.dataset.big = bigBefore;   // leaving mid-lasso
  });

  // ---- bookmark front (only while the Bookmark size is picked): a line-art design and a verse, drawn as the picture
  const bm = p.bookmark = cleanBookmark(p.bookmark);
  const bmHost = h("div", { class: "bm-preview" });
  const bmInfo = h("p", { class: "meta" }, "");
  const bmOn = () => bookmarkFront(p);
  let bmTimer = 0;
  const bmDraw = () => {
    clearTimeout(bmTimer);
    bmTimer = setTimeout(() => {
      if (!bmHost.isConnected || !bmOn()) return;
      const sz = bookmarkSize();
      const { canvas, textBottomMm, thinnestMm } = renderFront(bm, app.project.solve.filaments, { widthMm: sz.w, heightMm: sz.h, px: 0.25, braille: p.braille });
      canvas.className = "preview-out";
      bmHost.replaceChildren(canvas);
      const verdict = bm.design ? lineart.thinnestVerdict(thinnestMm) : { level: "ok" };
      bmInfo.textContent = [
        textBottomMm ? `text ends ${textBottomMm.toFixed(0)} mm down of ${sz.h} mm` : "no text yet",
        verdict.level !== "ok" ? `lines: ${verdict.text}` : null,
      ].filter(Boolean).join(" · ");
    }, 60);
  };
  const bmChanged = () => { invalidate(); bmDraw(); };
  const bmField = (label, value, o) => rangeField(label, Math.round(value * (o.scale || 1)), {
    min: o.min, max: o.max, step: o.step || 1, fmt: o.fmt, typeScale: o.scale || 1,
    oninput: (v) => { o.set(v / (o.scale || 1)); bmChanged(); } });
  const bmDesigns = h("select", { class: "val", "aria-label": "design", onchange: () => { bm.design = bmDesigns.value; bmChanged(); } },
    h("option", { value: "" }, "no design"),
    ...lineart.GROUPS.map((g) => h("optgroup", { label: g },
      ...lineart.DESIGNS.filter((d) => d.group === g).map((d) => h("option", { value: d.id }, d.name)))));
  bmDesigns.value = bm.design;
  const bmBox = h("div", { class: "bm-box" },
    h("p", { class: "meta hint" }, "the front of the bookmark: a line-art design and a verse, drawn in your filament colours instead of a photo."),
    chipGroup([{ key: "photo", label: "a photo" }, { key: "design", label: "design + verse" }], bm.on ? "design" : "photo", (k) => {
      bm.on = k === "design";
      if (bm.on && bm.flat) app.project.solve.border = { ...app.project.solve.border, mode: "flush" };   // a flat top has no raised rim
      syncBm(); invalidate();
    }),
    h("div", { class: "bm-fields", hidden: !bm.on },
      subHead("verse (on the front, at the top)"),
      h("input", { class: "val", type: "text", maxlength: "80", placeholder: "reference, e.g. John 3:16", value: bm.ref,
        oninput: (e) => { bm.ref = e.target.value; bmChanged(); } }),
      h("textarea", { class: "val", rows: "4", maxlength: "600", placeholder: "the verse", style: "width:100%;margin-top:6px",
        oninput: (e) => { bm.verse = e.target.value; bmChanged(); } }, bm.verse),
      bmField("text size", bm.text_mm, { min: 25, max: 90, scale: 10, fmt: (v) => `${(v / 10).toFixed(1)} mm`, set: (v) => { bm.text_mm = v; } }),
      bmField("text position (down from the top)", bm.text_y, { min: 0, max: 60, fmt: (v) => `${v} mm`, set: (v) => { bm.text_y = v; } }),
      subHead("design"),
      bmDesigns,
      bmField("design size", bm.zoom, { min: 50, max: 300, scale: 100, step: 5, fmt: (v) => `${v}%`, set: (v) => { bm.zoom = v; } }),
      bmField("move across", bm.shift_x, { min: -100, max: 100, fmt: (v) => `${v} mm`, set: (v) => { bm.shift_x = v; } }),
      bmField("move up / down", bm.shift_y, { min: -100, max: 100, fmt: (v) => `${v} mm`, set: (v) => { bm.shift_y = v; } }),
      bmField("line weight", bm.weight, { min: 60, max: 220, scale: 100, step: 5, fmt: (v) => `${(v / 100).toFixed(2)}×`, set: (v) => { bm.weight = v; } }),
      chipGroup([{ key: "normal", label: "as drawn" }, { key: "mirror", label: "mirrored" }], bm.mirror ? "mirror" : "normal", (k) => { bm.mirror = k === "mirror"; bmChanged(); }),
      subHead("top surface"),
      chipGroup([{ key: "flat", label: "flat top (inlay)", tip: "One flat top: the lines and text are colour swapped into its top layers, so nothing stands up from anything else." },
                 { key: "relief", label: "stacked relief", tip: "Each colour is its own height, so the text and lines stand up from the background." }],
        bm.flat ? "flat" : "relief", (k) => { bm.flat = k === "flat"; invalidate(); }),
      bmField("colour depth (flat top)", bm.inlay, { min: 2, max: 12, fmt: (v) => `${v} layers · ${(v * 0.08).toFixed(2)} mm`, set: (v) => { bm.inlay = v; } }),
      bmField("frame line (0 = none)", bm.frame_mm, { min: 0, max: 30, scale: 10, fmt: (v) => (v ? `${(v / 10).toFixed(1)} mm` : "none"), set: (v) => { bm.frame_mm = v; } }),
      h("p", { class: "meta hint" }, "flat top: the print is one even surface, with the text, lines and frame in colour inlaid into the top layers (about 0.5 mm of colour; a light colour on a dark one needs 5 or more layers to cover). the Solve and AR views still draw the stacked version, but the file and the slicer use the flat one."),
      h("button", { class: "btn wide gap-top", type: "button", onclick: () => {
        const back = app.project.export.back;
        Object.assign(back, { enabled: true, pattern: "design", design: bm.design, zoom: bm.zoom, shift_x: bm.shift_x, shift_y: bm.shift_y, weight: bm.weight });
        toast("the back now uses this design, at this size and position", 2600);
      } }, "use this design on the back too"),
      h("p", { class: "meta hint" }, "colours: background = slot 1, lines = slot 2, text = slot 3 (set in Solve; come back and press next to refresh). slot 4 is off, switch it on in Solve for a fourth colour.")));
  const bmFrame = frame("bookmark front", bmHost);

  // ---- braille on the front border (2026-12-28): the customer's words and place come with the order; move it here
  // like the text. A bookmark's runs along a long side (or both); a print's along its top border.
  p.braille = cleanBraille(p.braille);
  const brInfo = h("p", { class: "meta" }, "");
  const brSize = () => p.preset === "bookmark" ? bookmarkSize() : { w: p.physical_width_mm, h: p.physical_width_mm * ((p.crop?.[3] || 1) / Math.max(1, p.crop?.[2] || 1)) };
  const brSay = () => {
    const sz = brSize(), pl = placeBraille(p.braille, { widthMm: sz.w, heightMm: sz.h, bookmark: p.preset === "bookmark" });
    brInfo.textContent = !brailleOn(p) ? "no braille. the border stays as set in Solve."
      : `${pl.used} cells, ${pl.side === "top" ? "top border" : pl.side === "both" ? "both long borders" : `${pl.side} border`}, starts ${pl.pos} mm in`
        + `${p.braille.pos == null ? " (centred)" : ""} · up to ${pl.per} a border · border ${BRAILLE_BORDER_MM} mm`
        + (pl.fits ? "" : " · too long: pick both sides or fewer words") + (pl.dropped ? ` · no braille for: ${pl.dropped}` : "");
  };
  const brChanged = () => { invalidate(); brSay(); if (bmOn()) bmDraw(); };
  let brSides;
  const brSideRow = () => chipGroup([{ key: "auto", label: "auto" }, { key: "left", label: "left" }, { key: "right", label: "right" }, { key: "both", label: "both" }],
    p.braille.side === "top" ? "auto" : p.braille.side, (k) => { p.braille.side = k; brChanged(); });
  const brBox = h("div", { class: "br-box" },
    h("input", { class: "val", type: "text", maxlength: "80", placeholder: "words in braille (empty = none)", value: p.braille.text,
      oninput: (e) => { p.braille.text = e.target.value; brChanged(); } }),
    brSides = h("div", { class: "gap-top" }, brSideRow()),
    rangeField("braille position (mm in from the start)", p.braille.pos ?? 0, { min: 0, max: 120, fmt: (v) => `${v} mm`,
      oninput: (v) => { p.braille.pos = v; brChanged(); } }),
    h("button", { class: "btn wide gap-top", type: "button", onclick: () => { p.braille.pos = null; brChanged(); toast("braille centred", 1600); } }, "centre the braille"),
    brInfo,
    h("p", { class: "meta hint" }, "raised dots (0.6 mm) on the front border, which goes to 7 mm wide with braille. bookmarks: left reads down, right reads up; position is down from the top. prints: one line on the top border; position is in from the left. not test-printed yet."));
  brSay();
  /** Show the bookmark controls only with the Bookmark size, and its drawing instead of the crop when it is the front. */
  function syncBm() {
    const isBm = p.preset === "bookmark", mode = bmOn();
    bmBox.hidden = !isBm;
    kitBox.hidden = mode;      // a drawn front has no photo to restyle
    brSides.hidden = !isBm; brSay();
    bmBox.querySelector(".bm-fields").hidden = !bm.on;
    bmFrame.hidden = !mode;
    viewChips.hidden = mode;
    for (const el of [cropHost, resultHost]) { if (el.parentElement) el.parentElement.hidden = mode; }
    if (mode) bmDraw();
    else if (cropper) { showView(prepView); requestAnimationFrame(() => cropper?.relayout()); }
  }

  screen.append(
    layout.dual
      ? pane("view", frame("crop", cropHost), frame("result", resultHost), bmFrame, lassoBar)
      : pane("view", h("div", { class: "view-bar" }, viewChips, bigButton()),
          frame(null, cropHost, resultHost), bmFrame, lassoBar),
    pane("ctrl",
      kitBox,
      keySliders,
      suggestRow,
      paintNote,

      head("size"),
      presetEl,
      bmBox,

      head("braille"),
      brBox,

      head("crop"),
      h("div", { class: "row" },
        h("button", { class: "btn grow", onclick: () => {
          p.rotate_deg = (p.rotate_deg + 270) % 360; // counter-clockwise
          cropper?.setOrientation(p.rotate_deg, p.flip_h);
        } }, "↺ rotate"),
        h("button", { class: "btn grow", onclick: () => {
          p.flip_h = !p.flip_h;
          cropper?.setOrientation(p.rotate_deg, p.flip_h);
        } }, "⇋ flip"),
        h("button", { class: "btn grow", onclick: () => cropper?.reset() }, "reset")),
      h("div", { class: "gap-top" }, aspectRow),
      readout,
      widthField = numField("print width (mm)", p.physical_width_mm, { step: "1", min: 20, max: TILED_MAX_MM,
        onchange: (v) => { v = fitToBed(v); widthField.querySelector("input").value = String(v); p.physical_width_mm = v; setPreset("custom"); updateReadout(p.crop); invalidate(); cropper?.refreshOverlay(); } }),

      head("corners"),
      cornerChips,
      h("p", { class: "meta hint" }, "rounded corners peel far less than square ones."),

      head("shape"),
      shapeChips,
      h("div", { class: "gap-top" }, tolerance),
      shapeNote,
      !app.sourceHasAlpha && h("p", { class: "meta hint" },
        "tip: a PNG with a transparent background prints as exactly that outline."),

      head("lasso cut"),
      lassoBtn,
      lassoNote,

      head("more adjustments"),
      moreBox),
  );

  syncBm();
  action.append(
    h("button", { class: "btn ghost", onclick: () => projectToolsSheet(app.project.id, app.project.name, {
      extra: [["start a new project", "a fresh project with your default settings", () => picker.click()]] }) }, "project ▾"),
    h("button", { class: "btn primary", onclick: () => commitPrep() }, "next: solve  →"),
  );
}

/** Stacked layouts give the preview 40% of the screen; this stretches it. */
function bigButton() {
  const el = document.documentElement;
  return h("button", { class: "big-btn", type: "button", "aria-label": "bigger or smaller preview",
    title: "bigger / smaller preview", onclick: () => {
      el.dataset.big = el.dataset.big === "1" ? "" : "1";
      requestAnimationFrame(() => { cropper?.relayout(); rail?.update(); });
    } }, "⤢");
}

/** Solve's preview: normal, small, or folded away to just its buttons (stacked layouts only). */
function viewSizeButton() {
  const el = document.documentElement;
  const NEXT = { "": "small", small: "off", off: "" };
  const LABEL = { "": "▁", small: "▔", off: "▣" };
  const b = h("button", { class: "big-btn vs-btn", type: "button", "aria-label": "preview size: normal, small or hidden",
    title: "preview: normal / small / hidden", onclick: () => {
      el.dataset.vs = NEXT[el.dataset.vs || ""];
      b.textContent = LABEL[el.dataset.vs || ""];
      requestAnimationFrame(() => rail?.update());
    } }, LABEL[el.dataset.vs || ""]);
  return b;
}

// ---------------------------------------------------------------- home
const pref = (k, fb) => { try { return localStorage.getItem(`huelite.${k}`) ?? fb; } catch { return fb; } };
const setPref = (k, v) => { try { localStorage.setItem(`huelite.${k}`, v); } catch { /* private window */ } };

// A greyed-out slab, for a project that hasn't been solved yet.
const PLACEHOLDER_ART = `<svg viewBox="0 0 160 100" aria-hidden="true">
  <polygon points="22,56 100,38 142,52 64,74" fill="#2b2b28" stroke="#55554d" stroke-width="1.2" stroke-dasharray="4 3"/>
  <polygon points="22,56 64,74 64,83 22,65" fill="#222220" stroke="#55554d" stroke-width="1.2" stroke-dasharray="4 3"/>
  <polygon points="64,74 142,52 142,61 64,83" fill="#1b1b19" stroke="#55554d" stroke-width="1.2" stroke-dasharray="4 3"/>
</svg>`;

/** The solved print seen from the side, for the album. */
async function sideThumbFor(rec) {
  const [prepped, solved] = await Promise.all([store.getFile(rec.id, "prepped"), store.getFile(rec.id, "solved")]);
  if (!prepped || !solved) return null;
  const d = rec.data, lh = d.solve.layer_height_mm;
  const { lut } = solve.buildLut(solve.bandsOf(d.solve), lh, d.solve.band_mode || "solid");
  return renderSideThumb({ heights: solved.heights, w: solved.w, h: solved.h, mask: prepped.mask || null, lut,
    layerH: lh, baseMm: d.solve.base_mm || d.solve.base_layers * lh, physicalW: d.prep.physical_width_mm, maxCols: 320 });
}
let sideQueue = Promise.resolve();   // one GL context at a time

/** Route the home screen to whichever menu page is open. */
function renderHome(screen) {
  ({ main: menuMain, new: menuNew, projects: menuProjects, settings: menuSettings, help: menuHelp, about: menuAbout, dev: menuDev }[menuPage]
    || menuMain)(screen);
}

function menuProjects(screen) {
  if (pref("view", "shelf") === "shelf") return menuShelf(screen);
  const album = pref("view", "shelf") === "album";
  const holder = h("div", { class: "home-list" }, loader("loading projects", true));
  const collapsed = new Set((() => { try { return JSON.parse(pref("collapsed", "[]")); } catch { return []; } })());
  const keepCollapsed = () => setPref("collapsed", JSON.stringify([...collapsed]));

  const viewChips = projectViewChips(album ? "album" : "list");
  const newBtn = h("button", { class: "btn wide", type: "button", onclick: newProject }, "+ new project");

  screen.append(pane("ctrl",
    h("div", { class: "home-bar" }, head("saved prints"), viewChips),
    newBtn,
    holder,
    head("files"),
    h("button", { class: "btn wide", onclick: () => backupAllProjects() }, "back up all projects (.zip)"),
    h("button", { class: "btn wide gap-top", onclick: () => zipPicker.click() }, "import a project or a backup (.zip)"),
    h("p", { class: "meta" }, "zip a project folder on the Mac (Finder › Compress) and open it here, " +
      "or save one from here and unzip it into Documents/HueLite/projects on the Mac.")));

  const load = () => store.listProjects().then((raw) => {
    const recs = raw.map((r) => ({ ...r, data: sanitizeProject(r.data) }));
    if (!recs.length) {
      holder.replaceChildren(h("p", { class: "meta" }, "nothing saved yet - projects you start are kept on this phone."));
      return;
    }
    const folders = allFolders(recs.map((r) => r.data.group).filter(Boolean));
    const reload = () => load();

    const move = (rec) => folderSheet({ title: rec.data.name, folders, current: rec.data.group,
      onPick: async (g) => { await store.setGroup(rec.id, g); reload(); } });
    // a whole folder, with everything in it, into another folder (or to the top)
    const moveFolder = (path) => folderSheet({ title: `move "${folderLeaf(path)}"`, folders, exclude: path,
      current: folderParent(path), noneLabel: "top level",
      onPick: async (into) => {
        const to = joinFolder(into, folderLeaf(path));
        if (to !== path) { await store.renameGroup(path, to); reload(); }
      } });
    const remove = async (rec) => {
      if (!confirm(`Delete "${rec.data.name}" from this phone? This can't be undone.`)) return;
      await store.deleteProject(rec.id);
      render();
    };
    const meta = (rec) => {
      const next = WORK_STAGES.find((st) => rec.data.status[st] !== COMPLETE);
      const when = (rec.modified || "").replace("T", "  ").slice(0, 17);
      return `${when} · ${next ? `next: ${STAGE_LABELS[next].toLowerCase()}` : "complete"}`;
    };
    const pips = (rec) => h("span", { class: "pips" }, WORK_STAGES.map((st) =>
      h("i", { class: rec.data.status[st] === COMPLETE ? "on" : "" }, STAGE_LABELS[st])));

    const row = (rec) => {
      const img = h("img", { class: "thumb", alt: "" });
      if (rec.thumb) img.src = URL.createObjectURL(rec.thumb);
      return h("div", { class: "project" },
        h("button", { class: "project-open", onclick: () => openProject(rec.id) }, img,
          h("span", { class: "project-text" }, h("b", {}, rec.data.name), h("span", { class: "meta" }, meta(rec)), pips(rec))),
        h("button", { class: "project-del", title: "move to a folder", onclick: () => move(rec) }, "move"),
        h("button", { class: "project-del", title: "save as .zip", onclick: () => exportProjectZip(rec.id) }, "zip"),
        h("button", { class: "project-del", title: "delete", onclick: () => remove(rec) }, "✕"));
    };

    const card = (rec) => {
      const img = h("img", { alt: "", class: "side-img" });
      const ph = h("div", { class: "ph" });
      ph.innerHTML = PLACEHOLDER_ART;             // a fixed string above, never user data
      const art = h("div", { class: "card-art" }, ph, img,
        h("span", { class: "ph-cap" }, rec.data.status.solve === COMPLETE ? "" : "not solved yet"));
      if (rec.data.status.solve === COMPLETE) {
        sideQueue = sideQueue.then(async () => {
          let blob = await store.getFile(rec.id, "side");
          if (!blob) {
            blob = await sideThumbFor(rec);
            if (blob) await store.putFile(rec.id, "side", blob);
          }
          if (blob) {
            const url = URL.createObjectURL(blob);
            img.onload = () => { art.classList.add("has-art"); URL.revokeObjectURL(url); };
            img.src = url;
          }
        }).catch((err) => console.warn("no side view for", rec.data.name, err));
      }
      return h("div", { class: "card" },
        h("button", { class: "card-open", onclick: () => openProject(rec.id) }, art,
          h("span", { class: "card-text" }, h("b", {}, rec.data.name), h("span", { class: "meta" }, meta(rec)), pips(rec))),
        h("div", { class: "card-tools" },
          h("button", { type: "button", onclick: () => move(rec) }, "move"),
          h("button", { type: "button", onclick: () => exportProjectZip(rec.id) }, "zip"),
          h("button", { type: "button", onclick: () => remove(rec) }, "delete")));
    };

    // the folder tree: path -> { kids: [paths], items: [projects] }
    const tree = new Map([["", { kids: [], items: [] }]]);
    for (const f of folders) tree.set(f, { kids: [], items: [] });
    for (const f of folders) tree.get(folderParent(f)).kids.push(f);
    for (const r of recs) tree.get(r.data.group || "").items.push(r);
    const total = (p) => tree.get(p).items.length + tree.get(p).kids.reduce((s, k) => s + total(k), 0);

    // "g" is the full path; the head shows the folder's own name, indented by depth
    const groupHead = (g, n, depth = 0) => h("div", { class: "group-head", style: `--depth:${depth}` },
      h("button", { class: "group-toggle", type: "button", onclick: () => {
        if (collapsed.has(g)) collapsed.delete(g); else collapsed.add(g);
        keepCollapsed();
        reload();
      } }, `${collapsed.has(g) ? "▸" : "▾"}  ${g ? folderLeaf(g) : "no folder"}  (${n})`),
      // one button, so a nested folder's name keeps the width on a phone
      g ? h("button", { class: "chip group-more", type: "button", "aria-label": `${folderLeaf(g)} options`,
        onclick: () => folderActions(g) }, "⋯") : null);

    const folderActions = (g) => {
      const up = folderParent(g);
      actionSheet({ title: g.replaceAll("/", " › "), actions: [
        ["move", "into another folder, or to the top", () => moveFolder(g)],
        ["rename", null, async () => {
          const next = prompt("Folder name", folderLeaf(g));
          if (next === null || !folderName(next)) return;
          await store.renameGroup(g, joinFolder(up, folderName(next)));
          reload();
        }],
        ["ungroup", `its prints and folders move up into ${up ? folderLeaf(up) : "the top level"}`, async () => {
          if (!confirm(`Take everything out of "${folderLeaf(g)}"? Only the folder goes.`)) return;
          await store.renameGroup(g, up);
          reload();
        }],
      ] });
    };

    const list = (items) => h("div", { class: album ? "album-grid" : "projects" }, items.map(album ? card : row));
    /** One folder's contents: its sub-folders (each a head plus, when open, its own contents), then its prints. */
    const contents = (p, depth) => {
      const out = [];
      for (const k of tree.get(p).kids) {
        out.push(groupHead(k, total(k), depth));
        if (!collapsed.has(k)) {
          const inner = contents(k, depth + 1);
          if (inner.length) out.push(h("div", { class: "folder-body" }, inner));
        }
      }
      if (p && tree.get(p).items.length) out.push(list(tree.get(p).items));
      return out;
    };

    const nodes = [];
    if (!folders.length) nodes.push(list(recs));                      // no folders yet: a flat list
    else {
      nodes.push(...contents("", 0));
      const loose = tree.get("").items;
      if (loose.length) {
        nodes.push(groupHead("", loose.length));
        if (!collapsed.has("")) nodes.push(list(loose));
      }
    }
    holder.replaceChildren(...nodes);
  }).catch((err) => {
    console.error(err);
    holder.replaceChildren(h("p", { class: "meta" }, "couldn't read saved projects on this browser."));
  });
  load();
}

const projectViewChips = (current) => chipGroup(
  [{ key: "shelf", label: "shelf" }, { key: "list", label: "list" }, { key: "album", label: "album" }],
  current, (k) => { setPref("view", k); render(); });

const SORTS = {
  recent: { label: "recent", fn: (a, b) => (b.modified || "").localeCompare(a.modified || "") },
  name: { label: "a–z", fn: (a, b) => a.data.name.localeCompare(b.data.name, undefined, { numeric: true, sensitivity: "base" }) },
  size: { label: "size", fn: (a, b) => printSize(b.data).area - printSize(a.data).area },
  progress: { label: "progress", fn: (a, b) => stagesDone(b.data) - stagesDone(a.data) },
};
const stagesDone = (d) => WORK_STAGES.filter((st) => d.status[st] === COMPLETE).length;

/** A project's print size in mm and its preset's name, if it uses one. */
function printSize(d) {
  const w = d.prep.physical_width_mm;
  const c = d.prep.crop;
  const ar = c ? c[2] / Math.max(1, c[3]) : (d.source.width_px || 1) / Math.max(1, d.source.height_px || 1);
  const hgt = w / ar;
  const pre = SIZE_PRESETS.find((x) => x.key === d.prep.preset);
  return { w, h: hgt, ar, area: w * hgt, label: `${pre ? `${pre.label} · ` : ""}${Math.round(w)} × ${Math.round(hgt)} mm` };
}

/** The shelf: every print on edge in a sideways row (shelf.js), with sorting
 *  and a folder filter above it. */
// ---- AR from the shelf: walk through the saved prints in the room, one at a time
let xrAROk = false;               // this browser has WebXR AR (Android); found out at start
const xrARCheck = import("./arview.js").then((m) => m.canWebXRAR()).then((ok) => { xrAROk = ok; }).catch(() => {});

/** One saved project's AR model, built from its saved solve (lent to the app
 *  for the moment, like the shelf's pictures). */
async function arModelFor(rec) {
  const [prepped, solved] = await Promise.all([store.getFile(rec.id, "prepped"), store.getFile(rec.id, "solved")]);
  if (!prepped || !solved) throw new Error("not solved yet");
  const d = sanitizeProject(rec.data), lh = d.solve.layer_height_mm;
  const { lut } = solve.buildLut(solve.bandsOf(d.solve), lh, d.solve.band_mode || "solid");
  return withProject({ project: d, prepped: { mask: prepped.mask || null, w: prepped.w, h: prepped.h }, proxy: null,
                       solved: { heights: solved.heights, w: solved.w, h: solved.h, lut } }, async () => {
    const a = await arAssets();
    return { glb: makeGlb({ ...a.geo, upright: true }), sizeM: a.sizeM, name: a.name };
  });
}

if (import.meta.env.DEV) window.__arModelFor = arModelFor;
if (import.meta.env.DEV) Object.assign(window, { __hl: { go: (st) => go(st), menuGo: (pg) => menuGo(pg), closeProject: () => closeProject(), openProject: (id) => openProject(id), render: () => render(), app } });     // the test harness builds a library model directly

async function shelfAR(startId, recs) {
  if (!recs.length) return;
  arBusy = true;
  try {
    const { startWebXRAR } = await import("./arview.js");
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* already out */ } await new Promise((r) => setTimeout(r, 250)); }
    // one at a time, in the shelf pictures' queue (both borrow app.project)
    const load = (i) => { const job = facesQueue.then(() => arModelFor(recs[i])); facesQueue = job.catch(() => {}); return job; };
    const first = Math.max(0, recs.findIndex((r) => r.id === startId));
    const d0 = recs[first].data, s0 = printSize(d0);
    await startWebXRAR({ gallery: { count: recs.length, index: first, load }, sizeM: Math.max(s0.w || 200, s0.h || 200) / 1000,
      angle: "stand", onEnd: () => { arBusy = false; onResize(); } });
  } catch (err) {
    console.error(err);
    arBusy = false;
    toast(`AR didn't start (${err?.name || "error"}). Check the camera is allowed and "Google Play Services for AR" is up to date.`, 3600);
  }
}

function menuShelf(screen) {
  const holder = h("div", { class: "shelf-holder" }, loader("loading projects", true));
  const sortKey = SORTS[pref("sort", "recent")] ? pref("sort", "recent") : "recent";
  const folderKey = pref("shelfFolder", "*");
  const tools = h("div", { class: "shelf-tools" });
  screen.append(pane("ctrl",
    h("div", { class: "home-bar" }, head("saved prints"), projectViewChips("shelf")),
    tools,
    holder,
    h("button", { class: "btn wide gap-top", type: "button", onclick: newProject }, "+ new project"),
    head("files"),
    h("button", { class: "btn wide", onclick: () => backupAllProjects() }, "back up all projects (.zip)"),
    h("button", { class: "btn wide gap-top", onclick: () => zipPicker.click() }, "import a project or a backup (.zip)")));

  Promise.all([store.listProjects(), xrARCheck]).then(([raw]) => {
    const recs = raw.map((r) => ({ ...r, data: sanitizeProject(r.data) }));
    if (!recs.length) {
      holder.replaceChildren(h("p", { class: "meta shelf-empty" }, "nothing saved yet - projects you start are kept on this phone."));
      return;
    }
    const folders = allFolders(recs.map((r) => r.data.group).filter(Boolean));
    tools.replaceChildren(
      chipGroup(Object.entries(SORTS).map(([key, x]) => ({ key, label: x.label })), sortKey,
        (k) => { setPref("sort", k); render(); }),
      folders.length ? chipGroup([{ key: "*", label: "all" }, ...folders.map((f) => ({ key: f, label: f.replaceAll("/", " › ") })),
        { key: "", label: "no folder" }], folderKey, (k) => { setPref("shelfFolder", k); render(); }) : "");
    // "*" = everything (also when the remembered folder is gone), "" = not in a folder, else a folder and its sub-folders
    const want = folderKey === "" || folders.includes(folderKey) ? folderKey : "*";
    const inFolder = (g = "") => want === "*" || (want === "" ? !g : g === want || g.startsWith(`${want}/`));
    const shown = recs.filter((r) => inFolder(r.data.group || "")).sort(SORTS[sortKey].fn);
    if (!shown.length) {
      holder.replaceChildren(h("p", { class: "meta shelf-empty" }, "no prints in this folder."));
      return;
    }
    const items = shown.map((r) => {
      const d = r.data, size = printSize(d), next = WORK_STAGES.find((st) => d.status[st] !== COMPLETE);
      const when = (r.modified || "").slice(0, 10);
      return {
        id: r.id, name: d.name, size: size.label,
        sub: [when, next ? `next: ${STAGE_LABELS[next].toLowerCase()}` : "complete", d.group ? folderLeaf(d.group) : null].filter(Boolean).join(" · "),
        pips: WORK_STAGES.map((st) => [STAGE_LABELS[st], d.status[st] === COMPLETE]),
        hexes: d.solve.filaments.map((f) => f.hex),
        ar: xrAROk && d.status.solve === COMPLETE,
        aspect: Math.max(0.3, Math.min(3, size.ar)).toFixed(3),
        front: async () => (await shelfFaces(r)).front || r.thumb,
        back: async () => (await shelfFaces(r)).back,
      };
    });
    const lastId = pref("shelfAt", "");
    const shelf = createShelf(items, {
      open: (id) => { setPref("shelfAt", id); openProject(id); },
      ar: (id) => shelfAR(id, shown.filter((r) => r.data.status.solve === COMPLETE)),
      more: (id) => projectActions(shown.find((r) => r.id === id), folders),
    }, { start: Math.max(0, items.findIndex((x) => x.id === lastId)) });
    disposers.push(() => shelf.destroy());
    holder.replaceChildren(shelf.el);
  }).catch((err) => {
    console.error(err);
    holder.replaceChildren(h("p", { class: "meta" }, "couldn't read saved projects on this browser."));
  });
}

/** The long-press / ⋯ sheet for one project. */
// ---- project tools: one menu for duplicating a project, replacing its picture, and moving
// settings between projects (everything except the picture, name and crop)
let pendingSwap = null;       // a saved project to open when the replacement picture is chosen

/** A project's record as saved (the open project is saved first, so the record is current). */
async function recFor(id) {
  if (app.project?.id === id) await persistNow();
  return store.getProject(id);
}

function projectToolsSheet(id, name, { extra = [] } = {}) {
  actionSheet({ title: name || "project", actions: [
    ["replace the picture", "new photo, same settings: crop it again, then solve", () => { pendingSwap = id; swapPicker.click(); }],
    ["duplicate project", "a full copy: photo, settings and progress", async () => {
      const rec = await recFor(id);
      if (rec) await duplicateProject(rec);
    }],
    ["import settings from…", "bring another project's settings into this one", () => chooseProject(id, `bring settings into "${name}" from…`, (otherId) => copyBetween(otherId, id))],
    ["send settings to…", "put this project's settings onto another one", () => chooseProject(id, `send "${name}"'s settings to…`, (otherId) => copyBetween(id, otherId))],
    ...extra,
  ] });
}

/** A list of the other saved projects to pick from. */
async function chooseProject(exceptId, title, onPick) {
  const others = (await store.listProjects()).filter((r) => r.id !== exceptId);
  if (!others.length) return toast("no other projects yet");
  actionSheet({ title, actions: others.map((o) => {
    const d = sanitizeProject(o.data);
    return [d.name, `${printSize(d).label} · ${(o.modified || "").slice(0, 10)}`, () => onPick(o.id)];
  }) });
}

/** Everything but the photo, from one project onto another. */
async function copyBetween(fromId, toId) {
  const [a, b] = await Promise.all([recFor(fromId), recFor(toId)]);
  if (!a || !b) return;
  const from = sanitizeProject(a.data), to = sanitizeProject(b.data);
  if (!confirm(`Copy all of "${from.name}"'s settings onto "${to.name}"?\n\nEverything but the picture: colours, layers, thickness, foundations, border, back art, branding. "${to.name}" keeps its own photo, crop and name, and every stage is redone from Prep.`)) return;
  copySettings(from, to);
  to.modified = new Date().toISOString().slice(0, 19);
  await store.saveProject(to);
  await Promise.all(["prepped", "solved", "face", "backface", "side"].map((n) => store.deleteFile(toId, n)));
  facesMade.delete(toId);
  toast(`settings copied: "${from.name}" → "${to.name}"`, 2600);
  if (app.project?.id === toId) openProject(toId);
  else render();
}

/** A full copy of a saved project: its record and every stored file, under a new id. */
async function duplicateProject(rec) {
  const d = sanitizeProject(rec.data);
  const copy = { ...JSON.parse(JSON.stringify(d)), id: uuid(), name: `${d.name} copy`.slice(0, 120),
                 created: new Date().toISOString().slice(0, 19), modified: new Date().toISOString().slice(0, 19) };
  for (const n of ["source", "prepped", "solved", "side", "face", "backface"]) {
    const f = await store.getFile(rec.id, n);
    if (f != null) await store.putFile(copy.id, n, f);
  }
  await store.saveProject(copy, rec.thumb ?? null);
  setPref("shelfAt", copy.id);
  toast(`made "${copy.name}"`, 2200);
  render();
}

function projectActions(rec, folders) {
  if (!rec) return;
  actionSheet({ title: rec.data.name, actions: [
    ["open", null, () => openProject(rec.id)],
    ["rename", null, async () => {
      const next = prompt("Project name", rec.data.name);
      if (!next || !next.trim()) return;
      rec.data.name = next.trim().slice(0, 120);
      await store.saveProject(rec.data);
      render();
    }],
    ["move to a folder", rec.data.group ? `now in ${rec.data.group.replaceAll("/", " › ")}` : null, () => folderSheet({
      title: rec.data.name, folders, current: rec.data.group,
      onPick: async (g) => { await store.setGroup(rec.id, g); render(); } })],
    ["copy · replace · settings…", "duplicate, replace the picture, import or send settings", () => projectToolsSheet(rec.id, rec.data.name)],
    ["save as .zip", "to move it to the Mac or another phone", () => exportProjectZip(rec.id)],
    ["delete", "from this phone, for good", async () => {
      if (!confirm(`Delete "${rec.data.name}" from this phone? This can't be undone.`)) return;
      await store.deleteProject(rec.id);
      render();
    }],
  ] });
}

// ---------------------------------------------------------------- dev
/** Dev: defaults for new projects, notes both ways, versions and the changelog. */
function menuDev(screen) {
  const notes = h("textarea", { class: "dev-notes-input", placeholder: "ideas, bugs, things to change: Claude reads these when you share them",
    oninput: (e) => setPref("notesForClaude", e.target.value) });
  notes.value = pref("notesForClaude", "");
  const copyNotes = async () => {
    const text = `HueLite notes for Claude (${new Date().toISOString().slice(0, 10)}, v${APP_VERSION})\n\n${notes.value}`;
    try { await navigator.clipboard.writeText(text); toast("copied - paste it to Claude"); }
    catch {
      const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain" })), download: "huelite-notes-for-claude.txt" });
      a.click();
    }
  };
  const newDefaults = (() => { try { return JSON.parse(pref("newDefaults", "{}")) || {}; } catch { return {}; } })();
  const setDefault = (k, v) => { newDefaults[k] = v; setPref("newDefaults", JSON.stringify(newDefaults)); };
  const storage = h("span", {}, "…");
  navigator.storage?.estimate?.().then((e) => { storage.textContent = `${(e.usage / 1e6).toFixed(0)} MB used of ${(e.quota / 1e9).toFixed(1)} GB`; })
    .catch(() => { storage.textContent = "unknown"; });
  const count = h("span", {}, "…");
  store.listProjects().then((r) => { count.textContent = String(r.length); }).catch(() => {});

  screen.append(pane("ctrl",
    head("this build"),
    kv([["version", `${APP_VERSION} · ${VERSIONS[0].name}`], ["build", __BUILD__], ["projects", count], ["storage", storage]]),

    head("new projects start with"),
    h("p", { class: "meta" }, "size"),
    chipGroup([...SIZE_PRESETS.map((x) => ({ key: x.key, label: x.label.replace(/^The /, "") })), { key: "custom", label: "custom 200 mm" }],
      newDefaults.preset || "signature", (k) => setDefault("preset", k)),
    h("p", { class: "meta gap-top" }, "corners"),
    chipGroup([0, 3, 6].map((r) => ({ key: r, label: r ? `rounded ${r} mm` : "square" })), newDefaults.corners ?? 3, (k) => setDefault("corners", k)),
    h("p", { class: "meta gap-top" }, "front branding"),
    chipGroup([{ key: true, label: "on" }, { key: false, label: "off" }], newDefaults.brand ?? true, (k) => setDefault("brand", k)),

    head("app"),
    h("button", { class: "btn wide", type: "button", onclick: async () => {
      if (!confirm("Remake every shelf picture? They come back as you open each project.")) return;
      const recs = await store.listProjects();
      await Promise.all(recs.flatMap((r) => ["face", "backface", "side"].map((n) => store.deleteFile(r.id, n))));
      facesMade.clear();
      toast("shelf pictures cleared");
    } }, "clear shelf and album pictures"),
    h("button", { class: "btn wide gap-top", type: "button", onclick: () => menuGo("settings") }, "sound, motion and gestures ›"),
    h("button", { class: "btn wide gap-top", type: "button", onclick: () =>
      celebrate(Math.max(1, parseInt(pref("updates", "0"), 10) || 1), { version: APP_VERSION, name: VERSIONS[0].name, changes: VERSIONS[0].changes.slice(0, 2) }) },
      "preview the update screen"),

    head("notes for Claude"),
    notes,
    h("button", { class: "btn wide gap-top", type: "button", onclick: copyNotes }, "copy notes to send to Claude"),
    h("p", { class: "meta hint" }, "kept on this phone as you type."),

    head("notes from Claude"),
    CLAUDE_NOTES.map((n) => h("div", { class: "dev-note" }, h("b", {}, n.title), h("span", { class: "meta" }, n.body))),

    head("versions and changes"),
    VERSIONS.map((v) => h("div", { class: `dev-version${v.current ? " current" : ""}` },
      h("h3", {}, h("span", {}, `${v.v} · ${v.name}${v.current ? "  (current)" : ""}`), h("span", { class: "meta" }, v.dates)),
      h("ul", {}, v.changes.map((c) => h("li", {}, c))))),
  ));
}

// ---------------------------------------------------------------- main menu
let menuPage = "main";    // main | new | projects | settings | help | about

const MENU_HEAD = {
  main: ["Main menu", "photo → layered print"],
  new: ["New project", "pick a photo to start from"],
  projects: ["Projects", "your saved prints"],
  settings: ["Settings", "sound, motion and gestures"],
  help: ["Help", "how HueLite works"],
  about: ["About", "version and privacy"],
  dev: ["Dev", "settings, notes, versions"],
};

function menuGo(page) {
  enter = page === "main" ? "back" : "fwd";
  menuPage = page;
  render();
}

// small line icons, fixed strings (never user data)
const ICONS = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  kits: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM4 12h16M12 4v16M4 9l5-5M4 12l8-8M14 15h4M14 18h4M14 7l2 2 2-2M7 15v2M9 17v1"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
  folder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h6.5l2 2.5H21v10H3z"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
  file: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3z"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="9" r="1.5"/></svg>',
};
const icon = (name) => { const s = h("span", { class: "ico" }); s.innerHTML = ICONS[name]; return s; };

const menuItem = (n, title, hint, onclick, cls = "") =>
  h("button", { class: `menu-item ${cls}`, type: "button", onclick },
    h("span", { class: "mi-n" }, typeof n === "string" ? n : n),
    h("span", { class: "mi-t" }, h("b", {}, title), h("span", { class: "meta" }, hint)),
    h("span", { class: "mi-go" }, "›"));
/** The main menu's foot: the build, then Settings, Dev and Check for updates. */
function menuFoot() {
  const upd = menuTile("Updates", () => checkForUpdates(upd));
  upd.classList.add("upd-tile");
  if (updateWaiting) upd.classList.add("found");
  return h("div", { class: "menu-foot" },
    h("p", { class: "stamp" }, `v${APP_VERSION} · build ${__BUILD__}`),
    h("div", { class: "menu-tiles foot" },
      menuTile("Settings", () => menuGo("settings")),
      menuTile("Dev", () => menuGo("dev")),
      upd));
}

/** The smaller menu entries, as tiles in a grid under the big three. */
const menuTile = (title, onclick) => h("button", { class: "menu-tile", type: "button", onclick }, title);

function menuMain(screen) {
  let latest = null;
  const cont = menuItem(icon("play"), "Continue", "", () => latest && openProject(latest.id), "menu-continue lead");
  cont.hidden = true;
  const projects = menuItem(icon("folder"), "Projects", "saved prints and folders", () => menuGo("projects"), "lead");
  const list = h("div", { class: "menu-list" },
    menuItem(icon("plus"), "New project", "start from a photo", newProject, "lead first"),
    menuItem(icon("kits"), "Style kits", "a photo in one of 17 print textures", () => { setPref("kitsOpen", "1"); newProject(); }, "lead kits"),
    cont,
    projects,
    h("div", { class: "menu-tiles" },
      menuTile("Import .zip", () => zipPicker.click()),
      menuTile("Help", () => menuGo("help")),
      menuTile("About", () => menuGo("about"))));
  list.querySelectorAll(".menu-item, .menu-tiles").forEach((el, i) => el.style.setProperty("--i", String(i)));

  screen.append(
    pane("view", frame(null, h("div", { class: "hero" },
      h("div", { class: "hero-mark" }, h("i"), h("i"), h("i"), h("i"), h("i")),
      h("div", { class: "hero-word" }, "HUELITE"),
      h("div", { class: "hero-sub" }, "multi-colour relief prints for the Bambu Lab A1")))),
    pane("ctrl", list));

  store.listProjects().then((raw) => {
    if (!raw.length) return;
    const rec = raw[0];
    const d = sanitizeProject(rec.data);
    latest = rec;
    const next = WORK_STAGES.find((st) => d.status[st] !== COMPLETE);
    cont.querySelector(".meta").textContent = `${d.name} · ${next ? `next: ${STAGE_LABELS[next].toLowerCase()}` : "complete"}`;
    cont.hidden = false;
    projects.querySelector(".meta").textContent = `${raw.length} saved · prints and folders`;
  }).catch((err) => console.error(err));
}

function menuNew(screen) {
  screen.append(pane("ctrl",
    h("div", { class: "new-bar" }, head("new project"),
      h("div", { class: "new-alt" },
        h("button", { class: "chip new-src", type: "button", onclick: () => cameraPicker.click() }, icon("camera"), "camera"),
        h("button", { class: "chip new-src", type: "button", onclick: () => filePicker.click() }, icon("file"), "files"),
        h("button", { class: "chip new-src", type: "button", onclick: () => startBookmark() }, "bookmark"))),
    h("button", { class: "new-drop", type: "button", onclick: () => picker.click() },
      icon("image"), h("b", {}, "choose a photo"), h("span", { class: "meta" }, "from your gallery")),
    h("p", { class: "meta hint" }, "the gallery opens on its own. camera takes a new photo; files browses Downloads, Drive and other folders. " +
      "a PNG with a transparent background prints as exactly that outline.")));
}

function menuSettings(screen) {
  const on = (key, fb) => pref(key, fb);
  const storage = h("p", { class: "meta" }, "checking…");
  navigator.storage?.estimate?.().then(({ usage = 0, quota = 0 }) => {
    const mb = (n) => (n / 1048576 >= 1024 ? `${(n / 1073741824).toFixed(1)} GB` : `${(n / 1048576).toFixed(1)} MB`);
    storage.textContent = `projects use ${mb(usage)} of ${mb(quota)} this browser allows`;
  }).catch(() => { storage.textContent = "storage size isn't available in this browser"; });
  if (!navigator.storage?.estimate) storage.textContent = "storage size isn't available in this browser";

  screen.append(pane("ctrl",
    head("sound"),
    chipGroup([{ key: "on", label: "sound on" }, { key: "off", label: "sound off" }], sfx.isEnabled() ? "on" : "off",
      (k) => sfx.setEnabled(k === "on")),
    rangeField("volume", Math.round(sfx.getVolume() * 100), { min: 0, max: 100, fmt: (v) => `${v}%`,
      oninput: (v) => sfx.setVolume(v / 100) }),
    h("button", { class: "btn wide gap-top", type: "button", onclick: () => sfx.demo() }, "play a demo"),
    h("p", { class: "meta" }, "sounds are for moving between stages, a quiet tick on buttons, and finishing jobs. " +
      "the main menu, sliders and scroll bar are always silent. the ♪ button in the corner mutes everything."),

    head("explanations"),
    chipGroup([{ key: "off", label: "hide" }, { key: "on", label: "show" }], on("hints", "off"),
      (k) => { setPref("hints", k); applyHints(); }),
    h("p", { class: "meta" }, "the how-it-works notes under the controls on Prep, Solve and New project."),

    head("full screen"),
    h("label", { class: "check-row" },
      h("input", { type: "checkbox", checked: pref("fullscreen", "on") === "on", disabled: !canFull(), onchange: (e) => {
        setPref("fullscreen", e.target.checked ? "on" : "off");
        if (!e.target.checked && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        else enterFull();
      } }),
      h("span", {}, "full screen")),
    h("p", { class: "meta" }, canFull()
      ? "hides the browser's address bar and the phone's status bar. it comes on with your first tap."
      : "this browser doesn't allow full screen; add HueLite to the home screen instead."),

    head("motion"),
    chipGroup([{ key: "full", label: "full" }, { key: "calm", label: "calm" }], on("motion", "full"),
      (k) => { setPref("motion", k); applyMotion(); }),
    h("p", { class: "meta" }, "calm turns off the slides, fades and loaders (also followed automatically if the phone asks for reduced motion)."),

    head("gestures"),
    chipGroup([{ key: "on", label: "swipe between stages" }, { key: "off", label: "swipe off" }], on("swipe", "on"),
      (k) => setPref("swipe", k)),
    h("p", { class: "meta" }, "swipe left or right on blank screen to go to the next or previous stage. takes effect on the next screen."),

    head("storage"),
    storage,
    h("p", { class: "meta" }, "projects live in this browser on this phone only. zip a project to keep a copy elsewhere."),

    head("reset"),
    h("button", { class: "btn wide", type: "button", onclick: () => {
      if (!confirm("Reset sound, motion, gesture and view settings? Your projects are not touched.")) return;
      for (const k of ["sfx", "vol", "motion", "swipe", "view", "collapsed", "hints", "fullscreen"]) { try { localStorage.removeItem(`huelite.${k}`); } catch { /* private window */ } }
      applyMotion();
      location.reload();
    } }, "reset settings")));
}

function menuHelp(screen) {
  const para = (title, text) => [h("p", { class: "note" }, h("b", {}, title + "  "), text)];
  screen.append(pane("ctrl",
    head("the four steps"),
    para("01 Prep", "crop the photo, choose its shape (rectangle, oval, cut-out, or lasso your own), set the print width, and shape the picture. decimate (how many colours) and saturation matter most. style kits, at the top, redraws the photo in one of 17 print textures."),
    para("02 Solve", "choose up to four filaments. \"fit colours to photo\" picks the colours that make the printed stack look most like your photo. layers per filament set the thickness; print, angle, height and photo views show the result."),
    para("03 Back", "line art printed on the plate side, in a second filament: pick one of 40 designs (or topo lines), reseed it, set the line weight, and choose the info block, colour and thickness. it reads when the print is turned over."),
    para("04 Export", "check cost and size, pick the mesh detail, and save a Bambu .3mf (or STL) for the A1. open it in Bambu Studio."),

    head("moving around"),
    h("ul", { class: "tips" },
      h("li", {}, "tap the stage tabs at the bottom, or swipe left and right on blank screen."),
      h("li", {}, "a stage unlocks when the one before it is finished."),
      h("li", {}, "☰ menu (top right) saves and returns here; projects are kept automatically."),
      h("li", {}, "the grip on the right edge slides the scroll bar out; scrolling does too."),
      h("li", {}, "sliders: drag the handle, or use − and +. hold − or + to repeat.")),

    head("on the picture"),
    h("ul", { class: "tips" },
      h("li", {}, "crop: drag the box and its corners."),
      h("li", {}, "lasso cut: draw a loop. cut away, put back, or keep only what's inside. undo steps back."),
      h("li", {}, "3D angle view: drag to turn, pinch to zoom, double-tap to reset.")),

    head("tips"),
    h("ul", { class: "tips" },
      h("li", {}, "the flatter the photo looks (try the presets), the cleaner the print."),
      h("li", {}, "translucent blend mixes colours like layered filament; solid bands keep each colour pure."),
      h("li", {}, "a thin print can curl: add base depth or layers if Solve says so."),
      h("li", {}, "the A1 plate is 256 × 256 mm; a print wider or taller than that is flagged."),
      h("li", {}, "add to home screen for a full-screen app that works offline."))));
}

function menuAbout(screen) {
  screen.append(pane("ctrl",
    head("HueLite"),
    h("p", { class: "note" }, "turns a photo into a layered, multi-colour relief print for the Bambu Lab A1, entirely on this phone."),
    kv([["version", `build ${__BUILD__}`], ["runs", "offline, in this browser"], ["exports", ".3mf (Bambu) and .stl"]]),

    head("privacy"),
    h("p", { class: "note" }, "photos and projects never leave this phone: there is no account, no server and no tracking. " +
      "files are only shared when you export or zip a project."),

    head("source"),
    h("a", { class: "btn wide", href: "https://github.com/billywilliamsspacecop-web/huelite-mobile", target: "_blank", rel: "noopener noreferrer" },
      "github.com/billywilliamsspacecop-web/huelite-mobile")));
}

/** The print outline for an RGBA sample of the crop: the base shape the chips
 *  chose, then the hand cuts on top of it. null = print the whole crop. */
function buildMask(sample, crop) {
  const p = app.project.prep;
  const opts = { tolerance: p.shape.tolerance, pxPerMm: sample.width / p.physical_width_mm,
                 minFeatureMm: p.shape.min_feature_mm };
  let m = shape.build(p.shape.mode, sample, opts);
  const cuts = p.shape.cuts;
  if (cuts?.length && cropper) {
    const [cx, cy, cw, ch] = crop, { width: w, height: hh } = sample;
    m = shape.applyCuts(m, w, hh, cuts, (u, v) => {
      const [ox, oy] = cropper.toOriented(u, v);
      return [(ox - cx) * w / cw, (oy - cy) * hh / ch];
    });
    m = shape.clean(m, w, hh, opts.pxPerMm, opts.minFeatureMm);
  }
  const r = p.corner_radius_mm || 0;
  if (r > 0 && p.shape.mode !== "ellipse") m = shape.roundCorners(m, sample.width, sample.height, r * opts.pxPerMm);
  return m;
}

/** The outline a style should treat as a cut-out: a real cut (transparency, knocked-out background, lasso),
 *  not just rounded corners or an oval, which would get a line drawn round the whole print. */
function styleMask(m) {
  const sh = app.project.prep.shape;
  return m && (sh.mode === "alpha" || sh.mode === "knockout" || sh.cuts?.length) ? m : null;
}

function shapeVerdict(mode, m) {
  if (!m) return "prints the whole crop";
  const cover = shape.coverage(m);
  if (cover < 0.01) return "nothing left to print - lower the tolerance, or undo a cut";
  if (mode === "knockout" && cover > 0.985) return "no background found - raise the tolerance, or crop tighter";
  return `prints ${(cover * 100).toFixed(0)}% of the crop · checkered = no plate`;
}

async function commitPrep(to = "solve") {
  const p = app.project.prep;
  const drawn = bookmarkFront(p);     // a bookmark's design + verse: drawn in the filaments' colours, no photo to crop
  if (!cropper && !drawn) return;
  await busy("prepping…", async () => {
    const sz = bookmarkSize();
    const out = drawn ? renderFront(p.bookmark, app.project.solve.filaments, { widthMm: sz.w, heightMm: sz.h, px: 0.125, braille: p.braille }).canvas
      : cropper.output(outputPx(p, cropper.getCrop()));  // keeps transparency if the source had it
    const crop = drawn ? [0, 0, out.width, out.height] : cropper.getCrop();
    const w = out.width, hh = out.height;
    const ctx = out.getContext("2d", { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, hh);
    const mask = buildMask(data, crop);
    if (mask && shape.coverage(mask) < 0.01) {
      toast("The shape left nothing to print", 2600);
      return;
    }
    shape.flatten(data);
    // same order as the desktop: the outline is cut from the plain crop,
    // then the painting adjustments run on the flattened image
    let done = drawn ? data : imaging.finish(data, p.adjustments);   // a drawn front keeps its exact colours
    p.style = cleanStyle(p.style);
    if (!drawn && p.style.name) done = applyStyle(done, p.style, styleMask(mask));   // the style kit goes on last
    const prepped = new ImageData(done.data, w, hh);
    ctx.putImageData(prepped, 0, 0);
    app.prepped = { canvas: out, data: prepped, mask, w, h: hh };
    app.proxy = makeProxy(out, mask);
    app.solved = null;
    // a new style is a new set of colours: fit them again, unless they were picked by hand
    const look = drawn || !p.style.name ? "" : `${p.style.name}/${p.style.ink}/${p.style.invert ? 1 : 0}`;
    if (look !== p.style.fitted && app.project.solve.colours_auto) fitColours();
    p.style.fitted = look;
    p.output_px = [w, hh];
    setStatus("prep", COMPLETE);
    const id = app.project.id;
    await store.putFile(id, "prepped", { w, h: hh, rgba: prepped.data, mask });
    await store.deleteFile(id, "solved");
    await store.deleteFile(id, "side");
    const shown = mask ? canvasOf(checkered(mask, w, hh, prepped)) : out;
    await persistNow(await thumbBlob(shown));
    if (STAGES.indexOf(to) > 1 && solveNow()) { await saveSolved(); return finishTo(to); }
    go("solve");
  }, { quiet: true });
}

// ---------------------------------------------------------------- solve
/** The base in layers: the base depth chosen in Solve, raised (newer projects)
 *  until the whole print is thickness.total_mm tall and its thinnest spot,
 *  which is just the base, is at least thickness.min_mm. The base prints in
 *  slot 1 under everything, so the colours on the front don't change. */
function baseLayersFor(s) {
  const lh = s.layer_height_mm, t = s.thickness || {};
  const stack = solve.bandsOf(s).reduce((n, f) => n + (f.band_layers | 0), 0);
  let n = Math.max(2, s.base_layers | 0);
  if (t.min_mm) n = Math.max(n, Math.ceil(t.min_mm / lh - 1e-6));
  if (t.total_mm) n = Math.max(n, Math.ceil(t.total_mm / lh - 1e-6) - stack);
  return n;
}

function solveSettings() {
  const s = app.project.solve;
  const lh = s.layer_height_mm;
  return {
    s, lh,
    baseLayers: baseLayersFor(s),
    mode: s.band_mode || "solid",
    mm: app.project.prep.physical_width_mm,
  };
}

/** heights for one image at its own resolution, the same steps as the
 *  desktop's SolveWindow.recompute / _save */
/** The raised rim's height in layers: up to the frame slot's band, or (newer
 *  projects) that share of the whole stack, whichever is higher. */
function rimLayers(maxLayers) {
  const { s } = solveSettings();
  const b = s.border || {};
  const band = solve.bandEndLayer(solve.bandsOf(s), b.frame_slot ?? 1);
  return b.height == null ? band : Math.max(band, Math.round(b.height * maxLayers));
}

function solveImage({ data, mask, w, h }) {
  const { s, lh, mode, mm } = solveSettings();
  const { lut, owner } = solve.buildLut(solve.bandsOf(s), lh, mode);
  const dith = { dither: s.dither !== "none", amount: s.dither_amount ?? 1, bias: solve.reachBias(s.filaments, owner) };
  // colour rules: recolour what the photo has close to a picked colour before matching
  const photo = solve.applyColourRules(data.data, s.colour_rules, (slot) => {
    const f = s.filaments.find((x) => x.slot === slot);
    return f ? lut[Math.min(lut.length - 1, solve.bandEndLayer(solve.bandsOf(s), slot))] : null;
  });
  const f = solve.detailBlock(s.detail_mm ?? 0, mm / Math.max(1, w));
  let heights;
  if (bookmarkFront(app.project.prep)) {
    // a drawn bookmark front: exact colours, every pixel (0.125 mm), no blocks or dither (engine/bookmark.exactHeights)
    const bands = solve.bandsOf(s);
    heights = exactHeights(photo, w, h, bands, (slot) => solve.bandEndLayer(bands, slot));
  } else if (f > 1) {
    // solve in print-sized blocks, then spread them back over the pixels (see solve.detailBlock)
    const sm = solve.blockAverage(photo, mask, w, h, f);
    heights = solve.blockExpand(solve.solveHeights(sm.data, sm.w, sm.h, lut, dith), sm.w, sm.h, f, w, h);
  } else heights = solve.solveHeights(photo, w, h, lut, dith);
  heights = solve.applyMask(heights, mask);
  heights = solve.applySlope(heights, w, h, mm / Math.max(1, w), s.slope_mm_per_layer ?? 0);
  const border = s.border || {};
  if ((border.mode || "raised") !== "none") {
    heights = solve.applyBorder(heights, w, h, {
      // with braille the border is at least 7 mm: the dots need it (2026-12-28)
      widthPx: Math.round(Math.max(border.width_mm ?? 3, brailleOn(app.project.prep) ? BRAILLE_BORDER_MM : 0) * w / Math.max(1e-6, mm)),
      mode: border.mode || "raised",
      rimLayers: rimLayers(lut.length - 1),
      maxLayers: lut.length - 1,
      mask,
    });
  }
  heights = solve.applyMask(heights, mask);
  return { heights, lut, w, h };
}

function renderSolve(screen, action) {
  if (!app.prepped) {
    screen.append(h("div", { class: "todo" }, h("b", {}, "nothing prepped"),
      "Go back to Prep and continue from there."));
    return;
  }
  const { s } = solveSettings();
  const stock = DEFAULT_FILAMENTS.map((f) => f.hex.toUpperCase());
  if (!s.colours_seeded && s.filaments.every((f, i) => f.hex.toUpperCase() === stock[i])) {
    fitColours();
  }
  s.colours_seeded = true;

  const view = h("div", { class: "solve-view" });
  // one 3D view for the whole screen: made on first use, rebuilt in place as
  // the settings change, released when the screen goes
  let angle = null;
  const angleView = () => {
    if (angle === null) {
      angle = createView3D() || false;
      if (angle) disposers.push(() => angle.destroy());
    }
    return angle;
  };
  const ramp = h("div", { class: "ramp" });
  const readout = h("div");
  let live = null;

  const invalidate = () => {
    if (app.project.status.solve === COMPLETE) { setStatus("solve", PENDING); refreshStepper(); warnLater("solve"); }
  };

  /** One preview canvas for the current settings. */
  const renderView = (kind) => {
    const { lh, baseLayers, mm } = solveSettings();
    const { proxy } = app;
    const baseMm = baseLayers * lh;
    let el;
    if (kind === "source") {
      const id = new ImageData(new Uint8ClampedArray(proxy.data.data), proxy.w, proxy.h);
      if (proxy.mask) for (let i = 0; i < proxy.mask.length; i++) if (!proxy.mask[i]) id.data.set([17, 17, 16, 255], i * 4);
      el = canvasOf(id);
    } else if (kind === "height") {
      el = canvasOf(mesh.renderHeight({ heights: live.heights, w: proxy.w, h: proxy.h, mask: proxy.mask }));
    } else if (kind === "oblique") {
      const gl = angleView();
      if (gl) {
        gl.set({ heights: live.heights, w: proxy.w, h: proxy.h, mask: proxy.mask, lut: live.lut,
                 layerH: lh, baseMm, physicalW: mm, maxCols: SOLVE_PROXY });
        return gl.el;
      }
      el = mesh.renderOblique({ heights: live.heights, w: proxy.w, h: proxy.h, lut: live.lut, mask: proxy.mask,
        baseHex: s.filaments[0].hex, layerH: lh, baseMm, physicalW: mm, targetWidth: 640, maxCols: 180,
        shaded: solveShaded });
    } else {
      el = canvasOf(mesh.renderTop({ heights: live.heights, w: proxy.w, h: proxy.h, lut: live.lut,
        mask: proxy.mask, layerH: lh, baseMm, cellMm: mm / proxy.w, shaded: solveShaded }));
    }
    el.className = "preview-out";
    return el;
  };
  const draw = () => {
    if (!live) return;
    // with room to spare, show the angle view beside whatever is selected
    const els = [renderView(solveView)];
    if (layout.dual) els.push(renderView(solveView === "oblique" ? "sim" : "oblique"));
    view.replaceChildren(...els);
  };

  const recompute = () => {
    live = solveImage(app.proxy);
    const { lh, baseLayers, mm } = solveSettings();
    const t = solve.totals(solve.bandsOf(s), lh, baseLayers);
    const distinct = solve.distinctColours(live.lut);
    const border = s.border.mode || "raised";
    const rimMm = t.base_mm + rimLayers(live.lut.length - 1) * lh;
    const edge = border === "raised" ? `rim ${rimMm.toFixed(2)} mm` : border === "flush" ? "flush edge" : "no border";
    const waste = t.colour_layers - distinct + 1;
    const mode = app.project.prep.shape?.mode || "rect";
    readout.replaceChildren(kv([
      ["total", `${t.total_layers} layers · ${t.total_mm.toFixed(2)} mm`],
      ["base", `${t.base_mm.toFixed(2)} mm (${baseLayers} layers) · the thinnest spot`],
      ["outline", app.prepped.mask ? `${shape.MODE_LABELS[mode]} (${(shape.coverage(app.prepped.mask) * 100).toFixed(0)}% of crop)` : "rectangle"],
      ["edge", edge],
      ["rigidity", solve.rigidityNote(t.base_mm, t.base_mm, mm)],
      ["distinct", `${distinct} of ${t.colour_layers + 1} tones${waste > 6 ? ` · ${waste} duplicated, trim a band` : ""}`],
    ]));
    ramp.replaceChildren(...live.lut.map((c) => h("i", { style: `background:${solve.rgbToHex(c)}` })));
    updateStrips();
    draw();
  };
  const queue = () => { invalidate(); clearTimeout(solveTimer); solveTimer = setTimeout(recompute, 150); paintOpacity(); };

  const viewChips = chipGroup([
    { key: "sim", label: "print" }, { key: "oblique", label: "angle" },
    { key: "height", label: "height" }, { key: "source", label: "photo" },
  ], solveView, (k) => { solveView = k; draw(); pulse(view); });
  const lightChip = h("button", { class: `chip${solveShaded ? " on" : ""}`, type: "button",
    title: "Relief lighting on the top-down print. Off shows every tone flat, exactly as it prints.",
    onclick: () => { solveShaded = !solveShaded; lightChip.classList.toggle("on", solveShaded); draw(); } },
    "light");

  /** What band i really prints as if it were `hex`: the colour at the top of
   *  its layers in the solved stack, or null if it has none. */
  const printedAs = (i, hex) => {
    const fils = s.filaments.map((f, k) => (k === i ? { ...f, hex } : f));
    if (s.stack?.length || !(fils[i].band_layers | 0)) return null;
    const { lut } = solve.buildLut(fils, s.layer_height_mm, s.band_mode || "solid");
    const top = fils.slice(0, i + 1).reduce((n, f) => n + (f.band_layers | 0), 0);
    return solve.rgbToHex(lut[Math.min(lut.length - 1, top)].map(Math.round));
  };

  /** The prepped photo as a tap-to-pick surface for the colour sheet. */
  const photoPicker = () => {
    const { w, h: hh, data, mask } = app.prepped;
    const k = Math.min(1, 640 / Math.max(w, hh));
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(hh * k));
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const src = canvasOf(data);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, cw, ch);
    if (mask) {
      const shown = ctx.getImageData(0, 0, cw, ch);
      const small = shape.resize(mask, w, hh, cw, ch);
      ctx.putImageData(checkered(small, cw, ch, shown), 0, 0);
    }
    return {
      canvas: c,
      // average a small neighbourhood so one noisy pixel doesn't pick the colour
      sample(nx, ny) {
        const cx = Math.min(w - 1, Math.floor(nx * w)), cy = Math.min(hh - 1, Math.floor(ny * hh));
        let r = 0, g = 0, b = 0, n = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= w || y >= hh) continue;
          const pi = y * w + x;
          if (mask && !mask[pi]) continue;
          r += data.data[pi * 4]; g += data.data[pi * 4 + 1]; b += data.data[pi * 4 + 2]; n++;
        }
        return n ? toHex([r / n, g / n, b / n]) : null;
      },
    };
  };

  const openColour = (f, i, btn) => {
    currentSheet?.close();
    currentSheet = colourSheet({
      title: `slot ${f.slot} colour`,
      hex: f.hex,
      printedAs: (hex) => printedAs(i, hex),
      palette: solve.importColours(app.prepped.data.data, app.prepped.mask, 12),
      photo: photoPicker(),
      onChange: (hex) => {
        f.hex = hex; f.name = "";
        s.colours_auto = false;   // picked by hand: leave it alone from here on
        paintSpool(btn.querySelector(".spool") || btn, hex);
        btn.setAttribute("aria-label", `slot ${f.slot} colour ${hex}`);
        filEl.querySelector(".ams-icon")?.replaceWith(amsIcon(s.filaments.map((x) => x.hex)));
        queue();
      },
      onClose: () => { currentSheet = null; },
    });
  };

  // filaments
  let strips = [];
  /** the strip under each swatch: what that band really prints as, when that
   *  isn't simply the swatch */
  const updateStrips = () => {
    strips.forEach((el, i) => {
      const f = s.filaments[i];
      const pr = f && printedAs(i, f.hex);
      const was = f && hexToRgb(f.hex);
      el.hidden = !pr || hexToRgb(pr).every((c, k) => Math.abs(c - was[k]) <= 3);
      if (pr) el.style.background = pr;
    });
  };
  /** colours that were picked by the fit follow the stack when it changes */
  const refit = () => { if (s.colours_auto) { fitColours(); refitTable(); } };
  /** The slots as a 2 x 2 grid of small cards: swatch, TD and layers each. */
  // the filaments as Studio's AMS panel shows them: A1 and A2 down the left,
  // A4 and A3 down the right, a spool each; tap a spool for its colour
  const filTable = () => {
    strips = [];
    const n = s.filaments.length, half = Math.ceil(n / 2);
    const cell = (f, i, side) => {
      const strip = h("i", { class: "pr", hidden: true });
      strips[i] = strip;
      const btn = h("button", { class: "spool-btn", type: "button", "aria-label": `slot ${f.slot} colour ${f.hex}`,
        onclick: (e) => openColour(f, i, e.currentTarget) }, spool(f.hex), strip);
      const edge = i === 0 ? "lowest" : i === n - 1 ? "top" : "";
      const field = (label, input) => h("label", { class: "ams-field" }, h("span", {}, label), input);
      return h("div", { class: `ams-slot ${side}` },
        h("div", { class: "ams-spool-row" }, side === "left" ? [slotBadge(f.slot, "left"), btn] : [btn, slotBadge(f.slot, "right")]),
        h("div", { class: "ams-edge" }, `slot ${f.slot}${edge ? ` · ${edge}` : ""}`),
        h("div", { class: "ams-fields" },
          field("TD mm", h("input", { class: "val", type: "number", inputmode: "decimal", step: "0.05", min: "0.05", max: "6",
            value: Number(f.td_mm).toFixed(2), onchange: (e) => {
              const v = Math.min(6, Math.max(0.05, parseFloat(e.target.value) || f.td_mm));
              f.td_mm = v; e.target.value = v.toFixed(2); refit(); queue();
            } })),
          field("layers", h("input", { class: "val", type: "number", inputmode: "numeric", step: "1", min: "0", max: "120",
            value: String(f.band_layers), onchange: (e) => {
              const v = Math.min(120, Math.max(0, parseInt(e.target.value, 10) || 0));
              f.band_layers = v; e.target.value = String(v); refit(); queue();
            } }))));
    };
    const left = s.filaments.slice(0, half).map((f, k) => cell(f, k, "left"));
    const right = s.filaments.slice(half).map((f, k) => cell(f, half + k, "right")).reverse();
    return h("div", { class: "ams" },
      h("div", { class: "ams-head" }, amsIcon(s.filaments.map((f) => f.hex)),
        h("span", {}, "AMS"), h("span", { class: "meta" }, "slot 1 = A1, prints first")),
      h("div", { class: "ams-body" }, h("div", { class: "ams-col" }, left), h("div", { class: "ams-hub" }), h("div", { class: "ams-col" }, right)));
  };
  let filEl = filTable();
  const refitTable = () => {
    const fresh = filTable(); filEl.replaceWith(fresh); filEl = fresh;
    const o = orderRow(); orderEl.replaceWith(o); orderEl = o;
    paintReach();
  };

  // ---- stack order: which colour sits on which. Swapping moves a colour (with
  // its TD and layers) to another slot, so the AMS slots follow the new order.
  let picked = -1;
  const swapFil = (a, b) => {
    const F = s.filaments, keys = ["hex", "name", "td_mm", "band_layers", "reach"];
    const A = Object.fromEntries(keys.map((k) => [k, F[a][k]]));
    keys.forEach((k) => { F[a][k] = F[b][k]; F[b][k] = A[k]; });
  };
  const reordered = (note) => {
    s.colours_auto = false;     // a fit would put them back in its own order
    picked = -1;
    refitTable(); queue();
    if (note) toast(note, 2200);
  };
  const lum = (hex) => { const [r, g, b] = hexToRgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b; };
  const orderRow = () => {
    const F = s.filaments;
    const chips = F.map((f, i) => h("button", { type: "button", class: `ord-chip${i === picked ? " picked" : ""}`,
      "aria-label": `slot ${f.slot}, ${f.hex}`, style: `--fil:${f.hex}`, onclick: () => {
        if (picked < 0) { picked = i; const o = orderRow(); orderEl.replaceWith(o); orderEl = o; return; }
        if (picked !== i) { swapFil(picked, i); reordered(`swapped slots ${F[picked]?.slot ?? ""} and ${f.slot}`.replace("slots  and", "slots")); }
        else { picked = -1; const o = orderRow(); orderEl.replaceWith(o); orderEl = o; }
      } }, h("b", {}, amsName(f.slot))));
    return h("div", { class: "ord" },
      h("div", { class: "ord-strip" }, h("span", { class: "meta" }, "bottom"), chips, h("span", { class: "meta" }, "top")),
      h("p", { class: "meta hint" }, picked < 0 ? "tap two colours to swap them" : `now tap where ${amsName(F[picked].slot)} should go`),
      h("div", { class: "row" },
        h("button", { class: "btn grow", type: "button", onclick: () => {
          const n = F.length; for (let i = 0; i < n / 2; i++) swapFil(i, n - 1 - i);
          reordered("order flipped: the top colour is now at the bottom");
        } }, "⇅ flip order"),
        h("button", { class: "btn grow", type: "button", onclick: () => {
          const order = F.map((f, i) => i).sort((a, b) => lum(F[a].hex) - lum(F[b].hex));
          const snap = F.map((f) => ({ hex: f.hex, name: f.name, td_mm: f.td_mm, band_layers: f.band_layers, reach: f.reach }));
          order.forEach((from, to) => Object.assign(F[to], snap[from]));
          reordered("darkest at the bottom, lightest on top");
        } }, "dark → light")));
  };
  let orderEl = orderRow();

  // ---- repeat stack (experimental): a filament may come back in the stack, e.g. white under each colour.
  // Off = the normal one-band-per-filament method. Turning it off drops s.stack and nothing else changes.
  const stackRow = () => {
    const box = h("div", { class: "stack-box" });
    const F = s.filaments, lh = s.layer_height_mm;
    const change = () => { const nb = stackRow(); stackEl.replaceWith(nb); stackEl = nb; queue(); };
    if (!s.stack?.length) {
      box.append(h("p", { class: "meta hint" }, "experimental: let a colour repeat in the stack (white under each saturated colour, like hand-painted models). It starts as a copy of your current bands, so nothing changes until you edit it."),
        h("button", { class: "btn", type: "button", onclick: () => {
          s.stack = F.map((f) => ({ slot: f.slot, layers: f.band_layers | 0 })).filter((e) => e.layers > 0);
          change();
        } }, "try repeat stack"));
      return box;
    }
    const st = s.stack;
    box.append(h("p", { class: "meta hint" }, "repeat stack is ON: bands print bottom → top in this order, and the per-colour layers above are ignored. Colour fitting is paused. It starts as a copy of your bands, so nothing changes until you edit them: tap white under each colour, or change the rows."));
    const lum = (f) => { const c = hexToRgb(f.hex); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
    const white = F.reduce((a, f) => (lum(f) > lum(a) ? f : a), F[0]);
    box.append(h("button", { class: "btn", type: "button", onclick: () => {
      // a white band (6 layers) under every band that isn't white itself, except the lowest one
      const out = [];
      s.stack.forEach((e, i) => {
        if (i > 0 && e.slot !== white.slot && out[out.length - 1]?.slot !== white.slot) out.push({ slot: white.slot, layers: 6 });
        out.push(e);
      });
      s.stack = out;
      change();
    } }, `white under each colour (${white.name || amsName(white.slot)})`));
    st.forEach((e, i) => {
      const sel = h("select", { class: "val", onchange: () => { e.slot = +sel.value; change(); } },
        F.map((f) => h("option", { value: String(f.slot) }, `${amsName(f.slot)} ${f.hex}`)));
      sel.value = String(e.slot);
      const f = F.find((x) => x.slot === e.slot);
      box.append(h("div", { class: "row", style: `border-left:6px solid ${f ? f.hex : "#888"};padding-left:6px;align-items:center` },
        sel,
        h("input", { class: "val", type: "number", inputmode: "numeric", min: "0", max: "60", step: "1", value: String(e.layers),
          "aria-label": "layers", style: "width:4.5em", onchange: (ev) => { e.layers = Math.max(0, Math.min(60, Math.round(+ev.target.value || 0))); change(); } }),
        h("span", { class: "meta" }, `${(e.layers * lh).toFixed(2)} mm`),
        h("button", { class: "btn", type: "button", "aria-label": "move up", disabled: i === st.length - 1,
          onclick: () => { [st[i], st[i + 1]] = [st[i + 1], st[i]]; change(); } }, "↑"),
        h("button", { class: "btn", type: "button", "aria-label": "move down", disabled: i === 0,
          onclick: () => { [st[i], st[i - 1]] = [st[i - 1], st[i]]; change(); } }, "↓"),
        h("button", { class: "btn", type: "button", "aria-label": "remove band", disabled: st.length < 2,
          onclick: () => { st.splice(i, 1); change(); } }, "✕")));
    });
    box.append(h("div", { class: "row" },
      h("button", { class: "btn grow", type: "button", onclick: () => { st.push({ slot: F[0].slot, layers: 4 }); change(); } }, "+ add band on top"),
      h("button", { class: "btn grow", type: "button", onclick: () => { delete s.stack; change(); } }, "back to the standard method")),
      h("p", { class: "meta hint" }, `${st.reduce((n, e) => n + e.layers, 0)} colour layers in all. The first band prints at the bottom, on the base.`));
    return box;
  };
  let stackEl = stackRow();

  // ---- relief: how tall the colour stack is. Fewer layers per colour = a
  // flatter print with gentler steps between tones (the base keeps the total).
  const reliefNow = () => s.filaments.reduce((n, f) => n + (f.band_layers | 0), 0);
  let reliefRatios = null;
  const makeRelief = () => rangeField("relief (colour layers in all)", reliefNow(), { min: s.filaments.length, max: 80,
    fmt: (v) => `${v} layers · ${(v * s.layer_height_mm).toFixed(2)} mm`,
    oninput: (v) => {
      if (!reliefRatios) {
        const tot = Math.max(1, reliefNow());
        reliefRatios = s.filaments.map((f) => (f.band_layers | 0) / tot);
      }
      // share v out in the same proportions, at least one layer each
      const raw = reliefRatios.map((r) => Math.max(1, r * v));
      const ints = raw.map(Math.floor);
      let left = v - ints.reduce((a, b) => a + b, 0);
      raw.map((r, i) => [r - ints[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { ints[i]++; left--; } });
      s.filaments.forEach((f, i) => { f.band_layers = ints[i]; });
      clearTimeout(reliefTimer);
      reliefTimer = setTimeout(() => { reliefRatios = null; const fresh = filTable(); filEl.replaceWith(fresh); filEl = fresh; }, 600);
      refit(); queue();
    } });
  let reliefField = makeRelief();
  let reliefTimer = 0;

  // ---- colour reach: a tilt on how many of the in-between pixels each filament claims
  const reachEl = h("div", { class: "reach" });
  const resetReach = h("button", { class: "btn wide", type: "button", onclick: () => {
    s.filaments.forEach((f) => { f.reach = 0; }); paintReach(); queue(); } }, "reset reach");
  const syncReset = () => { resetReach.hidden = !s.filaments.some((f) => f.reach); };
  function paintReach() {
    reachEl.replaceChildren(
      ...s.filaments.map((f) => rangeField(`${amsName(f.slot)} · ${f.hex}`, f.reach || 0, { min: -100, max: 100, step: 5, typeMin: -100, typeMax: 100,
        fmt: (v) => (v === 0 ? "0 · as is" : v > 0 ? `+${v} · takes more` : `${v} · takes less`),
        oninput: (v) => { f.reach = Math.round(v); syncReset(); queue(); } })),
      resetReach);
    syncReset();
  }
  paintReach();

  // ---- colour tolerance: rules built by tapping the photo
  s.colour_rules = s.colour_rules || [];
  const rulesEl = h("div", { class: "rules" });
  const ruleText = (r) => `${r.shade === "this" ? "only this brightness" : "any shade"} · tolerance ${r.tol} → ` +
    (r.action === "slot" ? `fill with ${amsName(r.slot)}` : `${r.amount ?? 100}% less colour`);
  let ruleDirty = false;
  function paintRules() {
    rulesEl.replaceChildren(...[
      ...s.colour_rules.map((r) => h("div", { class: "rule-row" },
        h("span", { class: "rule-sw", style: `background:${r.hex}` }),
        h("div", { class: "rule-txt" }, h("b", {}, r.hex), h("span", { class: "meta" }, ruleText(r))),
        h("button", { class: "btn small", type: "button", onclick: () => openRule(r) }, "edit"),
        h("button", { class: "btn small", type: "button", "aria-label": `remove ${r.hex}`, onclick: () => {
          s.colour_rules = s.colour_rules.filter((x) => x !== r); ruleDirty = true; settleRules();
        } }, "✕"))),
      h("button", { class: "btn wide", type: "button", onclick: () => openRule(null) }, "＋ pick a colour on the photo"),
      !s.colour_rules.length ? h("p", { class: "meta hint" }, "nothing picked yet. e.g. tap the purple jacket, set \"any shade\", and give it less colour.") : null].filter(Boolean));
  }
  /** After rules change: re-fit the filament colours (the photo they fit is now different), repaint, re-solve. */
  function settleRules() {
    ruleDirty = false;
    refit(); paintRules(); queue();
  }
  function openRule(r) {
    currentSheet?.close();
    const rule = r || { hex: null, tol: 30, shade: "any", action: "less", slot: 1, amount: 100 };
    currentSheet = colourRuleSheet({
      title: r ? "change this colour rule" : "pick a colour to change",
      rule, photo: photoPicker(),
      slots: s.filaments.map((f) => ({ slot: f.slot, hex: f.hex, label: amsName(f.slot) })),
      onChange: () => { if (!s.colour_rules.includes(rule)) s.colour_rules.push(rule); ruleDirty = true; queue(); },
      onRemove: (x) => { s.colour_rules = s.colour_rules.filter((y) => y !== x); ruleDirty = true; },
      onClose: () => { currentSheet = null; if (ruleDirty) settleRules(); else paintRules(); },
    });
  }
  paintRules();

  // ---- opaque highlights: a light colour needs about 0.4 mm over the colour
  // under it to cover it. Thinner and the darker colour shows through (white over
  // tan prints cream), though every preview draws it as solid white.
  const OPAQUE_MM = 0.4;
  const thinBands = () => {
    const need = Math.max(2, Math.ceil(OPAQUE_MM / s.layer_height_mm - 1e-6));
    const F = s.filaments, out = [];
    let under = null;
    F.forEach((f, i) => {
      const n = f.band_layers | 0;
      if (!n) return;
      const top = F.slice(i + 1).every((g) => !(g.band_layers | 0));
      if (under && n < need && (top || lum(f.hex) > lum(under.hex))) out.push({ f, i, n });
      under = f;
    });
    return { need, out };
  };
  const opacEl = h("div", { class: "opac" });
  function paintOpacity() {
    const { need, out } = thinBands();
    opacEl.replaceChildren();
    if (!out.length) { opacEl.append(h("p", { class: "meta ok" }, "✓ every light colour on top is thick enough to cover what's under it.")); return; }
    const names = out.map((x) => `slot ${x.f.slot} (${x.n} layer${x.n === 1 ? "" : "s"})`).join(", ");
    opacEl.append(
      h("p", { class: "meta warn" }, `⚠ ${names} ${out.length === 1 ? "is" : "are"} thinner than ${OPAQUE_MM} mm. ` +
        "the colour underneath will show through: white highlights print cream, even though the preview and Studio draw them solid."),
      h("button", { class: "btn wide", type: "button", onclick: () => {
        out.forEach(({ f }) => { f.band_layers = need; });
        reliefRatios = null;
        const fresh = filTable(); filEl.replaceWith(fresh); filEl = fresh;
        const r = makeRelief(); reliefField.replaceWith(r); reliefField = r;
        refit(); queue();
        toast(`made opaque: ${need} layers (${(need * s.layer_height_mm).toFixed(2)} mm) each. the print gets taller.`, 3200);
      } }, "make highlights opaque"));
  }
  paintOpacity();

  s.thickness = s.thickness || { total_mm: null, min_mm: null };
  /** A thickness target on a slider (tenths of a mm, 0 = off); tap the value to type more. */
  const thickField = (label, key, lo, hi) => rangeField(label, Math.round((s.thickness[key] || 0) * 10), {
    min: 0, max: hi * 10, step: 1, typeScale: 10, typeMin: 0, typeMax: 60,
    fmt: (v) => (v ? `${(v / 10).toFixed(1)} mm` : "off"),
    oninput: (v) => { s.thickness[key] = v > 0 ? +(v / 10).toFixed(2) : null; queue(); } });
  const borderWidth = numField("rim width (mm)", s.border.width_mm ?? 3, { step: "0.5", min: 0.4, max: 15,
    onchange: (v) => { s.border.width_mm = v; queue(); } });
  const frameSlot = numField("frame colour (slot)", s.border.frame_slot ?? 1, { step: "1", min: 1, max: s.filaments.length,
    onchange: (v) => { s.border.frame_slot = Math.round(v); queue(); } });

  // with room beside the preview the summary sits under it; otherwise it
  // leads the controls
  const readoutBeside = layout.side && !layout.short;   // a short screen needs every pixel for the preview
  const summary = [ramp, h("p", { class: "meta" }, "reachable tones, bottom layer to top")];
  // The controls are split in three tabs. Every group stays in the page (the other tabs are only hidden),
  // so the live updates keep reaching them.
  const TAB_OF = { "filament colours": "colours", "highlights": "colours",
    "colour reach": "fitting", "colour tolerance": "fitting", "tones and dither": "fitting", "detail": "fitting",
    "foundations": "thickness", "border": "thickness", "summary": "thickness", "thickness": "thickness", "layers": "thickness" };
  const solveTabs = chipGroup([{ key: "colours", label: "colours" }, { key: "fitting", label: "fitting" }, { key: "thickness", label: "thickness & edge" }],
    solveTab, (k) => {
      solveTab = k;
      const c = screen.querySelector(".pane.ctrl");
      c.dataset.tab = k; c.scrollTop = 0;
      requestAnimationFrame(() => rail?.update());
    });
  screen.append(
    pane("view",
      h("div", { class: "view-bar" }, viewChips, lightChip, layout.side ? null : viewSizeButton(), layout.side ? null : bigButton()),
      frame(null, view),
      h("div", { class: "below-view" }, summary, readoutBeside ? readout : null)),
    pane("ctrl boxed",
      solveTabs,
      head("foundations"),
      sub("gentle slopes between colour levels, so each layer has something to sit on. 0.05 is the usual."),
      // 0-100 on the slider = 0.000-0.100 mm: the 0.01-0.05 that prints well is most of its travel
      rangeField("foundations", Math.min(100, Math.round((s.slope_mm_per_layer ?? 0) * 1000)), { min: 0, max: 100, key: true,
        fmt: (v) => (v ? `${(v / 1000).toFixed(3)} mm run / layer` : "off"),
        typeScale: 1000, typeMin: 0, typeMax: 5,
        oninput: (v) => { s.slope_mm_per_layer = v / 1000; queue(); } }),
      (s.slope_mm_per_layer ?? 0) > 0.1 && h("p", { class: "meta" },
        `this project is at ${s.slope_mm_per_layer.toFixed(2)}, past the slider's 0.100 end; moving it sets a new value.`),

      head("filament colours"),
      sub("the colour on each slot, in the order they print, and how thick each one is."),
      h("p", { class: "meta hint" }, "slot 1 prints lowest · tap a spool to choose its colour"),
      filEl,
      subHead("stack order"),
      orderEl,
      subHead("repeat stack"),
      stackEl,
      subHead("relief"),
      reliefField,
      h("p", { class: "meta hint" }, "lower = flatter, with gentler steps between colours. the thickness setting keeps the print solid underneath."),
      h("button", { class: "btn wide gap-top", onclick: () => {
        fitColours(); refitTable(); queue();
      } }, "fit colours to photo"),
      h("p", { class: "meta hint" }, "picks the filament colours that make the printed stack look most like your prepped photo. " +
        "the strip under a swatch is what that band really prints as."),

      head("colour reach"),
      sub("how much of the picture each filament takes. raise one to let it spread further, lower it to pull it back. 0 = matched purely by closeness."),
      reachEl,

      head("colour tolerance"),
      sub("pick a colour on the photo, say how close counts as the same, then give it less colour or swap it for a filament. good for a purple jacket taking over the print."),
      rulesEl,

      head("highlights"),
      sub("the lightest colours sit on top of darker ones. if they're too thin, the colour underneath shows through."),
      opacEl,

      head("tones and dither"),
      sub("translucent blends the colours smoothly; solid bands make crisp steps. dither mixes tones with a fine pattern."),
      chipGroup([{ key: "blend", label: "translucent blend" }, { key: "solid", label: "solid bands" }],
        s.band_mode || "blend", (k) => { s.band_mode = k; refit(); queue(); }),
      h("div", { class: "gap-top" },
        chipGroup([{ key: "bayer8", label: "dither on" }, { key: "none", label: "dither off" }],
          s.dither === "none" ? "none" : "bayer8", (k) => { s.dither = k; queue(); })),
      rangeField("dither amount", Math.round((s.dither_amount ?? 1) * 100), { min: 0, max: 200,
        fmt: (v) => `${v}%`, oninput: (v) => { s.dither_amount = v / 100; queue(); } }),

      head("detail"),
      sub("the smallest dot of colour the print plans."),
      chipGroup([{ key: 0, label: "every pixel" }, { key: 0.3, label: "0.3 mm" }, { key: 0.45, label: "0.45 mm" }, { key: 0.6, label: "0.6 mm" }],
        [0, 0.3, 0.45, 0.6].includes(s.detail_mm ?? 0) ? (s.detail_mm ?? 0) : null, (k) => { s.detail_mm = k; queue(); }),
      h("p", { class: "meta hint" }, "the smallest dot of colour. the printer lays lines about 0.4 mm wide: anything finer is dropped by the slicer " +
        "(white highlights vanish, backgrounds smear). around 0.45 mm keeps every dot printable, so what you see here is what Studio shows."),

      head("border"),
      sub("the frame round the picture, and how tall it stands."),
      chipGroup([{ key: "raised", label: "raised rim" }, { key: "flush", label: "flush" }, { key: "none", label: "none" }],
        s.border.mode || "raised", (k) => { s.border.mode = k; s.border.enabled = k !== "none"; queue(); }),
      app.prepped.mask && h("p", { class: "meta hint" }, "the rim follows the outline"),
      borderWidth,
      rangeField("rim height", Math.round((s.border.height ?? 0) * 100), { min: 0, max: 100, step: 5,
        fmt: (v) => (v ? `${v}% of the print${v >= 100 ? " (full)" : ""}` : "to its slot's band"),
        oninput: (v) => { s.border.height = v ? v / 100 : null; queue(); } }),
      h("p", { class: "meta hint" }, "a tall rim holds the edges flat: 100% stops most edge and corner peeling."),
      frameSlot,

      readoutBeside ? null : [head("summary"), readout],

      head("thickness"),
      sub("how thick the whole print is, and its thinnest spot."),
      thickField("total height", "total_mm", 3, 6),
      thickField("thinnest spot at least", "min_mm", 1, 3),
      h("p", { class: "meta hint" }, "the base under everything (slot 1) grows to reach these. it doesn't change the colours. " +
        "slide to 0 for off; tap a value to type one past the slider."),

      head("layers"),
      sub("layer height and the base under everything."),
      numField("layer height (mm)", s.layer_height_mm, { step: "0.02", min: 0.04, max: 0.3, fmt: (v) => v.toFixed(2),
        onchange: (v) => { s.layer_height_mm = v; queue(); } }),
      numField("base depth at least (mm)", +(s.base_layers * s.layer_height_mm).toFixed(2), { step: "0.2", min: 0.4, max: 8,
        fmt: (v) => v.toFixed(2),
        onchange: (v) => { s.base_layers = Math.max(2, solve.layersForMm(v, s.layer_height_mm)); queue(); } })),
  );

  const ctrlPane = screen.querySelector(".pane.ctrl");
  ctrlPane.dataset.tab = solveTab;
  ctrlPane.querySelectorAll(".ctrl-inner > .group").forEach((g, i) => {
    if (i === 0) { g.dataset.tab = "all"; g.classList.remove("box"); g.classList.add("tabs-group"); return; }
    g.dataset.tab = TAB_OF[g.querySelector(".section-head")?.textContent.replace(/^\[ | \]$/g, "")] || "colours";
  });
  action.append(
    h("button", { class: "btn ghost", onclick: () => go("prep") }, "back to prep"),
    h("button", { class: "btn primary", onclick: () => commitSolve() }, "next: back  →"),
  );
  requestAnimationFrame(recompute);
}

/** Set every slot's colour to what makes the printed stack match the photo
 *  (see solve.fitFilaments), not just the photo's own colours - a stack
 *  doesn't print its swatches, and translucent bands in particular never
 *  reach theirs. */
function fitColours() {
  const { s, lh, mode } = solveSettings();
  if (s.stack?.length) return;   // the fit assumes one band per filament
  const { data, mask } = app.prepped;
  // the photo as the print will see it: colours set to "less colour" shouldn't pull a filament towards them
  const px = solve.applyColourRules(data.data, (s.colour_rules || []).filter((r) => r.action !== "slot"), () => null);
  const seeds = solve.importColours(px, mask, s.filaments.length);
  const start = s.filaments.map((f, i) => seeds[i] ?? f.hex);
  const fitted = solve.fitFilaments(px, mask, s.filaments.map((f, i) => ({ ...f, hex: start[i] })),
    lh, mode, { start });
  fitted.forEach((hex, i) => { s.filaments[i].hex = hex; s.filaments[i].name = ""; });
  s.colours_auto = true;
}

async function commitSolve(to = "back") {
  await busy("solving at full size…", async () => {
    if (!solveNow()) return go("solve");
    await saveSolved();
    finishTo(to);
  }, { quiet: true });
}

/** Re-run Back with its kept settings when going past it, then go. */
async function finishTo(to) {
  if (STAGES.indexOf(to) > STAGES.indexOf("back")) { setStatus("back", COMPLETE); await persistNow(); }
  go(to);
}

/** The full-size solve; false (and a toast) when there is nothing to stack. */
function solveNow() {
  const { s } = solveSettings();
  if (solve.bandsOf(s).reduce((n, f) => n + (f.band_layers | 0), 0) < 2) {
    toast("Give at least one filament some layers", 2400);
    return false;
  }
  return true;
}

async function saveSolved() {
  const { s, lh, baseLayers, mode } = solveSettings();
  {
    app.solved = solveImage(app.prepped);
    s.base_mm = +(baseLayers * lh).toFixed(3);
    s.max_layers = app.solved.lut.length - 1;
    s.band_mode = mode;
    s.border.rim_layers = rimLayers(app.solved.lut.length - 1);
    s.swap_plan = solve.swapPlan(solve.bandsOf(s), lh, baseLayers);
    setStatus("solve", COMPLETE);
    lastFiles = [];
    const { heights, w, h: hh, lut } = app.solved;
    await store.putFile(app.project.id, "solved", { w, h: hh, heights });
    // the album's side view; a missing one is made later, so never block on it
    renderSideThumb({ heights, w, h: hh, mask: app.prepped.mask, lut, layerH: lh, baseMm: baseLayers * lh,
      physicalW: app.project.prep.physical_width_mm, maxCols: 320 })
      .then((blob) => blob && store.putFile(app.project.id, "side", blob)).catch(() => {});
    const top = canvasOf(mesh.renderTop({ heights, w, h: hh, lut, mask: app.prepped.mask, layerH: lh,
      baseMm: baseLayers * lh, cellMm: app.project.prep.physical_width_mm / w, shaded: false }));
    faceBlob(top, app.prepped.mask).then((b) => b && store.putFile(app.project.id, "face", b)).catch(() => {});
    await persistNow(await thumbBlob(top));
  }
}

// ---------------------------------------------------------------- size
// The print at its real size: a 3D model you can put in the room with AR
// (model-viewer: WebXR on Android Chrome, Quick Look on iPhone), its size in
// inches and centimetres, and a to-scale drawing next to everyday things.
let arPlace = "floor";        // floor = lying on a table | wall = hanging | float = standing in the air
let arLift = 1;               // floating: metres above the spot you tap
let arSpin = false;           // turn round slowly (in AR too), so the back comes round
let cmpPick = "";             // which everyday thing to compare with ("" = pick by size)

/** PNG bytes of a canvas (or ImageData), at most maxPx on its long edge. */
async function pngBytes(src, maxPx = 1024) {
  const c0 = src instanceof ImageData ? canvasOf(src) : src;
  const k = Math.min(1, maxPx / Math.max(c0.width, c0.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(c0.width * k)); c.height = Math.max(1, Math.round(c0.height * k));
  c.getContext("2d").drawImage(c0, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

/** Everything the 3D model and AR need from the open project (or one lent by
 *  withProject): the shape as exported (with the art border's band), sharp
 *  front and back pictures, the edges' layer strip, and the export's traced
 *  raised parts (front branding, art border). Pass .geo to makeGlb. */
async function arAssets() {
  const { s, lh, baseLayers, mm } = solveSettings();
  const { w, h: hh } = app.solved;
  const mask = app.prepped.mask;
  const back = backSettings();
  const baseMm = mesh.snappedBaseMm(baseLayers, lh);
  const thick = baseMm + tallestLayer() * lh;
  const frontImg = frontPreview(back);
  const shapeHeights = previewHeights();          // with the art border's band, as exported
  // the edges' picture: each layer in its filament's colour, a faint line between layers,
  // the base at the bottom (row 0 = the top of the print)
  const layerStrip = () => {
    const bands = mesh.bandBounds(solve.bandsOf(s));
    const rows = 6, H = Math.min(2048, Math.max(8, Math.ceil(thick / lh) * rows));
    const c = document.createElement("canvas");
    c.width = 4; c.height = H;
    const ctx = c.getContext("2d");
    for (let y = 0; y < H; y++) {
      const z = thick * (1 - (y + 0.5) / H);                        // mm from the bottom
      const k = z < baseMm ? 0 : Math.ceil((z - baseMm) / lh);       // layer above the base (0 = base)
      const band = bands.find((b) => k > b.start_h && k <= b.end_h) || (k <= 0 ? bands[0] : bands[bands.length - 1]);
      const rgb = hexToRgb(band?.hex || s.filaments[0].hex);
      const inLayer = ((z < baseMm ? z : z - baseMm) / lh) % 1;
      const line = inLayer < 1 / rows ? 0.82 : 1;                    // the layer line: a touch darker
      ctx.fillStyle = `rgb(${rgb.map((v) => Math.round(v * line)).join(",")})`;
      ctx.fillRect(0, y, 4, 1);
    }
    return ctx.getImageData(0, 0, 4, H);
  };
  // the raised parts the export adds as traced meshes: the front branding, the art border's pattern
  const exportExtras = async () => {
    const out = [];
    const rgbOf = (slot) => hexToRgb((s.filaments.find((f) => f.slot === slot) || s.filaments[0]).hex);
    try {
      const ring = artBorderPlan();
      if (ring?.patterned) {
        const art = backart.renderRingTop(mesh.modelGrid(modelArgs()), { pattern: back.pattern, design: back.design,
          seed: back.seed, weight: back.weight ?? 1, ...backFrame(back), title: app.project.name });
        for (const p of backart.ringParts(art, { z0: ring.z0, z1: ring.z1, slot: ring.slot, restSlot: ring.inlay ? ring.restSlot : null })) {
          out.push({ vertices: p.mesh.vertices, triangles: p.mesh.triangles, rgb: rgbOf(p.extruder) });
        }
      }
      const brand = brandPlan();
      if (brand?.ok) {
        const art = await backart.renderBrandTop(mesh.modelGrid(modelArgs()), { rimMm: brand.rimMm });
        if (art.fits) for (const p of backart.ringParts(art, { z0: brand.z0, z1: brand.z1, slot: brand.slot })) {
          out.push({ vertices: p.mesh.vertices, triangles: p.mesh.triangles, rgb: rgbOf(p.extruder) });
        }
      }
    } catch (err) { console.warn("AR: raised parts left out", err); }
    return out;
  };
  const plan = backPlan(back);
  const art = await backart.renderBack(mesh.modelGrid(modelArgs()), { ...backArtOpts(back), maxPixels: 2_500_000, minPx: 0.1 });
  const shown = back.enabled && plan.usable ? art : { ...art, field: new Float32Array(art.field.length) };
  // sharp pictures: 2048 px (phones take 4096), the edges' layer strip at full height
  const [front, backPng] = await Promise.all([pngBytes(frontImg, 2048), pngBytes(backart.backPreview(shown, s.filaments[0].hex, plan.hex), 2048)]);
  const sideTex = await pngBytes(layerStrip(), 4096);
  const extra = await exportExtras();
  return {
    name: app.project.name, sizeM: Math.max(mm, mm * hh / w) / 1000,
    geo: { heights: shapeHeights, w, h: hh, mask, widthMm: mm, layerH: lh, baseMm, front, back: backPng,
           sideTex, zMaxMm: thick, extra, edgeRgb: hexToRgb(s.filaments[0].hex) },
  };
}

function renderSize(screen, action) {
  if (!app.solved) {
    screen.append(h("div", { class: "todo" }, h("b", {}, "nothing solved"), "Go back to Solve and continue from there."));
    return;
  }
  if (app.project.status.size !== COMPLETE) app.project.status.size = COMPLETE;
  const { s, lh, baseLayers, mm } = solveSettings();
  const { w, h: hh, heights } = app.solved;
  const mask = app.prepped.mask;
  const back = backSettings();
  const Hmm = mm * hh / w;
  const baseMm = mesh.snappedBaseMm(baseLayers, lh);
  const thick = baseMm + tallestLayer() * lh;
  const frontImg = frontPreview(back);
  const big = Math.max(mm, Hmm) > 600;

  // ---- 3D and AR
  const host = h("div", { class: "ar-host" }, loader("loading 3D", true));
  const arNote = h("p", { class: "meta ar-note" });
  const paintArNote = () => {
    if (arBtn.disabled || arDead) return;           // a "can't" or "try again" message stays
    if (ownAR) {
      arNote.textContent = "tap \"view in AR\": the print appears in front of you at its real size, " + (arPlace === "floor" ? "lying flat" : "standing up") +
        ". drag to move it any way, flick it, pinch to push it away or bring it closer, twist to turn it, and walk into it to bump it. " +
        "buttons in AR: spin, flip, lay flat, bring here.";
      return;
    }
    arNote.textContent = `tap "view in AR" and point the camera at ${arPlace === "wall" ? "a wall" : "the floor"}. it's at its real size (it can't be scaled). ` +
      (arPlace === "float" ? `it floats ${arLift < 1 ? "30 cm" : arLift === 1 ? "1 m" : "1.5 m"} above the spot, standing up. ` : "") +
      "drag one finger to slide it, twist two fingers to turn it" + (arSpin && arPlace !== "wall" ? ", and it turns by itself so you can see the back." : ".");
  };
  // AR takes over the screen itself: leave our full screen first, and don't
  // grab it back (enterFull) while AR is starting or running, or Chrome's
  // WebXR session fails without a word
  const startAR = async () => {
    arBusy = true;
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* already out */ } await new Promise((r) => setTimeout(r, 250)); }
    if (ownAR && arBytes) {
      // our own viewer: it floats in front of you and moves any way (arview.js)
      arNote.textContent = "starting AR… allow the camera if asked.";
      try {
        const { startWebXRAR } = await import("./arview.js");
        await startWebXRAR({ glb: arBytes, sizeM: Math.max(mm, Hmm) / 1000, name: app.project.name, angle: arPlace === "floor" ? "flat" : "stand", spin: arSpin,
          onEnd: () => { arBusy = false; arBtn.disabled = false; paintArNote(); onResize(); } });
        arNote.textContent = "AR is on.";
      } catch (err) {
        console.error(err);
        arBusy = false;
        arNote.textContent = `AR didn't start (${err?.name || "error"}). Check the camera is allowed for this site and "Google Play Services for AR" is up to date, then tap "view in AR" again.`;
      }
      return;
    }
    arNote.textContent = "starting AR… allow the camera if asked, then move the phone slowly so it can find a surface.";
    try { await mv?.activateAR?.(); } catch (err) { console.error(err); arFailed(); }
    // iPhone's Quick Look opens outside the page, and a start that never happens
    // sends no status: don't leave the layout frozen
    // (a camera or ARCore prompt can take a while on Android, so wait long there)
    const quickLook = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && "ontouchend" in document;
    setTimeout(() => {
      const st = mv?.getAttribute("ar-status");
      if (arBusy && st !== "session-started" && st !== "object-placed") { arBusy = false; onResize(); }
    }, quickLook ? 1500 : 60000);
  };
  // after a failed start model-viewer won't try WebXR again until the page
  // reloads, so "try again" reloads straight back to this screen
  let arDead = false;
  const arFailed = () => {
    arBusy = false; arDead = true; arTriedOnce = true;
    arBtn.disabled = false;
    arBtn.textContent = "try AR again";
    arNote.textContent = "AR didn't start. Check the camera is allowed for this site, and that \"Google Play Services for AR\" " +
      "is installed and up to date in the Play Store, then tap \"try AR again\". Samsung Internet and Chrome both work on Android.";
  };
  const retryAR = async () => {
    await persistNow();
    try { sessionStorage.setItem("huelite.reopen", JSON.stringify({ id: app.project.id, stage: "size" })); } catch { /* private window */ }
    location.reload();
  };
  const arBtn = h("button", { class: "btn primary", type: "button", disabled: true,
    onpointerdown: () => { arBusy = true; }, onclick: () => (arDead ? retryAR() : startAR()) }, "view in AR");
  let mv = null, glbUrl = null, buildSeq = 0, arOffered = false, textures = null;
  let ownAR = false, arBytes = null;
  // (ownAR: our WebXR viewer on Android; arBytes: its model, standing, no anchor, no spin)
  import("./arview.js").then((m) => m.canWebXRAR()).then((ok) => { ownAR = ok; paintLift(); if (ok && arBytes) { arBtn.disabled = false; paintArNote(); } }).catch(() => {});
  disposers.push(() => { if (glbUrl) URL.revokeObjectURL(glbUrl); });
  const build = async () => {
    const seq = ++buildSeq;
    // the pictures once; a placement or spin change only rewrites the model
    textures ??= arAssets();
    const assets = await textures;
    if (seq !== buildSeq || !host.isConnected) return;
    const floating = arPlace === "float", spin = arSpin && arPlace !== "wall";
    const bytes = makeGlb({ ...assets.geo, upright: arPlace === "wall", liftM: floating ? arLift : 0, spinS: spin ? 14 : 0 });
    arBytes = makeGlb({ ...assets.geo, upright: true });
    if (ownAR) { arBtn.disabled = false; paintArNote(); }
    if (glbUrl) URL.revokeObjectURL(glbUrl);
    glbUrl = URL.createObjectURL(new Blob([bytes], { type: "model/gltf-binary" }));
    mv.setAttribute("ar-placement", arPlace === "wall" ? "wall" : "floor");
    // the 3D view: look at the print itself (when floating, not the empty air under it)
    const r = Math.max(mm, Hmm) / 1000;
    mv.setAttribute("camera-target", floating ? `0m ${(arLift + Hmm / 2000).toFixed(3)}m 0m` : "auto auto auto");
    mv.setAttribute("camera-orbit", arPlace === "wall" ? "0deg 80deg auto" : floating ? `0deg 82deg ${(r * 2.2).toFixed(3)}m` : "0deg 55deg auto");
    // the invisible floor anchor makes the model look a metre tall to the viewer: fix the lens
    // and let the camera come close, or the print is a speck
    if (floating) { mv.setAttribute("field-of-view", "30deg"); mv.setAttribute("min-camera-orbit", "auto auto 0.05m"); }
    else { mv.removeAttribute("field-of-view"); mv.removeAttribute("min-camera-orbit"); }
    mv.toggleAttribute("autoplay", spin);
    mv.src = glbUrl;
  };
  import("@google/model-viewer").then(() => {
    if (!host.isConnected) return;
    mv = document.createElement("model-viewer");
    for (const [k, v] of Object.entries({ ar: "", "ar-modes": "webxr quick-look", "ar-scale": "fixed", "camera-controls": "",
      "touch-action": "pan-y", "shadow-intensity": "1", exposure: "1.05", "interaction-prompt": "none",
      "camera-orbit": "0deg 55deg auto", alt: `${app.project.name}, ${Math.round(mm)} by ${Math.round(Hmm)} mm` })) mv.setAttribute(k, v);
    // our own AR button in the action row instead of model-viewer's
    mv.append(h("span", { slot: "ar-button", hidden: true }));
    mv.addEventListener("load", async () => {
      // once AR was offered, keep the button: a failed try can make model-viewer say no afterwards
      const can = arOffered = arOffered || !!mv.canActivateAR || ownAR;
      if (can && !arDead) {
        arBtn.disabled = false;
        paintArNote();
        return;
      }
      // model-viewer said no. Ask the browser ourselves: if it can do AR, it's
      // model-viewer's "failed once, never again until a reload" - so offer the reload
      const browser = /SamsungBrowser/i.test(navigator.userAgent) ? "Samsung Internet" : /CriOS|Chrome/i.test(navigator.userAgent) ? "Chrome"
        : /Safari/i.test(navigator.userAgent) && /iPhone|iPad/i.test(navigator.userAgent) ? "Safari" : "this browser";
      let xr = "no WebXR";
      try { xr = navigator.xr ? ((await navigator.xr.isSessionSupported("immersive-ar")) ? "AR yes" : "AR no") : "no WebXR"; } catch { xr = "AR check failed"; }
      if (!host.isConnected) return;
      if (xr === "AR yes" || arTriedOnce) {
        arDead = true;
        arBtn.disabled = false;
        arBtn.textContent = "try AR again";
        arNote.textContent = `${browser} can do AR, but it needs a fresh start after the last try: tap "try AR again" (it reloads back to this screen).`;
      } else {
        arBtn.disabled = true;
        arNote.textContent = `${browser} says AR isn't available here (${xr}). ` + (browser === "Chrome"
          ? "In Chrome: tap ⋮ → Settings → Site settings, and allow Camera and Augmented reality for this site (or tap the icon left of the address → Permissions → Reset), and update \"Google Play Services for AR\" in the Play Store. Samsung Internet also works on your phone."
          : browser === "Samsung Internet" ? "Check Samsung Internet's site permissions for camera, and that \"Google Play Services for AR\" is up to date."
          : "On Android use Samsung Internet or Chrome; on iPhone, Safari. The 3D view above still turns and zooms.");
      }
    });
    mv.addEventListener("error", () => { arNote.textContent = "couldn't load the 3D model."; });
    mv.addEventListener("ar-status", (e) => {
      const st = e.detail?.status;
      if (st === "session-started") arNote.textContent = "AR is on: point at " + (arPlace === "wall" ? "a wall" : "a table or the floor") + " and tap to place it.";
      else if (st === "failed") arFailed();
      else if (st === "not-presenting") { arBusy = false; arBtn.disabled = false; onResize(); }
    });
    host.replaceChildren(mv);
    build().catch((err) => { console.error(err); arNote.textContent = "couldn't build the 3D model."; });
  }).catch((err) => { console.error(err); host.replaceChildren(h("p", { class: "meta" }, "the 3D viewer couldn't load (offline?).")); });

  // where it goes in AR, how high it floats, and whether it turns
  const liftRow = h("div", { class: "chips ar-lift" });
  const spinChip = h("button", { type: "button", class: `chip${arSpin ? " on" : ""}`, onclick: () => {
    arSpin = !arSpin; spinChip.classList.toggle("on", arSpin); if (mv) build(); paintArNote();
  } }, "↻ spin");
  const paintLift = () => {
    liftRow.hidden = arPlace !== "float" || ownAR;     // our own AR floats it in front of you anyway
    spinChip.hidden = arPlace === "wall";
    liftRow.replaceChildren(h("span", { class: "meta" }, "height"), ...[[0.3, "30 cm"], [1, "1 m"], [1.5, "1.5 m"]].map(([v, label]) =>
      h("button", { type: "button", class: `chip${arLift === v ? " on" : ""}`, onclick: () => { arLift = v; paintLift(); if (mv) build(); } }, label)));
  };
  const placeChips = chipGroup([{ key: "floor", label: "on a table" }, { key: "float", label: "floating" }, { key: "wall", label: "on a wall" }], arPlace,
    (k) => { arPlace = k; paintLift(); paintArNote(); if (mv) build(); });
  paintLift();

  // ---- measurements
  const est = mesh.estimates({ heights, w, h: hh, mask, filaments: solve.bandsOf(s), layerH: lh, baseLayers, physicalW: mm,
    pricePerKg: app.project.export.price_per_kg ?? 25, bandMode: s.band_mode });
  const fmtLen = big ? feetInches : inches;
  const areaIn = (mm * Hmm) / (25.4 * 25.4);
  const measure = kv([
    ["size", `${fmtLen(mm)} × ${fmtLen(Hmm)}`],
    ["", `${(mm / 10).toFixed(1)} × ${(Hmm / 10).toFixed(1)} cm · ${mm.toFixed(0)} × ${Hmm.toFixed(0)} mm`],
    ["thick", `${inches(thick)} · ${thick.toFixed(1)} mm`],
    ["area", areaIn > 288 ? `${(areaIn / 144).toFixed(1)} sq ft` : `${areaIn.toFixed(0)} sq in`],
    ["weight", `about ${est.total_grams.toFixed(0)} g · ${(est.total_grams / 28.35).toFixed(1)} oz`],
  ]);

  // ---- compared with everyday things
  const frontUrl = (() => { const c = canvasOf(frontImg), k = Math.min(1, 600 / Math.max(c.width, c.height)), d = document.createElement("canvas");
    d.width = Math.round(c.width * k); d.height = Math.round(c.height * k); d.getContext("2d").drawImage(c, 0, 0, d.width, d.height); return d.toDataURL("image/png"); })();
  const pick = cmpPick || (big ? "door" : Math.max(mm, Hmm) > 180 ? "paper" : "phone");
  const cmpHost = h("div", { class: "cmp-host" });
  const showCmp = (k) => {
    const objs = k === "all" ? OBJECTS.filter((o) => (big ? o.w > 150 : o.key !== "door")) : OBJECTS.filter((o) => o.key === k);
    cmpHost.replaceChildren(comparisonSvg({ w: mm, h: Hmm }, objs, { image: frontUrl, round: app.project.prep.corner_radius_mm || 0 }),
      h("p", { class: "meta" }, objs.map((o) => o.note).join(" · ")));
  };
  const cmpChips = chipGroup([...OBJECTS.map((o) => ({ key: o.key, label: o.name })), { key: "all", label: "all" }], pick,
    (k) => { cmpPick = k; showCmp(k); });
  showCmp(pick);

  screen.append(
    pane("view", h("div", { class: "view-bar" }, placeChips), h("div", { class: "view-bar ar-opts" }, spinChip, liftRow), frame(null, host)),
    pane("ctrl",
      arNote,
      head("measurements"),
      measure,
      head("compared with"),
      h("div", { class: "cmp-chips" }, cmpChips),
      cmpHost,
      h("ul", { class: "tips" }, sizeFacts({ w: mm, h: Hmm }).map((t) => h("li", {}, t))),
      head("ar"),
      h("p", { class: "meta hint" }, "AR shows the print at its real size, with its real front and back, in your camera view. " +
        "Android: Samsung Internet or Chrome, with Google Play Services for AR. iPhone: Safari (Quick Look). The relief is drawn from a coarse grid, " +
        "so fine detail is simplified; the size is exact.")));
  action.append(
    h("button", { class: "btn ghost", onclick: () => go("export") }, "back to export"),
    arBtn);
}

// ---------------------------------------------------------------- back
// Line art for the plate side: a gallery of the single-ink designs (engine/lineart.js)
// plus the built-in topo lines, then seed, line weight, info block, colour
// and thickness. Export shows the result and builds it.
let backFaceTimer = 0;
let artFilter = "All";        // gallery tab on the Back stage
const seedHistory = [];       // "↶ previous" steps back through this visit's picks

function renderBackStage(screen, action) {
  if (!app.solved) {
    screen.append(h("div", { class: "todo" }, h("b", {}, "nothing solved"),
      "Go back to Solve and continue from there."));
    return;
  }
  const { s, lh } = solveSettings();
  const back = backSettings();
  seedHistory.length = 0;

  // a change here makes the last export out of date
  const touched = () => {
    if (app.project.status.export === COMPLETE) { app.project.status.export = PENDING; refreshStepper(); }
  };

  // ---- the back as it will print, turned over
  const canvas = h("canvas", { class: "preview-out" });
  const note = h("p", { class: "meta" });
  const lineCheck = h("p", { class: "line-check", hidden: true });
  let timer = 0, seq = 0;
  const redraw = (delay = 120) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const my = ++seq;
      const plan = backPlan(back);
      const art = await backart.renderBack(mesh.modelGrid(modelArgs()),
        { ...backArtOpts(back), maxPixels: 1_000_000, minPx: 0.12 });
      if (my !== seq || !canvas.isConnected) return;
      const shown = back.enabled && plan.usable ? art : { ...art, field: new Float32Array(art.field.length) };
      const img = backart.backPreview(shown, s.filaments[0].hex, plan.hex);
      canvas.width = img.width; canvas.height = img.height;
      canvas.getContext("2d").putImageData(img, 0, 0);
      // the shelf shows this back; saved a moment after the last change
      clearTimeout(backFaceTimer);
      const id = app.project.id, gridMask = app.prepped.mask && img.width === app.prepped.w ? app.prepped.mask : null;
      backFaceTimer = setTimeout(() => faceBlob(canvas, gridMask).then((b) => b && store.putFile(id, "backface", b)).catch(() => {}), 900);
      const lined = back.enabled && back.pattern !== "plain" && art.thinnest < Infinity;
      const v = lineart.thinnestVerdict(art.thinnest);
      lineCheck.hidden = !lined;
      lineCheck.className = `line-check ${v.level}`;
      lineCheck.textContent = lined ? `thinnest line ${art.thinnest.toFixed(2)} mm · ${v.text}` : "";
      note.textContent = backNotes(back, plan, art).join(" ");
    }, delay);
  };
  // ---- the front, when there is an art border: its band carries the same design
  const ab = artBorderSettings();
  const frontCanvas = h("canvas", { class: "preview-out", hidden: true });
  const frontNote = h("p", { class: "meta", hidden: true });
  let frontTimer = 0;
  const redrawFront = (delay = 120) => {
    clearTimeout(frontTimer);
    if (!ab.enabled) return;
    frontTimer = setTimeout(() => {
      if (!frontCanvas.isConnected) return;
      const img = frontPreview(back);
      frontCanvas.width = img.width; frontCanvas.height = img.height;
      frontCanvas.getContext("2d").putImageData(img, 0, 0);
      frontNote.textContent = artBorderNotes(back, artBorderPlan()).join(" ");
    }, delay);
  };
  const changed = (delay) => { touched(); redraw(delay); redrawFront(delay); };

  // ---- gallery: "border only", then every design (the generator's topo tile is the built-in topo lines)
  const tiles = [
    { key: "plain", name: "Border only", group: null, note: "No pattern: just the border and the info block." },
    ...lineart.DESIGNS.map((d) => d.id === "topo"
      ? { key: "topo", name: d.name, group: d.group, note: "The original look: contour lines that follow the print's outline and keep clear of the info block." }
      : { key: d.id, design: d.id, name: d.name, group: d.group, note: d.note }),
  ];
  const keyOf = () => (back.pattern === "design" ? back.design : back.pattern);
  const seedNow = () => (back.seed >>> 0) || backart.hashString(app.project.name || "print");
  const thumbPx = Math.round(120 * Math.min(2, window.devicePixelRatio || 1));
  const pickName = h("b", {});
  const pickGroup = h("span", { class: "art-group" });
  const pickNote = h("p", { class: "meta" });
  const paintPick = () => {
    const t = tiles.find((x) => x.key === keyOf()) || tiles[1];
    pickName.textContent = t.name;
    pickGroup.textContent = t.group ? `· ${t.group}` : "";
    pickNote.textContent = t.note;
    tileEls.forEach((el, i) => el.classList.toggle("on", tiles[i].key === t.key));
  };
  const tileEls = tiles.map((t) => {
    const cv = h("canvas", { width: thumbPx, height: thumbPx });
    return h("button", { class: "art-tile", type: "button", title: t.name, "aria-label": t.name, onclick: () => {
      if (t.key === "plain" || t.key === "topo") back.pattern = t.key;
      else { back.pattern = "design"; back.design = t.design; }
      paintPick(); paintSeed(); paintFrame(); changed(0);
    } }, cv, h("span", {}, t.name));
  });
  const showTab = () => tileEls.forEach((el, i) => {
    el.hidden = artFilter !== "All" && tiles[i].group !== artFilter;
  });
  // thumbnails: in the filament colours, a couple per tick so the page stays responsive
  let thumbGen = 0, thumbTimer = 0;
  const drawPlainThumb = (cv, ink, bg) => {
    const c = cv.getContext("2d"), u = cv.width / 200;
    c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = ink; c.lineWidth = 2.2 * u; c.strokeRect(12 * u, 12 * u, 176 * u, 176 * u);
    c.fillStyle = ink;
    c.fillRect(112 * u, 150 * u, 64 * u, 26 * u);
  };
  const drawThumbs = (delay = 0) => {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(() => {
      const gen = ++thumbGen;
      const ink = backPlan(back).hex, bg = s.filaments[0].hex, seed = seedNow(), weight = back.weight ?? 1;
      // the tab on show first, then the rest
      const order = tiles.map((_, i) => i).sort((a, b) => tileEls[a].hidden - tileEls[b].hidden);
      let k = 0;
      const step = () => {
        if (gen !== thumbGen || !canvas.isConnected) return;
        for (let n = 0; n < 2 && k < order.length; n++, k++) {
          const i = order[k], cv = tileEls[i].firstChild;
          if (tiles[i].key === "plain") drawPlainThumb(cv, ink, bg);
          else lineart.drawThumb(cv, tiles[i].design || "topo", { seed, weight, ink, bg });
        }
        if (k < order.length) setTimeout(step, 0);
      };
      step();
    }, delay);
  };
  const tabs = chipGroup([{ key: "All", label: `all ${lineart.DESIGNS.length}` },
    ...lineart.GROUPS.map((g) => ({ key: g, label: g.toLowerCase() }))], artFilter,
  (k) => { artFilter = k; showTab(); });
  tabs.classList.add("art-tabs");

  // ---- pattern number: from the name until "new pattern" picks a random one
  const seedInfo = h("span", { class: "meta" });
  const prevBtn = h("button", { class: "chip", type: "button", onclick: () => {
    if (!seedHistory.length) return;
    back.seed = seedHistory.pop(); paintSeed(); changed(0); drawThumbs(); } }, "↶ previous");
  const nameBtn = h("button", { class: "chip", type: "button", onclick: () => {
    if (!back.seed) return;
    seedHistory.push(back.seed); back.seed = 0; paintSeed(); changed(0); drawThumbs(); } }, "from name");
  const seedRow = h("div", { class: "pattern-row" },
    h("div", { class: "opt-grid", style: "--cols:3" },
      h("button", { class: "chip accent", type: "button", onclick: () => {
        seedHistory.push(back.seed); back.seed = backart.newBackSeed(); paintSeed(); changed(0); drawThumbs();
      } }, "↻ new pattern"), prevBtn, nameBtn),
    seedInfo);
  const paintSeed = () => {
    prevBtn.disabled = !seedHistory.length;
    nameBtn.disabled = !back.seed;
    seedInfo.textContent = back.pattern === "plain" ? "border only has no pattern to vary"
      : back.seed ? `pattern #${back.seed.toString(36).toUpperCase()}` : "from the print's name";
  };

  // ---- the rest of the settings
  const optGrid = (opts, current, onPick, cols) => {
    const g = chipGroup(opts, current, onPick);
    g.className = "opt-grid";
    g.style.setProperty("--cols", String(cols));
    return g;
  };
  const weight = rangeField("line weight", Math.round((back.weight ?? 1) * 100), {
    min: lineart.WEIGHT_MIN * 100, max: lineart.WEIGHT_MAX * 100, step: 5, fmt: (v) => `${(v / 100).toFixed(2)}×`,
    oninput: (v) => { back.weight = v / 100; changed(150); drawThumbs(300); } });
  // frame: zoom and shift the art on the plate (designs only; the topo lines are fitted to the outline)
  const frameBox = h("div", { class: "frame-ctrls" },
    rangeField("zoom", Math.round((back.zoom ?? 1) * 100), { min: lineart.ZOOM_MIN * 100, max: lineart.ZOOM_MAX * 100, step: 5,
      fmt: (v) => `${(v / 100).toFixed(2)}×`, oninput: (v) => { back.zoom = v / 100; changed(150); } }),
    rangeField("shift left / right", back.shift_x ?? 0, { min: -lineart.SHIFT_MAX, max: lineart.SHIFT_MAX, step: 5,
      fmt: (v) => `${v > 0 ? "+" : ""}${v} mm`, oninput: (v) => { back.shift_x = v; changed(150); } }),
    rangeField("shift up / down", back.shift_y ?? 0, { min: -lineart.SHIFT_MAX, max: lineart.SHIFT_MAX, step: 5,
      fmt: (v) => `${v > 0 ? "+" : ""}${v} mm`, oninput: (v) => { back.shift_y = v; changed(150); } }),
    h("button", { class: "chip", type: "button", onclick: () => {
      back.zoom = 1; back.shift_x = 0; back.shift_y = 0;
      frameBox.querySelectorAll("input[type=range]").forEach((el, i) => { el.value = i ? 0 : 100; el.dispatchEvent(new Event("input")); });
      changed(0); } }, "reset frame"),
    h("p", { class: "meta hint" }, "zoom in to thicken lines and crop in on a detail; zoom out to shrink the whole design. the thinnest-line check above follows the zoom."));
  const paintFrame = () => { frameBox.hidden = back.pattern !== "design"; };
  paintFrame();
  const textField = (label, key) => h("label", { class: "field stacked" }, label,
    h("input", { class: "val wide-val", value: backTexts()[key], oninput: (e) => {
      setPref(`back.${key}`, e.target.value);
      changed(300);
    } }));
  const fields = h("div", { class: "back-fields" }, textField("your name", "maker"), textField("email", "email"), textField("brand", "brand"));
  fields.hidden = back.info === false;
  const fil = s.filaments;
  const slotOpts = [{ key: 0, label: "auto" }, ...fil.slice(1).map((f) => ({ key: f.slot,
    label: h("span", { class: "chip-sw" }, spool(f.hex, { mini: true }), `slot ${f.slot}`) }))];
  // the design gallery stays live while the art border uses it, even with a plain back
  const setOff = () => screen.classList.toggle("art-off", !back.enabled && !ab.enabled);

  // ---- art border
  const VIEWS = ["back", "front"];
  let side = "back";
  const viewFrame = frame("back, turned over", canvas, frontCanvas);
  const caption = viewFrame.querySelector(".frame-caption");
  const viewChips = chipGroup([{ key: "back", label: "back" }, { key: "front", label: "front · art border" }], side,
    (k) => { side = k; showSide(); });
  viewChips.classList.add("side-chips");
  const showSide = () => {
    if (!ab.enabled) side = "back";
    viewChips.hidden = !ab.enabled;
    viewChips.querySelectorAll(".chip").forEach((c, i) => c.classList.toggle("on", VIEWS[i] === side));
    canvas.hidden = side !== "back"; note.hidden = side !== "back";
    frontCanvas.hidden = side !== "front"; frontNote.hidden = side !== "front";
    if (caption) caption.textContent = side === "front" ? "front, art border" : "back, turned over";
  };
  const rimMm = rimWidthMm();
  const widthMin = Math.max(1.5, Math.ceil(rimMm * 2) / 2);
  ab.width_mm = Math.max(widthMin, ab.width_mm);
  const abCtrls = h("div", { class: "ab-ctrls" },
    optGrid([{ key: "inlay", label: h("span", { class: "two-line" }, h("b", {}, "inlaid"), h("span", {}, "flush, two colours")) },
      { key: "raised", label: h("span", { class: "two-line" }, h("b", {}, "raised"), h("span", {}, "the lines stand up")) }],
    ab.style, (k) => { ab.style = k; changed(0); }, 2),
    rangeField("width", ab.width_mm, { min: widthMin, max: 12, step: 0.5, fmt: (v) => `${(+v).toFixed(1)} mm`,
      oninput: (v) => { ab.width_mm = v; changed(150); } }),
    rangeField("height", Math.round(ab.height * 100), { min: 20, max: 100, step: 5, fmt: (v) => `${v}% of the print`,
      oninput: (v) => { ab.height = v / 100; changed(150); } }),
    h("p", { class: "meta hint" }, rimMm
      ? `takes the place of the ${rimMm} mm rim, so it is at least that wide. the pattern is the design and colour picked above.`
      : "the pattern is the design and colour picked above."));
  abCtrls.hidden = !ab.enabled;
  const brandSet = app.project.export.brand = withDefaults(app.project.export.brand, { enabled: false, slot: 0 });
  const brandNote = h("p", { class: "meta" });
  const paintBrand = () => {
    const bp = brandPlan();
    brandNote.textContent = !bp ? "off" : bp.ok
      ? `"PRINT-BRICK" and the logo, raised ${BRAND_RELIEF_MM} mm on the bottom edge of the rim, in slot ${bp.slot} (${amsName(bp.slot)})${bp.auto ? ", the most contrasting" : ""}.`
      : `can't go on: ${bp.why}.`;
  };
  const brandCheck = h("label", { class: "check-row" },
    h("input", { type: "checkbox", checked: brandSet.enabled, onchange: (e) => {
      brandSet.enabled = e.target.checked; paintBrand(); touched();
    } }),
    h("span", {}, "Print-Brick name and logo on the front"));
  requestAnimationFrame(paintBrand);

  const abCheck = h("label", { class: "check-row" },
    h("input", { type: "checkbox", checked: ab.enabled, onchange: (e) => {
      ab.enabled = e.target.checked;
      abCtrls.hidden = !ab.enabled;
      paintBrand();
      side = ab.enabled ? "front" : "back";
      showSide(); setOff(); changed(0);
    } }),
    h("span", {}, "Include Art Border"));

  screen.append(
    pane("view", viewChips, viewFrame, h("div", { class: "below-view" }, lineCheck, note, frontNote)),
    pane("ctrl",
      head("art on the back"),
      optGrid([{ key: "on", label: "line art" }, { key: "off", label: "plain back" }], back.enabled ? "on" : "off",
        (k) => { back.enabled = k === "on"; setOff(); changed(0); }, 2),
      head("design"),
      tabs,
      h("div", { class: "art-grid" }, tileEls),
      h("div", { class: "art-pick" }, h("div", {}, pickName, " ", pickGroup), pickNote),
      head("pattern"),
      seedRow,
      weight,
      frameBox,
      h("p", { class: "meta hint" }, "line widths are real millimetres. a design keeps its size on prints up to 200 mm and grows to cover bigger ones."),
      head("info block"),
      optGrid([{ key: "on", label: "border + info block" }, { key: "off", label: "border only" }], back.info === false ? "off" : "on",
        (k) => { back.info = k === "on"; fields.hidden = !back.info; changed(0); }, 2),
      fields,
      head("colour"),
      optGrid(slotOpts, backPlan(back).auto ? 0 : backPlan(back).slot,
        (k) => { back.slot = k; changed(0); drawThumbs(); }, Math.min(4, slotOpts.length)),
      head("thickness"),
      optGrid([1, 2, 3].map((n) => ({ key: n, label: h("span", { class: "two-line" },
        h("b", {}, `${n} layer${n > 1 ? "s" : ""}`), h("span", {}, `${backart.backDepthMm(n, lh).toFixed(2)} mm`)) })),
      back.layers, (k) => { back.layers = k; changed(0); }, 3),
      head("front branding"),
      brandCheck,
      brandNote,
      head("art border"),
      abCheck,
      abCtrls),
  );
  abCheck.closest(".group")?.classList.add("keep");
  showSide();
  setOff();
  showTab();
  paintPick();
  paintSeed();

  action.append(
    h("button", { class: "btn ghost", onclick: () => go("solve") }, "back to solve"),
    h("button", { class: "btn primary", onclick: async () => {
      setStatus("back", COMPLETE);
      await persistNow();
      go("export");
    } }, "next: export  →"),
  );
  requestAnimationFrame(() => {
    redraw(0);
    redrawFront(0);
    drawThumbs(60);
    // bring the picked design into view in the gallery strip (sideways only; the page stays put)
    const on = root.querySelector(".art-tile.on:not([hidden])"), strip = on?.parentElement;
    if (on && strip) strip.scrollLeft = on.offsetLeft - strip.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
  });
}

// ---------------------------------------------------------------- export
function modelArgs() {
  const { s, lh, baseLayers, mm } = solveSettings();
  const { heights, w, h: hh } = app.solved;
  const ab = artBorderPlan();
  return { heights, w, h: hh, mask: app.prepped.mask, physicalW: mm, layerH: lh, baseLayers,
           // a drawn bookmark front exports every pixel, so the words keep their smooth edges (no 0.2 mm cells)
           filaments: solve.bandsOf(s), detail: bookmarkFront(app.project.prep) ? "fine" : exportOpts.detail, name: app.project.name,
           ring: ab ? { widthMm: ab.widthMm, layers: ab.bodyLayers } : null,
           // a bookmark with a drawn front: one flat top, the colours inlaid in its top layers
           flat: bookmarkFront(app.project.prep) && app.project.prep.bookmark.flat ? { inlayLayers: app.project.prep.bookmark.inlay } : null,
           // raised braille dots on the border (2026-12-28): a bookmark's in its text filament, a print's in the rim's
           braille: brailleOn(app.project.prep) ? { dots: braillePlan(app.project.prep, w, hh).dots,
             extruder: bookmarkFront(app.project.prep) ? app.project.prep.bookmark.text_slot : (s.border?.frame_slot ?? 1) } : null };
}

// ---- art border: a band round the print in place of the rim, about half its height, with the
// back's design on its top face: inlaid flush in the back-art filament, or standing up from it
const ART_RELIEF_MM = 0.4;      // how deep the inlay goes / how far raised lines stand up

/** The project's art border settings, with defaults filled in for older projects. */
function artBorderSettings() {
  const ex = app.project.export;
  ex.art_border = withDefaults(ex.art_border, { enabled: false, style: "inlay", width_mm: 4, height: 0.5 });
  return ex.art_border;
}

/** The rim the art border replaces: its width in mm (0 when there is none). */
const rimWidthMm = () => {
  const b = app.project.solve.border || {};
  return (b.mode || "raised") !== "none" ? (b.width_mm ?? 3) : 0;
};

const tallestCache = new WeakMap();
/** The tallest column of the solved print, in colour layers above the base. */
function tallestLayer() {
  const sv = app.solved;
  let t = tallestCache.get(sv);
  if (t === undefined) {
    t = 0;
    const { heights } = sv, mask = app.prepped?.mask;
    for (let i = 0; i < heights.length; i++) if ((!mask || mask[i]) && heights[i] > t) t = heights[i];
    tallestCache.set(sv, t);
  }
  return t;
}

/** How the art border is built, or null when it is off. Heights are in
 *  colour layers above the base, like the solved heights. */
function artBorderPlan() {
  const ab = artBorderSettings();
  if (!ab.enabled || !app.solved) return null;
  const { s, lh, baseLayers } = solveSettings();
  const back = backSettings(), bp = backPlan(back);
  const patterned = back.pattern !== "plain" && bp.usable;
  const inlay = ab.style !== "raised";
  const baseMm = mesh.snappedBaseMm(baseLayers, lh);
  const relief = Math.max(2, Math.round(ART_RELIEF_MM / lh));
  const tallest = tallestLayer();
  const printMm = baseMm + tallest * lh;
  // an inlay needs room for its depth above the base
  const minTop = inlay && patterned ? relief : 0;
  const want = Math.round((ab.height * printMm - baseMm) / lh);
  const top = Math.max(minTop, Math.min(want, Math.max(minTop, tallest)));
  const topMm = baseMm + top * lh, reliefMm = relief * lh;
  const bands = mesh.bandBounds(solve.bandsOf(s));
  const topBand = bands.find((b) => top > b.start_h && top <= b.end_h) || bands[0];
  return {
    inlay, patterned, top, topMm, printMm, relief, reliefMm,
    widthMm: Math.max(ab.width_mm, rimWidthMm()),
    // the columns stop under an inlay; the pattern and the rest of the top fill in above them
    bodyLayers: inlay && patterned ? top - relief : top,
    z0: inlay ? topMm - reliefMm : topMm, z1: inlay ? topMm : topMm + reliefMm,
    slot: patterned ? bp.slot : null, hex: bp.hex,
    restSlot: topBand?.slot ?? s.filaments[0].slot,
    low: want < minTop,
  };
}

const ringHeights = { src: null, key: "", heights: null };
/** The solved heights with the art border's band in place (for previews and
 *  estimates; the export builds the band on the mesh grid instead). */
function previewHeights() {
  const ab = artBorderPlan();
  const { heights, w, h: hh, lut } = app.solved;
  if (!ab) return heights;
  const mm = app.project.prep.physical_width_mm, mask = app.prepped.mask;
  const widthPx = Math.max(1, Math.round(ab.widthMm * w / mm));
  const key = `${widthPx}|${ab.top}`;
  if (ringHeights.src !== app.solved || ringHeights.key !== key) {
    const out = solve.applyBorder(heights, w, hh, { widthPx, mode: "raised", rimLayers: ab.top, maxLayers: lut.length - 1, mask });
    Object.assign(ringHeights, { src: app.solved, key, heights: solve.applyMask(out, mask) });
  }
  return ringHeights.heights;
}

/** The print from the front, flat colours, with the art border's pattern painted on its band. */
/** The colour at each height as the previews draw it: the planned blend of see-through layers
 *  (what the print should look like), or, for "Studio look", the plain colour of whichever
 *  filament owns that layer, which is all Bambu Studio's preview shows. */
function displayLut() {
  const { lut } = app.solved;
  if (!studioLook) return lut;
  const { s, lh, mode } = solveSettings();
  const { owner } = solve.buildLut(solve.bandsOf(s), lh, mode);
  const rgb = new Map(s.filaments.map((f) => [f.slot, hexToRgb(f.hex)]));
  return lut.map((c, k) => rgb.get(owner[k]) || c);
}

function frontPreview(back) {
  const { lh, baseLayers, mm } = solveSettings();
  const { w, h: hh } = app.solved, lut = displayLut();
  const mask = app.prepped.mask;
  const img = mesh.renderTop({ heights: previewHeights(), w, h: hh, lut, mask, layerH: lh,
    baseMm: baseLayers * lh, cellMm: mm / w, shaded: false });
  const ab = artBorderPlan();
  if (!ab?.patterned) return img;
  // the pattern at no more than about a megapixel, sampled back up
  const k = Math.max(1, Math.ceil(Math.sqrt(w * hh / 1e6))), px = mm / w;
  const cw = Math.ceil(w / k), ch = Math.ceil(hh / k);
  const { cov } = backart.patternCoverage(back.pattern, { w: cw, h: ch, px: px * k, widthMm: cw * k * px, heightMm: ch * k * px,
    design: back.design, seed: back.seed, weight: back.weight ?? 1, ...backFrame(back), title: app.project.name });
  const all = mask || new Uint8Array(w * hh).fill(1);
  const band = shape.rim(all, w, hh, Math.max(1, Math.round(ab.widthMm / px)));
  const ink = hexToRgb(ab.hex), d = img.data;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!band[i] || cov[Math.floor(y / k) * cw + Math.floor(x / k)] < 0.5) continue;
    d[i * 4] = ink[0]; d[i * 4 + 1] = ink[1]; d[i * 4 + 2] = ink[2];
  }
  return img;
}

/** What to tell the user about the art border (Back and Export share it). */
function artBorderNotes(back, ab) {
  if (!ab) return [];
  const notes = [`${ab.widthMm.toFixed(1)} mm wide, ${ab.topMm.toFixed(2)} mm tall (the print is ${ab.printMm.toFixed(2)} mm), in place of the rim.`];
  if (back.pattern === "plain") notes.push("\"Border only\" has no pattern, so the art border prints plain: pick a design for it.");
  else if (!ab.patterned) notes.push("the pattern needs a second filament: add one in Solve.");
  else notes.push(ab.inlay
    ? `pattern inlaid flush in slot ${ab.slot}, ${ab.reliefMm.toFixed(2)} mm deep.`
    : `pattern raised ${ab.reliefMm.toFixed(2)} mm in slot ${ab.slot}.`);
  if (ab.low) notes.push(`raised to ${ab.topMm.toFixed(2)} mm, the least that holds the inlay.`);
  return notes;
}

/** The maker's details on the back art; kept per phone, not per project. */
const backTexts = () => ({
  title: app.project.name,
  maker: pref("back.maker", backart.BACK_DEFAULTS.maker),
  email: pref("back.email", backart.BACK_DEFAULTS.email),
  brand: pref("back.brand", backart.BACK_DEFAULTS.brand),
});

/** Which filament the back art uses and how deep it goes. Slot 0 means
 *  "pick for me": the filament that stands out most against slot 1, which
 *  is what the rest of the plate side is. It never eats the whole base:
 *  at least one layer of the base stays above it. */
function backPlan(back) {
  const { s, lh, baseLayers } = solveSettings();
  const fil = s.filaments;
  const baseRgb = hexToRgb(fil[0].hex);
  const dist = (f) => { const c = hexToRgb(f.hex); return Math.hypot(...c.map((v, i) => (v - baseRgb[i]) * [0.3, 0.59, 0.11][i] * 3)); };
  let pickSlot = fil.slice(1).reduce((best, f) => (!best || dist(f) > dist(best) ? f : best), null)?.slot ?? fil[0].slot;
  const chosen = fil.find((f) => f.slot === back.slot);
  const slot = chosen ? chosen.slot : pickSlot;
  const baseMm = mesh.snappedBaseMm(baseLayers, lh);
  let layers = back.layers;
  while (layers > 1 && backart.backDepthMm(layers, lh) > baseMm - lh + 1e-6) layers--;
  const depthMm = backart.backDepthMm(layers, lh);
  return { slot, auto: !chosen, layers, depthMm, baseMm, reduced: layers < back.layers,
           hex: fil.find((f) => f.slot === slot).hex, usable: slot !== fil[0].slot,
           thin: depthMm > baseMm - lh + 1e-6 };
}

// ---- front branding: "PRINT-BRICK" and the logo standing up from the rim's bottom edge
const BRAND_RELIEF_MM = 0.4;

/** What the branding needs, or why it can't go on: { ok, why, z0, z1, slot, hex, rimMm }. */
function brandPlan() {
  const ex = app.project.export;
  const br = ex.brand = withDefaults(ex.brand, { enabled: false, slot: 0 });
  if (!br.enabled || !app.solved) return null;
  const { s, lh, baseLayers } = solveSettings();
  const b = s.border || {};
  if ((b.mode || "raised") !== "raised") return { ok: false, why: "needs a raised rim (Solve › border)" };
  if (artBorderPlan()) return { ok: false, why: "the art border takes the rim's top instead" };
  const rimMm = b.width_mm ?? 3;
  if (rimMm < 5) return { ok: false, why: "needs a rim at least 5 mm wide (7 mm is best)" };
  const top = Math.min(app.solved.lut.length - 1, rimLayers(app.solved.lut.length - 1));
  const z0 = mesh.snappedBaseMm(baseLayers, lh) + top * lh;
  const bands = mesh.bandBounds(solve.bandsOf(s));
  const under = bands.find((x) => top > x.start_h && top <= x.end_h) || bands[bands.length - 1];
  const fil = s.filaments, uRgb = hexToRgb(under?.hex || fil[0].hex);
  const dist = (f) => { const c = hexToRgb(f.hex); return Math.hypot(...c.map((v, i) => (v - uRgb[i]) * [0.3, 0.59, 0.11][i] * 3)); };
  const chosen = fil.find((f) => f.slot === br.slot);
  const slot = chosen ? chosen.slot : fil.reduce((best, f) => (dist(f) > dist(best) ? f : best), fil[0]).slot;
  return { ok: true, z0, z1: z0 + Math.max(2, Math.round(BRAND_RELIEF_MM / lh)) * lh, slot, auto: !chosen,
           hex: fil.find((f) => f.slot === slot).hex, rimMm };
}

/** obj (made if missing) with any absent keys taken from defaults, keeping its identity. */
function withDefaults(obj, defaults) {
  const o = obj && typeof obj === "object" ? obj : {};
  for (const [k, v] of Object.entries(defaults)) if (!(k in o)) o[k] = v;
  return o;
}

/** The project's back settings, with defaults filled in for older projects. */
function backSettings() {
  const ex = app.project.export;
  // filled in place: the stages hold on to this object and change it as you go
  ex.back = withDefaults(ex.back, { enabled: true, slot: 0, layers: 2, pattern: "topo", design: "", seed: 0, weight: 1, zoom: 1, shift_x: 0, shift_y: 0, info: true });
  if (ex.back.pattern === "design" && !lineart.designById(ex.back.design)) ex.back.pattern = "topo";
  return ex.back;
}

/** backart.renderBack options for these settings. */
const backArtOpts = (back) => ({ ...backTexts(), pattern: back.pattern, design: back.design, seed: back.seed,
                                 weight: back.weight ?? 1, ...backFrame(back), info: back.info !== false });

/** Zoom and shift of a design on the plate, as the generator's options. */
const backFrame = (back) => ({ zoom: back.zoom ?? 1, shiftX: back.shift_x ?? 0, shiftY: back.shift_y ?? 0 });

const backArtName = (back) => back.pattern === "design" ? (lineart.designById(back.design)?.name || "design")
  : back.pattern === "topo" ? "Topographic" : "border only";

/** What to tell the user about a rendered back (Back and Export share it). */
function backNotes(back, plan, art) {
  const notes = [];
  if (isTiled()) notes.push("big print: for now each piece gets its name (A1, B3…) on its back instead of this art, so you know where it goes.");
  if (!back.enabled) notes.push("back art is off: the plate side prints plain.");
  else if (!plan.usable) notes.push("needs a second filament: add one in Solve.");
  else {
    notes.push(`slot ${plan.slot} · ${plan.layers} layer${plan.layers > 1 ? "s" : ""} (${plan.depthMm.toFixed(2)} mm) · mirrored to read when turned over.`);
    if (plan.reduced) notes.push(`the base is only ${plan.baseMm.toFixed(2)} mm, so the art is ${plan.layers} layer${plan.layers > 1 ? "s" : ""} deep; raise base layers in Solve for more.`);
    if (plan.thin) notes.push("the base is so thin the art may show through the front: raise base layers in Solve.");
    if (art.cramped) notes.push("the print is small for the info block: it is set at its smallest and may be cropped.");
    else if (art.small) notes.push("the info block's text is shrunk to fit this print and may print rough; a shorter name or email helps.");
  }
  return notes;
}

function renderExport(screen, action) {
  if (!app.solved) {
    screen.append(h("div", { class: "todo" }, h("b", {}, "nothing solved"),
      "Go back to Solve and continue from there."));
    return;
  }
  const { s, lh, baseLayers, mm } = solveSettings();
  const { w, h: hh, lut } = app.solved;
  const tiled = isTiled();
  const heights = previewHeights();      // with the art border's band, when there is one
  const mask = app.prepped.mask;
  const ex = app.project.export;
  const back = backSettings();

  // flat colours: a top-down view should show exactly what each tone is (and the art border's pattern)
  let topImg = frontPreview(back);
  const top = canvasOf(topImg);
  top.className = "preview-out";
  let oblique;
  const gl3 = createView3D({ fullscreen: true });   // full screen only here, at the end
  // a big print: its pieces (the grid as set in the pieces panel), and split apart if asked
  let tileCache = null;
  const tileInfo = () => {
    const t = withDefaults(ex.tiles, { rows: 0, cols: 0 });
    const g = tiles.planGrid(mm, hh * mm / w, { rows: t.rows, cols: t.cols });
    const key = `${g.rows}x${g.cols}`;
    if (tileCache?.key !== key || tileCache.heights !== heights) {
      const { own } = tiles.ownerMap(w, hh, mm / w, g);
      const gap = tiles.splitGap(w, hh, g);
      tileCache = { key, heights, g, own, gap, split: tiles.explodeGrid({ own, w, h: hh, rows: g.rows, cols: g.cols, heights, mask, gap }) };
    }
    return tileCache;
  };
  const isSplit = () => tiled && splitPieces;
  const set3D = () => {
    if (!gl3) return;
    if (isSplit()) {
      const { split } = tileInfo();
      gl3.set({ heights: split.heights, w: split.w, h: split.h, mask: split.mask, lut: displayLut(), layerH: lh, baseMm: baseLayers * lh,
                physicalW: mm * split.w / w, maxCols: 900 });
    } else gl3.set({ heights, w, h: hh, mask, lut: displayLut(), layerH: lh, baseMm: baseLayers * lh, physicalW: mm, maxCols: 800 });
  };
  const paintTop = () => {
    let img = topImg;
    if (isSplit()) { const { own, g, gap } = tileInfo(); img = tiles.explodeImage(topImg, { own, w, h: hh, rows: g.rows, cols: g.cols, gap }); }
    top.width = img.width; top.height = img.height;
    top.getContext("2d").putImageData(img, 0, 0);
  };
  const splitBtn = tiled ? h("button", { type: "button", class: `chip split-chip${splitPieces ? " on" : ""}`, onclick: () => {
    splitPieces = !splitPieces; refreshSplit();
  } }, "◫ split pieces") : null;
  // flat colours like Studio, or the planned see-through blend
  const lookBtn = h("button", { type: "button", class: `chip look-chip${studioLook ? " on" : ""}`,
    title: "flat filament colours, the way Bambu Studio's preview draws them", onclick: () => {
      studioLook = !studioLook;
      lookBtn.classList.toggle("on", studioLook);
      topImg = frontPreview(back);
      paintTop(); set3D();
      toast(studioLook ? "Studio look: flat filament colours, like Bambu Studio's preview" : "printed look: the planned blend of see-through layers", 2600);
    } }, "◐ Studio look");
  const refreshSplit = () => {
    splitBtn?.classList.toggle("on", splitPieces);
    set3D(); paintTop(); redrawBack(0);
  };
  if (tiled) paintTop();
  if (gl3) {
    disposers.push(() => gl3.destroy());
    set3D();
    oblique = gl3.el;
  } else {
    oblique = mesh.renderOblique({ heights, w, h: hh, lut, mask, baseHex: s.filaments[0].hex,
      layerH: lh, baseMm: baseLayers * lh, physicalW: mm, targetWidth: 640 });
    oblique.className = "preview-out";
  }

  const stats = h("p", { class: "meta" }, "…");
  const warn = h("div", { class: "warn-box", hidden: true });

  // problems that ruin a print or a phone: shown big, under the preview
  const restat = () => {
    if (tiled) { warn.hidden = true; return; }    // a big print is checked piece by piece when it exports
    const model = mesh.buildModel(modelArgs());
    const { widthMm, heightMm } = mesh.modelGrid(modelArgs());
    const warns = [];
    if (Math.max(widthMm, heightMm) > PRINT_MAX_MM + 0.5) {
      warns.push(`${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm won't fit the A1 plate with its brim. Go back to Prep and make it ${PRINT_MAX_MM} mm or less.`);
    } else if (model.parts.length > 1 && !bambu3mf.placement(model).towerFits) {
      warns.push("No room on the plate for the prime tower: Studio will put it on top of the print. Make it a little smaller in Prep, or drag the tower to a free spot in Studio before printing.");
    }
    const stlMb = (model.stats.triangles * 50) / 1e6;
    if (exportOpts.formats.stl && stlMb > 60) {
      warns.push(`The STL will be about ${stlMb.toFixed(0)} MB, enough to crash a phone. Pick standard or draft detail, or export the 3MF only.`);
    }
    warn.replaceChildren(...warns.map((t) => h("p", {}, `⚠ ${t}`)));
    warn.hidden = !warns.length;
  };

  // the back, as seen after turning the print over (a quick, coarse render)
  const backCanvas = h("canvas", { class: "preview-out" });
  const backNote = h("p", { class: "meta" });
  let backTimer = 0, backSeq = 0;
  const redrawBack = (delay = 150) => {
    clearTimeout(backTimer);
    backTimer = setTimeout(async () => {
      const seq = ++backSeq;
      const plan = backPlan(back);
      if (tiled) {
        // a big print's back is its pieces: the seams, and each one's name where the export prints it
        const { own, g, split } = tileInfo();
        const base = s.filaments[0].hex;
        const lum = [1, 3, 5].reduce((a, i, k) => a + parseInt(base.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) / 255;
        const src = isSplit() ? { own: split.own, w: split.w, h: split.h, mask: split.mask } : { own, w, h: hh, mask };
        const img = tiles.piecesBack({ ...src, rows: g.rows, cols: g.cols, baseHex: base, lineHex: lum > 0.5 ? "#2a2a28" : "#a8a8a0",
          labelHex: plan.usable ? plan.hex : null, scale: Math.max(1, Math.min(3, Math.round(900 / Math.max(src.w, src.h)))) });
        if (seq !== backSeq || !backCanvas.isConnected) return;
        backCanvas.width = img.width; backCanvas.height = img.height;
        const bctx = backCanvas.getContext("2d");
        bctx.fillStyle = "#111110"; bctx.fillRect(0, 0, img.width, img.height);
        const tmp = canvasOf(img); bctx.drawImage(tmp, 0, 0);
        gl3?.setBack({ image: img, widthMm: src.w * mm / w, heightMm: src.h * mm / w });
        backNote.textContent = `${g.rows * g.cols} pieces, as they come off the plate (turned over)` +
          (plan.usable ? `: each one's name is printed on its back in slot ${plan.slot}, with an arrow to its top edge.` : ". turn on back art to print each piece's name on its back.");
        return;
      }
      const grid = mesh.modelGrid(modelArgs());
      // fine enough to read the email when you zoom in (about 0.12 mm a pixel), still well under 0.1 s
      const art = await backart.renderBack(grid, { ...backArtOpts(back), maxPixels: 1_000_000, minPx: 0.12 });
      if (seq !== backSeq || !backCanvas.isConnected) return;
      const shown = back.enabled && plan.usable ? art : { ...art, field: new Float32Array(art.field.length) };
      const img = backart.backPreview(shown, s.filaments[0].hex, plan.hex);
      backCanvas.width = img.width; backCanvas.height = img.height;
      backCanvas.getContext("2d").putImageData(img, 0, 0);
      // the 3D view's underside: tap "⇅ back" there to turn the print over
      gl3?.setBack({ image: backart.backPreview(shown, s.filaments[0].hex, plan.hex, null),
                     widthMm: art.widthMm, heightMm: art.heightMm });
      const notes = backNotes(back, plan, art);
      backNote.textContent = notes.join(" ");
    }, delay);
  };

  const info = h("div");
  const reinfo = () => {
    const plan = backPlan(back);
    const ab = artBorderPlan();
    const est = mesh.estimates({ heights, w, h: hh, mask, filaments: solve.bandsOf(s), layerH: lh,
      baseLayers, physicalW: mm, pricePerKg: ex.price_per_kg ?? 25, bandMode: s.band_mode,
      back: back.enabled && plan.usable ? { slot: plan.slot, layers: plan.layers } : null,
      // the art border's pattern: its own layers swap to the art filament and back
      extraSwitches: ab?.patterned ? ab.relief + 1 : 0 });
    const [fw, fd] = est.footprint_mm;
    stats.textContent = `${fw.toFixed(0)} × ${fd.toFixed(0)} mm · ${est.max_height_mm.toFixed(1)} mm tall · ` +
      `${est.total_grams.toFixed(0)} g · $${est.total_cost.toFixed(2)}`;
    const tips = [];
    if (est.max_height_mm / Math.max(fw, fd) > 0.35) tips.push("tall for its footprint: add a brim in Studio");
    if (s.colours_auto) tips.push("these slot colours were fitted to the photo, not taken from your spools. The layers are planned for these exact colours: load spools close to them, or set each slot to your real spool's colour in Solve (that stops the fitting). Studio's \"Sync info\" swaps in your AMS colours without re-planning.");
    if (est.switches >= 6) tips.push(`${est.switches} colour changes is a lot of AMS time; keep spools dry`);
    tips.push(`slot 1 (${est.base_hex}) touches the plate: set bed temp and adhesion for that filament`);
    tips.push("wipe the plate with IPA before printing");
    info.replaceChildren(
      kv([
        ["cost", `$${est.total_cost.toFixed(2)} · ${est.total_grams.toFixed(1)} g`],
        ["purge", `${est.purge_g.toFixed(1)} g · ${est.switches} colour switch${est.switches === 1 ? "" : "es"}`],
        ["size", `${fw.toFixed(0)} × ${fd.toFixed(0)} mm · ${est.max_height_mm.toFixed(2)} mm tall`],
      ]),
      h("ul", { class: "tips" }, tips.map((t) => h("li", {}, t))));
  };

  const filesBox = h("div");
  const showFiles = () => {
    filesBox.replaceChildren(...(lastFiles.length ? [head("files"),
      h("div", { class: "files" }, lastFiles.map((f) =>
        h("a", { class: "btn wide", href: f.url, download: f.name }, `⬇  ${f.name}`))),
      h("p", { class: "meta" }, "tap to save again. open the .3mf in Bambu Studio.")] : []));
  };

  const name = h("input", { class: "val wide-val", value: app.project.name, onchange: (e) => {
    const v = e.target.value.trim();
    if (v) app.project.name = v;
    redrawBack();
  }, oninput: (e) => {
    const v = e.target.value.trim();
    if (v) { app.project.name = v; redrawBack(300); }
  } });

  // the back art is set on the Back stage; here it is a summary and a way back
  const plan0 = backPlan(back);
  const ab0 = artBorderPlan();
  const backCard = h("div", { class: `back-card${back.enabled ? "" : " off"}` },
    h("p", { class: "back-sum" }, back.enabled
      ? [backArtName(back), back.pattern !== "plain" && `${(back.weight ?? 1).toFixed(2)}× lines`,
         back.info !== false ? "info block" : "no info block", `slot ${plan0.slot}`,
         `${plan0.layers} layer${plan0.layers > 1 ? "s" : ""}`].filter(Boolean).join(" · ")
      : "plain: no art on the plate side"),
    backNote,
    ab0 && h("p", { class: "back-sum" }, `art border · ${ab0.inlay ? "inlaid" : "raised"} · ${ab0.widthMm.toFixed(1)} mm wide · ` +
      `${ab0.topMm.toFixed(2)} mm tall${ab0.patterned ? ` · slot ${ab0.slot}` : " · plain"}`),
    h("button", { class: "btn wide gap-top", type: "button", onclick: () => go("back") }, "‹ change the back art"));

  // both previews when there is height for them, otherwise one at a time
  const showExport = () => {
    top.hidden = !layout.tall && exportView !== "top";
    oblique.hidden = !layout.tall && exportView !== "angle";
    backCanvas.hidden = !layout.tall && exportView !== "back";
  };
  const viewEls = { top, angle: oblique, back: backCanvas };
  const exportChips = chipGroup([{ key: "top", label: "top down" }, { key: "angle", label: "angle" }, { key: "back", label: "back" }],
    exportView, (k) => { exportView = k; showExport(); pulse(viewEls[k]); });
  showExport();
  screen.append(
    layout.tall
      ? pane("view", frame("top down", top), frame("~30° from the plate", oblique),
          frame("back, turned over", backCanvas), h("div", { class: "below-view" }, h("div", { class: "look-row" }, lookBtn, splitBtn), stats, warn))
      : pane("view", h("div", { class: "view-bar" }, exportChips, bigButton()),
          frame(null, top, oblique, backCanvas), h("div", { class: "below-view" }, h("div", { class: "look-row" }, lookBtn, splitBtn), stats, warn)),
    // the things to set first; the read-outs (slots, cost, size) at the bottom
    pane("ctrl",
      head("name"),
      name,
      h("button", { class: "btn wide size-go", type: "button", onclick: () => go("size") }, "see it at real size, in AR  ›"),
      head("back of the print"),
      backCard,
      tiled ? [head("pieces"), piecesPanel()] : null,
      head("mesh detail"),
      chipGroup([{ key: "draft", label: "draft" }, { key: "standard", label: "standard" }, { key: "fine", label: "fine" }],
        exportOpts.detail, (k) => { exportOpts.detail = k; restat(); }),
      head("formats"),
      h("div", { class: "chips" }, [["3mf", "3MF (Bambu)"], ["stl", "STL"]].map(([k, label]) =>
        h("button", { class: `chip${exportOpts.formats[k] ? " on" : ""}`, onclick: (e) => {
          exportOpts.formats[k] = !exportOpts.formats[k];
          e.currentTarget.classList.toggle("on", exportOpts.formats[k]);
          restat();
        } }, label))),
      filesBox,
      head("filament slots"),
      h("div", { class: "slots" }, s.filaments.map((f, i) =>
        h("div", { class: "slot" }, spool(f.hex, { mini: true }),
          `slot ${f.slot} (${amsName(f.slot)})  ${f.hex}${i === 0 ? " · lowest" : i === s.filaments.length - 1 ? " · top" : ""}`))),
      head("filament & print info"),
      info,
      numField("price ($ / kg)", ex.price_per_kg ?? 25, { step: "1", min: 0, max: 500, fmt: (v) => v.toFixed(2),
        onchange: (v) => { ex.price_per_kg = v; reinfo(); } }),
      head("project"),
      h("button", { class: "btn wide", onclick: () => exportProjectZip(app.project.id) },
        "save whole project (.zip) for the Mac")),
  );

  // everything already saves as you go; this says so, and "save now" is there for peace of mind
  const saveText = h("span", {});
  const paintSaved = () => {
    const t = lastSaved?.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
    saveText.textContent = !lastSaved ? "✓ saved on this phone as you go"
      : lastSaved.ok ? `✓ saved on this phone as you go · last ${t}` : `✕ last save failed (${t}) - is storage full?`;
    saveLine.classList.toggle("bad", !!lastSaved && !lastSaved.ok);
  };
  const saveLine = h("div", { class: "save-line" }, saveText,
    h("button", { class: "link save-now", type: "button", onclick: async () => {
      if (await persistNow()) toast("saved");
    } }, "save now"));
  saveWatchers.add(paintSaved);
  disposers.push(() => saveWatchers.delete(paintSaved));
  paintSaved();
  action.append(
    saveLine,
    h("button", { class: "btn ghost", onclick: () => go("back") }, "back to back art"),
    h("button", { class: "btn primary", onclick: () => commitExport() }, "export  ⬇"),
  );
  requestAnimationFrame(() => { restat(); reinfo(); showFiles(); redrawBack(0); });

  /** A big print's layout: the grid (auto or rows x columns), a map, sizes. */
  function piecesPanel() {
    const t = ex.tiles = withDefaults(ex.tiles, { rows: 0, cols: 0 });
    const box = h("div", { class: "pieces" });
    const paint = () => {
      const cell = mm / w, Hmm = hh * cell;
      const g = tiles.planGrid(mm, Hmm, { rows: t.rows, cols: t.cols });
      const pc = tiles.pieceMm(mm, Hmm, g);
      const map = tiles.layoutCanvas({ ...tiles.ownerMap(w, hh, cell, g), w, h: hh, rows: g.rows, cols: g.cols, mask });
      map.className = "pieces-map";
      const tooBig = pc.w > tiles.PIECE_MAX.w + 0.5 || pc.h > tiles.PIECE_MAX.h + 0.5;
      box.replaceChildren(
        map,
        kv([["pieces", `${g.cols} across × ${g.rows} down = ${g.cols * g.rows}`],
            ["each", `up to ${pc.w.toFixed(0)} × ${pc.h.toFixed(0)} mm with its tabs`],
            ["joins", "jigsaw tabs, 0.2 mm fit gap (set in the 3MF)"]]),
        tooBig ? h("div", { class: "warn-box" }, h("p", {}, `⚠ pieces this size won't fit the plate with its prime tower: use more ${pc.w > tiles.PIECE_MAX.w ? "columns" : "rows"}.`)) : "");
    };
    const field = (label, key) => numField(label, t[key] || 0, { step: "1", min: 0, max: 20,
      onchange: (v) => { t[key] = Math.round(v); paint(); if (tiled) refreshSplit(); } });
    paint();
    return [box,
      h("div", { class: "row gap-top" }, field("columns (0 = auto)", "cols"), field("rows (0 = auto)", "rows")),
      h("p", { class: "meta hint" }, "exports one .zip: a ready-to-print 3MF per piece, named by row and column (A1 is top left), " +
        "plus a layout map. each piece's name is printed on its back.")];
  }

  /** A big print: every piece its own 3MF, in one zip with the layout map. */
  async function exportPieces() {
    const stem = (app.project.name || "huelite").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "huelite";
    const t = ex.tiles = withDefaults(ex.tiles, { rows: 0, cols: 0 });
    const { heights: hts } = app.solved;
    const cell = mm / w;
    const g = tiles.planGrid(mm, hh * cell, { rows: t.rows, cols: t.cols });
    const plan = backPlan(back);
    const labels = plan.usable;
    const brand = brandPlan();
    const colours = s.filaments.map((f) => f.hex);
    const file = await busy(`building ${g.rows * g.cols} pieces…`, async () => {
      const { own } = tiles.ownerMap(w, hh, cell, g);
      const entries = [], leaks = [];
      for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
        const nm = tiles.pieceName(r, c);
        const label = document.querySelector(".veil .loader-label");
        if (label) label.firstChild.textContent = `building piece ${nm} (${r * g.cols + c + 1} of ${g.rows * g.cols})`;
        await nextFrame();
        const pc = tiles.cutPiece(r * g.cols + c, { own, w, h: hh, heights: hts, mask });
        if (!pc) continue;
        const args = { heights: pc.heights, w: pc.w, h: pc.h, mask: pc.mask, physicalW: pc.w * cell, detail: exportOpts.detail };
        const model = mesh.buildModel({ ...args, layerH: lh, baseLayers, filaments: solve.bandsOf(s),
          name: `${app.project.name} ${nm}`, bottomMm: labels ? plan.depthMm : 0 });
        if (!model.parts.length) continue;
        const grid = mesh.modelGrid(args);
        if (labels) {
          const art = await backart.renderLabel(grid, nm, { capMm: 14, sub: "↑ top" });
          for (const part of backart.backParts(art, { depthMm: plan.depthMm, slot: plan.slot, baseSlot: s.filaments[0].slot })) {
            mesh.addMeshPart(model, part);
          }
        }
        if (brand?.ok && r === g.rows - 1 && c === Math.floor((g.cols - 1) / 2)) {
          const art = await backart.renderBrandTop(grid, { rimMm: brand.rimMm });
          if (art.fits) for (const part of backart.ringParts(art, { z0: brand.z0, z1: brand.z1, slot: brand.slot })) {
            part.name = "Front branding"; mesh.addMeshPart(model, part);
          }
        }
        for (const p of model.parts) if (p.mesh) { const k = mesh.openEdges(p.mesh); if (k) leaks.push(`${nm} ${p.name}: ${k}`); }
        if (!bambu3mf.placement(model).towerFits) leaks.push(`${nm}: no room for the prime tower`);
        const blob = await bambu3mf.make3mf(model, { colours, layerHeight: lh, pieceGap: 0.2 });
        entries.push({ name: `${stem}-${nm}.3mf`, chunks: [new Uint8Array(await blob.arrayBuffer())] });
      }
      const map = tiles.layoutCanvas({ own, w, h: hh, rows: g.rows, cols: g.cols, mask, maxPx: 1200 });
      const png = await new Promise((res) => map.toBlob(res, "image/png"));
      entries.push({ name: `${stem}-layout.png`, chunks: [new Uint8Array(await png.arrayBuffer())] });
      entries.push({ name: `${stem}-README.txt`, chunks: [[
        `${app.project.name}: ${mm.toFixed(0)} × ${(hh * cell).toFixed(0)} mm in ${g.cols} × ${g.rows} = ${g.rows * g.cols} pieces.`,
        "",
        "Each .3mf is one piece, ready for the A1. Rows are letters from the top (A, B, ...),",
        "columns numbers from the left (1, 2, ...): A1 is the top-left piece. layout.png shows them all.",
        labels ? `Each piece's name is printed on its back (slot ${plan.slot}), with an arrow to the top edge.` : "",
        "",
        "The pieces join with jigsaw tabs. Each 3MF shrinks the outlines by 0.1 mm (X-Y contour",
        "compensation), for a 0.2 mm fit gap. If they are tight, raise it in Studio; loose, lower it.",
        "Print the same filaments in the same slots for every piece so the colours match.",
        "",
        "Slots:",
        ...s.filaments.map((f) => `  slot ${f.slot} (${amsName(f.slot)})  ${f.hex}`),
      ].join("\n")] });
      if (leaks.length) console.warn("open edges", leaks);
      return new File([await makeZip(entries)], `${stem}-pieces.zip`, { type: "application/zip" });
    }, { quiet: true }).catch((err) => { toast(`Export failed: ${err.message}`, 3000); return null; });
    if (!file) return;
    lastFiles.forEach((f) => URL.revokeObjectURL(f.url));
    lastFiles = [{ name: file.name, url: URL.createObjectURL(file) }];
    ex.last_export = { time: new Date().toISOString().slice(0, 19), detail: exportOpts.detail, plate: "A1",
                       name: app.project.name, files: [file.name], pieces: { rows: g.rows, cols: g.cols } };
    setStatus("export", COMPLETE);
    await persistNow();
    refreshStepper();
    showFiles();
    sfx.play("success");
    await deliver([file]);
  }

  async function commitExport() {
    if (tiled) return exportPieces();
    const formats = Object.keys(exportOpts.formats).filter((k) => exportOpts.formats[k]);
    if (!formats.length) return toast("Choose 3MF, STL, or both");
    const stem = (app.project.name || "huelite").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "huelite";
    const plan = backPlan(back);
    const withBack = back.enabled && plan.usable;
    const ring = artBorderPlan();
    const files = await busy("building files…", async () => {
      // with back art the columns start above it, and two parts fill the first layers:
      // the base with the art cut out, and the art (the same parts go in the 3MF and the STL)
      const model = mesh.buildModel({ ...modelArgs(), bottomMm: withBack ? plan.depthMm : 0 });
      if (!model.parts.length) throw new Error("every filament band came out empty");
      if (withBack) {
        const art = await backart.renderBack(mesh.modelGrid(modelArgs()), backArtOpts(back));
        for (const part of backart.backParts(art, { depthMm: plan.depthMm, slot: plan.slot, baseSlot: s.filaments[0].slot })) {
          mesh.addMeshPart(model, part);
        }
      }
      if (ring?.patterned) {
        // the pattern on the band's top face, over the columns modelArgs() stopped short (inlay) or under it (raised)
        const art = backart.renderRingTop(mesh.modelGrid(modelArgs()), { pattern: back.pattern, design: back.design,
          seed: back.seed, weight: back.weight ?? 1, ...backFrame(back), title: app.project.name });
        for (const part of backart.ringParts(art, { z0: ring.z0, z1: ring.z1, slot: ring.slot,
          restSlot: ring.inlay ? ring.restSlot : null })) mesh.addMeshPart(model, part);
      }
      const brand = brandPlan();
      if (brand?.ok) {
        const art = await backart.renderBrandTop(mesh.modelGrid(modelArgs()), { rimMm: brand.rimMm });
        if (art.fits) {
          for (const part of backart.ringParts(art, { z0: brand.z0, z1: brand.z1, slot: brand.slot })) {
            part.name = "Front branding";
            mesh.addMeshPart(model, part);
          }
        }
      }
      // the boxes are always sealed; check the traced parts (back art, borders, branding)
      const leaky = model.parts.filter((p) => p.mesh).map((p) => [p.name, mesh.openEdges(p.mesh)]).filter(([, k]) => k);
      if (leaky.length) {
        console.warn("open edges", leaky);
        setTimeout(() => toast(`mesh check: ${leaky.map(([nm, k]) => `${k} open edges in "${nm}"`).join(", ")}. Studio can usually still print it.`, 4200), 600);
      }
      const out = [];
      if (formats.includes("3mf")) {
        out.push(new File([await bambu3mf.make3mf(model,
          { colours: s.filaments.map((f) => f.hex), layerHeight: lh })], `${stem}.3mf`, { type: "model/3mf" }));
      }
      if (formats.includes("stl")) out.push(new File([bambu3mf.makeStl(model)], `${stem}.stl`, { type: "model/stl" }));
      out.push(new File([bambu3mf.slotNote(s.filaments, { layerHeight: lh, back: withBack ? plan : null, ring })],
        `${stem}-filament-slots.txt`, { type: "text/plain" }));
      return out;
    }, { quiet: true }).catch((err) => { toast(`Export failed: ${err.message}`, 3000); return null; });
    if (!files) return;

    lastFiles.forEach((f) => URL.revokeObjectURL(f.url));
    lastFiles = files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
    ex.formats = formats;
    ex.last_export = { time: new Date().toISOString().slice(0, 19), detail: exportOpts.detail,
                       plate: "A1", name: app.project.name, files: files.map((f) => f.name),
                       back: withBack ? { slot: plan.slot, layers: plan.layers } : null,
                       art_border: ring ? { style: ring.inlay ? "inlay" : "raised", width_mm: ring.widthMm, top_mm: ring.topMm } : null };
    setStatus("export", COMPLETE);
    await persistNow();               // the click's own save ran before the export finished
    refreshStepper();
    showFiles();
    sfx.play("success");
    await deliver(files);
  }
}

/** Share sheet when the browser can share files (https), otherwise a
 *  plain download of the main file; the list below the rail has the rest. */
async function deliver(files) {
  const main = files[0];
  try {
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title: main.name });
      return toast("shared");
    }
    if (navigator.canShare?.({ files: [main] })) {
      await navigator.share({ files: [main], title: main.name });
      return toast("shared");
    }
  } catch (err) {
    if (err?.name === "AbortError") return;
  }
  const a = h("a", { href: lastFiles[0].url, download: main.name });
  document.body.append(a);
  a.click();
  a.remove();
  toast(`saved ${main.name} to downloads`, 2600);
}

// ---------------------------------------------------------------- sound
/** Speaker button in the header: tap to mute / unmute. */
function soundButton() {
  const label = () => (sfx.isEnabled() ? "♪" : "♪ ✕");
  const b = h("button", { class: "brand link snd-btn", type: "button", "aria-label": "sound on or off",
    onclick: () => { sfx.toggle(); b.textContent = label(); b.classList.toggle("off", !sfx.isEnabled()); } }, label());
  b.classList.toggle("off", !sfx.isEnabled());
  return b;
}

/** What a press on this element should sound like, or null where something
 *  else already makes the sound (sliders, swatch sheets) or it is silent. */
function soundFor(el) {
  const b = el.closest("button");
  if (!b || b.disabled || b.closest(".loader, .toast")) return null;
  // the main menu is silent: only picking a project blips
  if (!app.project) return b.matches(".project-open, .card-open, .menu-continue") ? "select" : null;
  // sliders and the scroll bar never sound; the stage buttons have their own page sound
  if (b.matches(".slider-step, .pal-sw, .spool-btn, .rail-btn, .action .btn.primary")) return null;
  if (b.matches(".step")) return b.classList.contains("locked") ? null : "tab";   // locked: "blocked" plays
  return "tap";
}
// On the click, not the press: a finger that lands on a button to start a
// scroll pressed it too, which made a stray "boop" while scrolling. The
// browser sends no click after a scroll. On the document, so sheets and the
// update bar (which live outside the app root) are covered too.
document.addEventListener("click", (e) => {
  const name = soundFor(e.target);
  if (name) sfx.play(name);
}, true);

/** "calm" switches the slides, fades and loaders off (Settings > motion). */
function applyMotion() { document.documentElement.dataset.motion = pref("motion", "full"); }
applyMotion();
function applyHints() { document.documentElement.dataset.hints = pref("hints", "off"); }

// full screen by default (Settings can turn it off). Browsers only allow it
// from a tap, so the first tap goes full screen, and so does the next tap
// after the phone's back gesture leaves it.
const canFull = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
function enterFull(e) {
  if (e?.target?.closest?.(".shelf-ar")) return;      // that tap is starting AR, which takes the screen itself
  if (arBusy || pref("fullscreen", "on") !== "on" || !canFull() || document.fullscreenElement) return;
  document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
}
document.addEventListener("pointerup", enterFull, true);
applyHints();

render();

// a print sent from the site's orders page (orders.js): start its project, or open it if it is already here
listenForSite(async ({ order, item, filename, photo }) => {
  try {
    const rec = (await store.listProjects()).find((x) => x.data?.source?.filename === filename);
    if (app.project) await closeProject();
    if (rec) { await openProject(rec.id); return toast(`#${order.number}: already here, opened it`, 2600); }
    if (item.kind === "bookmark") {   // words from the site's bookmark page: HueLite draws the front itself
      const setup = bookmarkSetup(order, item);
      await busy("opening the order", () => startBookmark({ setup, filename }), { quiet: true });
      return toast(`#${order.number}: ${bookmarkWords(item, setup.qty)}`, 3200);
    }
    await busy("opening the order", () => openPhoto(new File([photo], filename, { type: photo.type || "image/jpeg" }),
      (bmp) => projectSetup(order, item, bmp.width, bmp.height)), { quiet: true });
    toast(`#${order.number}: ${backWords(item)}`, 3200);
  } catch (err) {
    console.error(err);
    toast(`couldn't open that order: ${err.message}`);
  }
});
// back to where the page was before a reload that asked for it (AR's "try again")
try {
  const re = JSON.parse(sessionStorage.getItem("huelite.reopen") || "null");
  sessionStorage.removeItem("huelite.reopen");
  if (re?.id) openProject(re.id).then(() => { if (app.project?.id === re.id && app.solved) go(re.stage); });
} catch { /* nothing to reopen */ }

// ---------------------------------------------------------------- updates
// Offline support keeps the app's files on the phone. When a newer build has
// been published, the service worker fetches it in the background and this
// bar offers the switch, so a deploy reaches an open app without hunting for
// a refresh. Production builds only.
const showUpdateBar = () => showUpdateReady(() => toast("ok: it switches over the next time you open HueLite", 2600));

// after an update installs: a little celebration (not on the very first run)
if (import.meta.env.PROD) {
  let firstRun = false;
  try { firstRun = !localStorage.getItem("huelite.lastBuild"); } catch { /* private window */ }
  const n = checkUpdated(__BUILD__);
  const fresh = unseenChanges(VERSIONS, { firstRun });
  if (n) setTimeout(() => celebrate(n, { version: APP_VERSION, name: VERSIONS[0].name, changes: fresh }), 350);
}

/** The Updates tile: ask the site for a newer build. Found = the install / wait
 *  card; none = say so. Only the published app has updates to find. */
async function checkForUpdates(tile) {
  if (updateWaiting) return showUpdateBar();
  if (!swReg) return toast("updates come with the published app, not this copy", 2400);
  if (tile.classList.contains("busy")) return;
  const label = tile.textContent;
  tile.classList.add("busy");
  tile.textContent = "checking…";
  try {
    await swReg.update();
    // a newer build installs itself and takes over: wait for that a little while
    const t0 = Date.now();
    while (!updateWaiting && (swReg.installing || swReg.waiting) && Date.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 200));
    if (updateWaiting) showUpdateBar();
    else toast(`you're on the newest HueLite ✓  (v${APP_VERSION})`, 2600);
  } catch {
    toast("couldn't reach the internet to check", 2400);
  } finally {
    tile.classList.remove("busy");
    tile.textContent = label;
    tile.classList.toggle("found", updateWaiting);
  }
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // The first time a worker takes over (first install) is not an update; any
  // change of worker after that is.
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", async () => {
    const was = controlled;
    controlled = true;
    if (!was) return;
    // The page itself comes from the network first, so after a deploy this page
    // is often already the new build and the worker catching up is the same one.
    // The new worker's cache holds only its own build's files (old caches are
    // gone by now): if this running script is in it, there's nothing to install.
    try { if (await caches.match(import.meta.url, { ignoreVary: true })) return; } catch { /* no cache API: ask */ }
    updateWaiting = true;
    document.querySelector(".upd-tile")?.classList.add("found");
    showUpdateBar();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      swReg = reg;
      const check = () => reg.update().catch(() => {});
      document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch((err) => console.warn("offline mode unavailable", err));
  });
}

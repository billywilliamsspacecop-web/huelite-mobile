// Touch-first controls: a slider that only moves when you grab its knob,
// a scroll rail you can drag or tap, and an in-app colour picker.
//
// Why not the browser's own: a native <input type=range> takes any finger
// drag that starts on it, so scrolling a page of sliders with a thumb
// changed values all over the place. These controls only react to a
// deliberate grab, and everything else on the page scrolls normally.

import { h } from "./dom.js";
import { folderName, folderLeaf, joinFolder } from "./state.js";
import { COMMON, hexToRgb, hsvToRgb, isHex, rgbToHsv, toHex } from "./colour.js";
import { labOf, rgbToLab, ruleWeights } from "./engine/solve.js";

// ---------------------------------------------------------------- slider
/** Returns a row: [-] track with handle [+]. Only the handle drags; the -/+
 *  buttons step (hold to repeat); a finger swiping across the track just
 *  scrolls the page. While the handle is held a bubble above it shows the
 *  value (`fmt`), since a finger covers everything under it.
 *  row.get() / row.set(v, emit = false) for code. */
export function slider({ min, max, step = 1, value, onInput, track = "", fmt = String }) {
  const range = max - min;
  const stepBtn = Math.max(step, Math.round(range / 40));
  let v = Math.min(max, Math.max(min, value));

  const fill = h("div", { class: "slider-fill" });
  const bubble = h("div", { class: "slider-bubble" });
  const knob = h("div", { class: "slider-knob", role: "slider", tabindex: "0",
    "aria-valuemin": String(min), "aria-valuemax": String(max) }, h("i"), bubble);
  const bar = h("div", { class: `slider-track${track ? " plain" : ""}`, style: track ? `background:${track}` : null }, fill);
  const el = h("div", { class: "slider" }, bar, knob);

  const snap = (x) => Math.min(max, Math.max(min, Math.round((x - min) / step) * step + min));
  const paint = () => {
    const pct = range ? ((v - min) / range) * 100 : 0;
    fill.style.width = `${pct}%`;
    knob.style.left = `${pct}%`;
    knob.setAttribute("aria-valuenow", String(v));
    bubble.textContent = fmt(v);
  };
  const set = (nv, emit = true) => {
    nv = snap(nv);
    if (nv === v) return;
    v = nv;
    paint();
    if (emit) onInput?.(v);
  };

  let drag = null;
  knob.addEventListener("pointerdown", (e) => {
    try { knob.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    drag = { id: e.pointerId, x: e.clientX, v };
    knob.classList.add("held");
    e.preventDefault();
  });
  knob.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    set(drag.v + ((e.clientX - drag.x) / Math.max(1, el.clientWidth)) * range);
  });
  const end = (e) => {
    if (drag && e.pointerId === drag.id) { drag = null; knob.classList.remove("held"); }
  };
  knob.addEventListener("pointerup", end);
  knob.addEventListener("pointercancel", end);
  knob.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step,
                PageDown: -stepBtn, PageUp: stepBtn }[e.key];
    if (k) { set(v + k); e.preventDefault(); }
    else if (e.key === "Home") { set(min); e.preventDefault(); }
    else if (e.key === "End") { set(max); e.preventDefault(); }
  });

  /** - / + : a step on tap, and repeating if held still for a moment. */
  const stepper = (dir, label) => {
    let hold = 0, rep = 0, repeated = false;
    const stop = () => { clearTimeout(hold); clearInterval(rep); };
    const b = h("button", { class: "slider-step", "aria-label": label, type: "button",
      onpointerdown: () => {
        repeated = false;
        hold = setTimeout(() => { repeated = true; rep = setInterval(() => set(v + dir * stepBtn), 70); }, 450);
      },
      onpointerup: stop, onpointercancel: stop, onpointerleave: stop,
      onclick: () => { if (!repeated) set(v + dir * stepBtn); repeated = false; } }, dir < 0 ? "−" : "+");
    return b;
  };

  const row = h("div", { class: "slider-row" }, stepper(-1, "decrease"), el, stepper(1, "increase"));
  row.get = () => v;
  row.set = (nv, emit = false) => set(nv, emit);
  paint();
  return row;
}

// ---------------------------------------------------------------- scroll rail
/** A scroll bar made for thumbs, down the right-hand edge of `scroller`:
 *  drag the handle, tap the track to page, or tap the arrows. `host` must be
 *  position:relative and contain the scroller.
 *
 *  It lives tucked into the screen edge, leaving a grip showing. Scrolling
 *  slides it out for a moment; tapping the grip - or dragging it inward - pins
 *  it open, and tapping or dragging it back tucks it away again. */
export function attachRail(scroller, host) {
  const thumb = h("div", { class: "rail-thumb" }, h("i"));
  const track = h("div", { class: "rail-track" }, thumb);
  const up = h("button", { class: "rail-btn", type: "button", "aria-label": "scroll up",
    onclick: () => { wake(); scroller.scrollBy({ top: -scroller.clientHeight * 0.6, behavior: "smooth" }); } }, "▲");
  const down = h("button", { class: "rail-btn", type: "button", "aria-label": "scroll down",
    onclick: () => { wake(); scroller.scrollBy({ top: scroller.clientHeight * 0.6, behavior: "smooth" }); } }, "▼");
  const tab = h("div", { class: "rail-tab", role: "button", "aria-label": "show or hide the scroll bar" }, h("i"));
  const rail = h("div", { class: "rail", hidden: true, "data-tucked": "1" }, tab, up, track, down);
  host.append(rail);

  let pinned = false, peek = 0, holding = false;
  const paintState = () => {
    const open = pinned || holding || !!peek;
    rail.dataset.tucked = open ? "" : "1";
    host.dataset.rail = pinned ? "open" : "";
  };
  /** show it for a moment (scrolling, a tap on an arrow) */
  function wake() {
    clearTimeout(peek);
    peek = setTimeout(() => { peek = 0; paintState(); }, 1500);
    paintState();
  }

  const geometry = () => {
    const sh = scroller.scrollHeight, ch = scroller.clientHeight;
    const th = track.clientHeight;
    const tH = Math.min(th, Math.max(68, th * ch / Math.max(1, sh)));
    return { sh, ch, th, tH, travel: Math.max(1, th - tH), span: Math.max(1, sh - ch) };
  };

  const update = () => {
    const sh = scroller.scrollHeight, ch = scroller.clientHeight;
    const over = sh > ch + 2 && ch > 40;
    rail.hidden = !over;
    if (!over) return;
    rail.style.top = `${scroller.offsetTop}px`;
    rail.style.height = `${ch}px`;
    const g = geometry();
    thumb.style.height = `${g.tH}px`;
    thumb.style.transform = `translateY(${(scroller.scrollTop / g.span) * g.travel}px)`;
  };

  let drag = null;
  thumb.addEventListener("pointerdown", (e) => {
    try { thumb.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    drag = { id: e.pointerId, y: e.clientY, top: scroller.scrollTop, g: geometry() };
    holding = true;
    thumb.classList.add("held");
    paintState();
    e.preventDefault();
  });
  thumb.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    scroller.scrollTop = drag.top + ((e.clientY - drag.y) / drag.g.travel) * drag.g.span;
  });
  const end = (e) => {
    if (drag && e.pointerId === drag.id) {
      drag = null; holding = false; thumb.classList.remove("held");
      wake();
    }
  };
  thumb.addEventListener("pointerup", end);
  thumb.addEventListener("pointercancel", end);
  track.addEventListener("pointerdown", (e) => {
    if (e.target !== track) return;
    wake();
    const r = thumb.getBoundingClientRect();
    scroller.scrollBy({ top: (e.clientY < r.top ? -1 : 1) * scroller.clientHeight * 0.9, behavior: "smooth" });
  });

  // the grip: tap toggles; drag inward pins open, drag outward tucks away
  let grip = null;
  tab.addEventListener("pointerdown", (e) => {
    try { tab.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    grip = { id: e.pointerId, x: e.clientX, moved: false };
    e.preventDefault();
  });
  tab.addEventListener("pointermove", (e) => {
    if (!grip || e.pointerId !== grip.id) return;
    const dx = e.clientX - grip.x;
    if (Math.abs(dx) < 14) return;
    grip.moved = true;
    pinned = dx < 0;          // toward the middle of the screen = open
    if (pinned) { clearTimeout(peek); peek = 0; }
    paintState();
    grip.x = e.clientX;
  });
  const gripEnd = (e) => {
    if (!grip || e.pointerId !== grip.id) return;
    if (!grip.moved && e.type === "pointerup") {
      pinned = !pinned;
      if (pinned) { clearTimeout(peek); peek = 0; }
      paintState();
    }
    grip = null;
  };
  tab.addEventListener("pointerup", gripEnd);
  tab.addEventListener("pointercancel", gripEnd);

  const onScroll = () => { update(); wake(); };
  scroller.addEventListener("scroll", onScroll, { passive: true });
  const ro = new ResizeObserver(update);
  ro.observe(scroller);
  if (scroller.firstElementChild) ro.observe(scroller.firstElementChild);
  window.addEventListener("resize", update);
  requestAnimationFrame(update);

  return {
    update,
    destroy() {
      clearTimeout(peek);
      ro.disconnect();
      window.removeEventListener("resize", update);
      scroller.removeEventListener("scroll", onScroll);
      delete host.dataset.rail;
      rail.remove();
    },
  };
}

// ---------------------------------------------------------------- colour sheet
/** In-app colour picker. Slides up from the bottom on a phone and docks to
 *  the right on a wide screen, leaving the preview visible and live.
 *
 *    hex         starting colour
 *    printedAs   (hex) -> the colour that band really prints as, or null if
 *                the band has no layers (shown beside the chosen colour)
 *    palette     [hex] colours found in the photo
 *    photo       { canvas, sample(nx, ny) -> hex | null } tap-to-pick
 *    onChange    (hex) called live as the colour moves
 */
export function colourSheet({ title, hex, printedAs, palette = [], photo = null, onChange, onClose }) {
  let cur = hex.toUpperCase();
  let [hue, sat, val] = rgbToHsv(...hexToRgb(cur));

  const swatch = (label) => {
    const b = h("b", {}, "");
    const box = h("div", { class: "big-sw" }, h("span", {}, label), b);
    return { box, b };
  };
  const chosen = swatch("filament · exported");
  const printed = swatch("prints as");

  // saturation / value square
  const sv = h("canvas", { class: "sv" });
  const knob = h("div", { class: "sv-knob" });
  const svBox = h("div", { class: "sv-box" }, sv, knob);
  const drawSv = () => {
    const w = sv.clientWidth, hh = sv.clientHeight;
    if (!w || !hh) return;
    const dpr = window.devicePixelRatio || 1;
    sv.width = Math.round(w * dpr);
    sv.height = Math.round(hh * dpr);
    const ctx = sv.getContext("2d");
    const g1 = ctx.createLinearGradient(0, 0, sv.width, 0);
    g1.addColorStop(0, "#fff");
    g1.addColorStop(1, toHex(hsvToRgb(hue, 1, 1)));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, sv.width, sv.height);
    const g2 = ctx.createLinearGradient(0, 0, 0, sv.height);
    g2.addColorStop(0, "rgba(0,0,0,0)");
    g2.addColorStop(1, "#000");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, sv.width, sv.height);
    knob.style.left = `${sat * 100}%`;
    knob.style.top = `${(1 - val) * 100}%`;
  };

  const hexIn = h("input", { class: "val hex-in", value: cur, maxlength: "7", autocapitalize: "characters",
    autocomplete: "off", spellcheck: "false", "aria-label": "hex colour" });
  const hueSlider = slider({ min: 0, max: 360, value: Math.round(hue),
    track: "linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)",
    onInput: (x) => { hue = x; fromHsv(); } });

  const refresh = (skipHex = false) => {
    chosen.box.style.background = cur;
    chosen.box.style.color = lum(cur) > 140 ? "#111" : "#f2f2ea";
    chosen.b.textContent = cur;
    const pr = printedAs ? printedAs(cur) : cur;
    if (pr) {
      printed.box.style.background = pr;
      printed.box.style.color = lum(pr) > 140 ? "#111" : "#f2f2ea";
      printed.b.textContent = pr === cur ? "same" : pr;
    } else {
      printed.box.style.background = "transparent";
      printed.box.style.color = "var(--muted)";
      printed.b.textContent = "no layers";
    }
    if (!skipHex) hexIn.value = cur;
  };

  function fromHsv() {
    cur = toHex(hsvToRgb(hue, sat, val));
    drawSv();
    refresh();
    onChange?.(cur);
  }

  function setHex(next, source) {
    cur = next.toUpperCase();
    const [nh, ns, nv] = rgbToHsv(...hexToRgb(cur));
    if (ns > 0.02 && nv > 0.02) hue = nh;   // greys and blacks keep the hue you were on
    sat = ns; val = nv;
    hueSlider.set(Math.round(hue), false);
    drawSv();
    refresh(source === "hex");
    onChange?.(cur);
  }

  hexIn.addEventListener("input", () => {
    const t = hexIn.value.trim();
    if (isHex(t)) setHex("#" + t.replace("#", ""), "hex");
  });
  hexIn.addEventListener("blur", () => { hexIn.value = cur; });

  let dragging = false;
  const pickSv = (e) => {
    const r = sv.getBoundingClientRect();
    sat = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    val = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    fromHsv();
  };
  svBox.addEventListener("pointerdown", (e) => { svBox.setPointerCapture(e.pointerId); dragging = true; pickSv(e); e.preventDefault(); });
  svBox.addEventListener("pointermove", (e) => { if (dragging) pickSv(e); });
  svBox.addEventListener("pointerup", () => { dragging = false; });
  svBox.addEventListener("pointercancel", () => { dragging = false; });

  const swatches = (list) => h("div", { class: "pal" }, list.map(([name, c]) =>
    h("button", { class: "pal-sw", type: "button", title: name || c, "aria-label": name || c,
      style: `background:${c}`, onclick: () => setHex(c, "pal") })));

  // tap the photo to pick what's there
  let eyeBlock = null;
  if (photo) {
    const eye = h("canvas", { class: "eye" });
    const ring = h("div", { class: "eye-ring" });
    const box = h("div", { class: "eye-box" }, eye, ring);
    eye.width = photo.canvas.width;
    eye.height = photo.canvas.height;
    eye.getContext("2d").drawImage(photo.canvas, 0, 0);
    box.style.aspectRatio = `${photo.canvas.width} / ${photo.canvas.height}`;
    let down = false;
    const pickEye = (e) => {
      const r = eye.getBoundingClientRect();
      const nx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const ny = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      const c = photo.sample(nx, ny);
      ring.style.left = `${nx * 100}%`;
      ring.style.top = `${ny * 100}%`;
      ring.hidden = false;
      if (c) setHex(c, "eye");
    };
    ring.hidden = true;
    box.addEventListener("pointerdown", (e) => { box.setPointerCapture(e.pointerId); down = true; pickEye(e); e.preventDefault(); });
    box.addEventListener("pointermove", (e) => { if (down) pickEye(e); });
    box.addEventListener("pointerup", () => { down = false; });
    box.addEventListener("pointercancel", () => { down = false; });
    eyeBlock = [h("div", { class: "sheet-head" }, "[ tap your photo to pick ]"), box];
  }

  const close = () => {
    document.removeEventListener("keydown", onKey);
    backdrop.remove();
    onClose?.();
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);

  const sheet = h("div", { class: "sheet", role: "dialog", "aria-label": title },
    h("div", { class: "sheet-bar" },
      h("b", {}, title),
      h("button", { class: "sheet-x", type: "button", "aria-label": "close", onclick: close }, "✕")),
    h("div", { class: "sheet-swatches" }, chosen.box, printed.box),
    svBox,
    h("div", { class: "sheet-row" }, hueSlider),
    h("label", { class: "field" }, "hex", hexIn),
    palette.length ? [h("div", { class: "sheet-head" }, "[ from your photo ]"),
      swatches(palette.map((c) => ["", c]))] : null,
    eyeBlock,
    h("div", { class: "sheet-head" }, "[ common ]"),
    swatches(COMMON),
    h("button", { class: "btn primary sheet-done", type: "button", onclick: close }, "done"));

  const backdrop = h("div", { class: "sheet-backdrop", onpointerdown: (e) => { if (e.target === backdrop) close(); } }, sheet);
  document.body.append(backdrop);
  requestAnimationFrame(() => { drawSv(); refresh(); });
  new ResizeObserver(drawSv).observe(sv);
  return { close };
}

// ---------------------------------------------------------------- colour rule sheet
/** Tap a colour on the photo, say how close counts as "the same", and what to do with it.
 *  `rule` is edited in place ({ hex, tol, shade, action, slot, amount }); onChange(rule) fires on every
 *  change after a colour is picked. Everything that matches glows pink on the photo while you adjust. */
export function colourRuleSheet({ title, rule, photo, slots, onChange, onRemove, onClose }) {
  const r = rule;
  const W = photo.canvas.width, H = photo.canvas.height;
  const eye = h("canvas", { class: "eye" });
  const glow = h("canvas", { class: "eye glow" });
  const ring = h("div", { class: "eye-ring" });
  const box = h("div", { class: "eye-box rule-eye", style: `aspect-ratio:${W} / ${H}; width:min(100%, calc(var(--eyeh, 30dvh) * ${W / H}))` }, eye, glow, ring);
  eye.width = glow.width = W; eye.height = glow.height = H;
  eye.getContext("2d").drawImage(photo.canvas, 0, 0);
  const lab = labOf(eye.getContext("2d").getImageData(0, 0, W, H).data);
  ring.hidden = true;

  const status = h("p", { class: "meta" }, "tap the photo on a colour you want to change");
  const swatch = h("span", { class: "rule-sw" });
  const body = h("div", { class: "rule-body" });
  let raf = 0;
  const paintGlow = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!r.hex) return;
      const wts = ruleWeights(lab, W * H, r);
      const img = new ImageData(W, H);
      let n = 0;
      for (let p = 0; p < wts.length; p++) {
        const c = wts[p];
        if (c > 0.02) { img.data[p * 4] = 255; img.data[p * 4 + 1] = 40; img.data[p * 4 + 2] = 210; img.data[p * 4 + 3] = Math.round(70 + c * 150); n += c; }
      }
      glow.getContext("2d").putImageData(img, 0, 0);
      status.textContent = `${r.hex} · pink = what this changes: ${Math.round(100 * n / wts.length)}% of the photo`;
      swatch.style.background = r.hex;
    });
  };
  const changed = () => { paintGlow(); onChange?.(r); };

  const chips = (options, cur, pick) => {
    const row = h("div", { class: "chips" });
    for (const o of options) {
      const b = h("button", { type: "button", class: `chip${o.key === cur ? " on" : ""}`, onclick: () => {
        row.querySelectorAll(".chip").forEach((c) => c.classList.remove("on")); b.classList.add("on"); pick(o.key); } },
      o.dot ? h("i", { class: "chip-dot", style: `background:${o.dot}` }) : null, o.label);
      row.append(b);
    }
    return row;
  };
  const buildBody = () => {
    body.replaceChildren();
    if (!r.hex) return;
    const amount = h("div", { class: "rule-amount" });
    const paintAmount = () => {
      amount.replaceChildren();
      if (r.action === "slot") return;
      amount.append(h("div", { class: "sheet-head" }, "[ how much less colour ]"),
        slider({ min: 10, max: 100, step: 5, value: r.amount ?? 100, fmt: (v) => `${v}%`, onInput: (v) => { r.amount = v; changed(); } }),
        h("p", { class: "meta" }, "100% turns it fully grey, so it is matched by brightness only and lands on your browns, tans and whites instead of a purple."));
    };
    body.append(
      h("div", { class: "sheet-head" }, "[ which colours count as this one ]"),
      slider({ min: 1, max: 100, step: 1, value: r.tol, fmt: (v) => (v < 25 ? `${v} · only very close` : v < 55 ? `${v} · similar` : `${v} · wide`),
        onInput: (v) => { r.tol = v; changed(); } }),
      chips([{ key: "any", label: "any shade of it (dark and light)" }, { key: "this", label: "only this brightness" }], r.shade, (k) => { r.shade = k; changed(); }),
      h("div", { class: "sheet-head" }, "[ what to do with them ]"),
      chips([{ key: "less", label: "less colour" },
        ...slots.map((x) => ({ key: `slot${x.slot}`, label: `fill with ${x.label}`, dot: x.hex }))],
        r.action === "slot" ? `slot${r.slot}` : "less",
        (k) => { if (k === "less") r.action = "less"; else { r.action = "slot"; r.slot = +k.slice(4); } paintAmount(); changed(); }),
      amount,
      onRemove ? h("button", { class: "btn wide gap-top", type: "button", onclick: () => { close(); onRemove(r); } }, "remove this colour rule") : null);
    paintAmount();
  };

  let down = false;
  const pick = (e) => {
    const b = eye.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), ny = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
    const c = photo.sample(nx, ny);
    if (!c) return;
    ring.style.left = `${nx * 100}%`; ring.style.top = `${ny * 100}%`; ring.hidden = false;
    const first = !r.hex;
    r.hex = c.toUpperCase();
    if (first) {
      const [, a, bb] = rgbToLab(...hexToRgb(r.hex));
      Object.assign(r, { tol: 30, shade: Math.hypot(a, bb) >= 15 ? "any" : "this", action: "less", slot: slots[0]?.slot || 1, amount: 100 });
      buildBody();
    }
    changed();
  };
  box.addEventListener("pointerdown", (e) => { try { box.setPointerCapture(e.pointerId); } catch { /* synthetic or lost pointer */ } down = true; pick(e); e.preventDefault(); });
  box.addEventListener("pointermove", (e) => { if (down) pick(e); });
  box.addEventListener("pointerup", () => { down = false; });
  box.addEventListener("pointercancel", () => { down = false; });

  function close() { document.removeEventListener("keydown", onKey); cancelAnimationFrame(raf); backdrop.remove(); onClose?.(); }
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  const sheet = h("div", { class: "sheet rule-sheet", role: "dialog", "aria-label": title },
    h("div", { class: "sheet-bar" }, h("b", {}, title), h("button", { class: "sheet-x", type: "button", "aria-label": "close", onclick: close }, "✕")),
    box, h("div", { class: "rule-status" }, swatch, status), body,
    h("button", { class: "btn primary sheet-done", type: "button", onclick: close }, "done"));
  const backdrop = h("div", { class: "sheet-backdrop", onpointerdown: (e) => { if (e.target === backdrop) close(); } }, sheet);
  document.body.append(backdrop);
  if (r.hex) { buildBody(); paintGlow(); }
  return { close };
}

function lum(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// ---------------------------------------------------------------- folder sheet
/** Pick a folder for a project, or make a new one. Same sheet as the colour
 *  picker, smaller. onPick(name) gets "" for "no folder". */
/** Pick a folder (a path, "" = none) from the tree, or make a new one at the
 *  top or inside any folder. `exclude` hides a folder and everything in it
 *  (moving a folder can't put it inside itself). */
export function folderSheet({ title, folders, current = "", onPick, onClose, exclude = null, noneLabel = "no folder" }) {
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() {
    document.removeEventListener("keydown", onKey);
    backdrop.remove();
    onClose?.();
  }
  const pick = (path) => { close(); onPick(path); };
  const shown = folders.filter((f) => !exclude || (f !== exclude && !f.startsWith(exclude + "/")));
  let parent = "";
  const inLabel = h("span", { class: "folder-in" });
  const paintParent = () => {
    inLabel.textContent = parent ? `inside: ${parent.replaceAll("/", " › ")}` : "at the top level";
    clearIn.hidden = !parent;
    tree.querySelectorAll(".folder-add").forEach((b) => b.classList.toggle("on", b.dataset.path === parent));
  };
  const clearIn = h("button", { class: "chip", type: "button", onclick: () => { parent = ""; paintParent(); } }, "top level");
  const tree = h("div", { class: "folder-tree" },
    h("div", { class: "folder-row" },
      h("button", { class: `folder-pick${current === "" ? " on" : ""}`, type: "button", onclick: () => pick("") }, noneLabel)),
    shown.map((f) => {
      const depth = f.split("/").length - 1;
      return h("div", { class: "folder-row", style: `--depth:${depth}` },
        h("button", { class: `folder-pick${f === current ? " on" : ""}`, type: "button", onclick: () => pick(f) },
          h("span", { class: "folder-ico" }, depth ? "└ " : ""), folderLeaf(f)),
        h("button", { class: "folder-add chip", type: "button", "data-path": f, title: `new folder inside ${f}`,
          onclick: () => { parent = f; paintParent(); input.focus(); } }, "+ inside"));
    }));
  const input = h("input", { class: "val wide-val", placeholder: "new folder name", maxlength: "40",
    autocomplete: "off", "aria-label": "new folder name" });
  const create = () => { const v = folderName(input.value); if (v) pick(joinFolder(parent, v)); };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") create(); });
  document.addEventListener("keydown", onKey);

  const sheet = h("div", { class: "sheet", role: "dialog", "aria-label": title },
    h("div", { class: "sheet-bar" }, h("b", {}, title),
      h("button", { class: "sheet-x", type: "button", "aria-label": "close", onclick: close }, "✕")),
    h("div", { class: "sheet-head" }, "[ file under ]"),
    tree,
    h("div", { class: "sheet-head" }, "[ or a new folder ]"),
    h("div", { class: "folder-in-row" }, inLabel, clearIn),
    h("div", { class: "row" }, input, h("button", { class: "btn", type: "button", onclick: create }, "create")));
  paintParent();
  const backdrop = h("div", { class: "sheet-backdrop", onpointerdown: (e) => { if (e.target === backdrop) close(); } }, sheet);
  document.body.append(backdrop);
  return { close };
}

/** A short list of actions in a bottom sheet (folder options on the home screen). */
export function actionSheet({ title, actions }) {
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() { document.removeEventListener("keydown", onKey); backdrop.remove(); }
  document.addEventListener("keydown", onKey);
  const sheet = h("div", { class: "sheet", role: "dialog", "aria-label": title },
    h("div", { class: "sheet-bar" }, h("b", {}, title),
      h("button", { class: "sheet-x", type: "button", "aria-label": "close", onclick: close }, "✕")),
    h("div", { class: "action-list" }, actions.map(([label, hint, fn]) =>
      h("button", { class: "btn wide action-btn", type: "button", onclick: () => { close(); fn(); } },
        h("b", {}, label), hint ? h("span", { class: "meta" }, hint) : null))));
  const backdrop = h("div", { class: "sheet-backdrop", onpointerdown: (e) => { if (e.target === backdrop) close(); } }, sheet);
  document.body.append(backdrop);
  return { close };
}

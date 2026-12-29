// Orders sent from the Print-Brick site (2026-12-10). Andrew's rule: the site sends an order to HueLite; HueLite
// never goes to the site for one. On the site's /admin page, "Send to HueLite" opens HueLite with #receive and
// hands over the photo and the print's size and back by postMessage. HueLite needs no password and fetches nothing.

import { SIZE_PRESETS, presetSize } from "./state.js";
import { cleanBraille } from "./engine/braille.js";

const MAX_PHOTO_BYTES = 80 * 1024 * 1024;

// Only these pages may hand HueLite a print. A HueLite running on this computer (npm run dev) also takes one
// from a site running on this computer.
const SITE_ORIGINS = ["https://printbrick3d.com", "https://www.printbrick3d.com"];
const fromSite = (origin) => SITE_ORIGINS.includes(origin) ||
  (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

// The site's back keys → the line-art design HueLite starts from: the same example the site previews
// (BACKS in printbricks-site-starter/src/pb.js). "topo" is the built-in back; "pick" means Bryce chooses.
export const BACK_DESIGN = {
  printer: "nozzle", animals: "antlers",   // owl out (Bryce, 2026-12-28), as on the site
  sealife: "octopus", geometry: "flower",
  nordic: "runes", tech: "chip", weather: "snow", city: "skyline", faith: "wheat",
};
const PRESET = { brick: { key: "brick", w: 75 }, keepsake: { key: "block", w: 150 }, 200: { key: "signature", w: 200 } };

/** Take prints the site sends: onPrint({ order: { number, name }, item, filename, photo: Blob }).
 *  A bookmark (2026-12-21, the site's bookmark.html) comes as type "pb-bookmark" with no photo: item.kind "bookmark",
 *  its words (top, words), type size and height (text_mm, text_y), back and how many (qty). photo is then null.
 *  The site waits for "ready" before it sends; ready carries nothing, so it may go to any opener. */
export function listenForSite(onPrint) {
  addEventListener("message", (e) => {
    const d = e.data;
    if (!fromSite(e.origin) || !d?.item || !d.order) return;
    if (d.type === "pb-bookmark") {
      if (d.item.kind !== "bookmark" || typeof d.filename !== "string" || !/^bookmark-[0-9a-f]+-\d+\.png$/.test(d.filename)) return;
      e.source?.postMessage({ type: "huelite-got" }, e.origin);
      return onPrint({ ...d, photo: null });
    }
    if (d.type !== "pb-print" || !(d.photo instanceof Blob)) return;
    if (d.photo.size > MAX_PHOTO_BYTES) return;     // a photo this big would only freeze the phone
    e.source?.postMessage({ type: "huelite-got" }, e.origin);
    onPrint(d);
  });
  const ready = () => {
    if (!location.hash.startsWith("#receive")) return;
    history.replaceState(null, "", location.pathname + location.search);
    // only the site (or a local dev site) hears it, though it carries nothing
    for (const o of SITE_ORIGINS) { try { window.opener?.postMessage({ type: "huelite-ready" }, o); } catch { /* not that origin */ } }
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.opener?.postMessage({ type: "huelite-ready" }, "*");
  };
  addEventListener("hashchange", ready);   // the site reuses one HueLite tab: a new #receive-<time> each send
  ready();
}

/** Braille the site sent (it.braille, and for a bookmark it.braille_side / it.braille_y) as prep.braille. */
export const brailleFrom = (it, bookmark) => cleanBraille(typeof it.braille === "string" && it.braille.trim()
  ? { text: it.braille, side: bookmark ? it.braille_side || "auto" : "top", pos: it.braille_y != null && Number.isFinite(+it.braille_y) ? +it.braille_y : null }
  : {});

/** Project settings for one print. width/height: the photo's, in pixels.
 *  The name prints on the back as the title, so it is only the customer's name (Bryce changes it on the Back
 *  stage, as before); the order number goes in the folder, Orders/#1005 Alex.
 *  The Brick crops to its fixed shape; the Block and Signature print the whole photo (long side = the size),
 *  as the site sells them, so their crop starts as the whole photo. */
export function projectSetup(order, it, width, height) {
  const pre = PRESET[it.size] || PRESET[200];
  let prep;
  // the Brick's picture is 75 x 115 inside its border, so the print is a little bigger (state.presetSize)
  if (pre.key === "brick") prep = { preset: "brick", physical_width_mm: presetSize(SIZE_PRESETS.find((x) => x.key === "brick")).w };
  else {
    const m = /^(\d+)\s*×\s*(\d+)/.exec(it.dims || "");
    const w = m ? +m[1] : pre.w, square = !m || m[1] === m[2];
    prep = { preset: square ? pre.key : "custom", physical_width_mm: w, crop: [0, 0, width, height] };
  }
  const design = BACK_DESIGN[it.back];
  prep.braille = brailleFrom(it, false);   // a print's braille runs along its top border (2026-12-28)
  return {
    name: order.name || `order ${order.number}`,
    folder: `Orders/#${order.number} ${order.name}`.replace(/\s+/g, " ").trim(),
    prep,
    back: design ? { pattern: "design", design } : { pattern: "topo", design: "" },
  };
}

/** What a print's back is, in words, for the toast. */
export const backWords = (it) => it.back === "pick" ? "We pick: you choose the back" : `${it.back_name || "Topography"} back`;

/** Bookmark settings for one bookmark order (prep.bookmark, cleaned by state.cleanBookmark): the customer's words on
 *  the front, no line-art design there (the site sells words on the front, art on the back), laid out as the site's
 *  preview drew it. The back gets the site's back section, as for a print. The name says how many to print
 *  (a bookmark's back has no info block, so the name doesn't print). */
export function bookmarkSetup(order, it) {
  const qty = Math.max(1, Math.min(24, Math.round(+it.qty) || 1));
  const who = order.name || `order ${order.number}`;
  const design = BACK_DESIGN[it.back];
  return {
    name: qty > 1 ? `${who} x${qty}` : who,
    folder: `Orders/#${order.number} ${order.name}`.replace(/\s+/g, " ").trim(),
    bookmark: { on: true, design: "", ref: String(it.top || ""), verse: String(it.words || ""),
      text_mm: +it.text_mm || 4, text_y: Number.isFinite(+it.text_y) ? +it.text_y : 5 },
    // braille on the front border, where the customer put it (2026-12-28); Bryce can move it in Prep
    braille: brailleFrom(it, true),
    back: design ? { pattern: "design", design } : { pattern: "topo", design: "" },
    qty,
  };
}

/** What a bookmark order is, in words, for the toast. */
export const bookmarkWords = (it, qty) => `bookmark${qty > 1 ? ` x${qty}` : ""}, ${it.back === "pick" ? "you choose the back" : `${it.back_name || "Topography"} back`}`;

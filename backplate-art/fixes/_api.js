/* Hooks for correcting the generator's library without editing the 2000-line original.
 *   PBArt.fix(id, { draw, name?, note? })  replace a design's drawing (same id, same slot)
 *   PBArt.restore([ids])                   "keep mine": put the original drawing back (and protect it from drop)
 *   PBArt.copyAs(fromId, newId, {name,note})  add a design that copies another's current drawing
 *   PBArt.drop([ids])                      hide designs that could not be made good
 * Loaded after backplate-art.js (see index.js and load.js). */
(function (root) {
  const P = root.PBArt;
  // snapshot the originals before any fix runs
  const ORIG = new Map(P.designs.map((d) => [d.id, { draw: d.draw, name: d.name, note: d.note }]));
  const KEPT = new Set();
  P.fix = (id, patch) => {
    const d = P.designs.find((x) => x.id === id);
    if (!d) throw new Error("PBArt.fix: no design " + id);
    Object.assign(d, patch);
  };
  P.restore = (ids) => {
    if (root.__GALLERY) return;   // the before/after gallery shows every redraw against its original
    for (const id of ids) {
      const d = P.designs.find((x) => x.id === id), o = ORIG.get(id);
      if (!d || !o) throw new Error("PBArt.restore: no design " + id);
      Object.assign(d, o); KEPT.add(id);
    }
  };
  // a dropped design stays in the array, marked hidden: removing it would shift every later design's slot,
  // and the generator seeds each design's randomness by its slot, so later designs would draw differently
  P.drop = (ids) => {
    for (const id of ids) {
      if (KEPT.has(id)) continue;
      const d = P.designs.find((x) => x.id === id); if (d) d.hidden = true;
    }
  };
  // a new design that starts as a copy of another's CURRENT drawing (call before restore). Appended at the end, same reason.
  P.copyAs = (fromId, newId, patch) => {
    const src = P.designs.find((x) => x.id === fromId);
    if (!src) throw new Error("PBArt.copyAs: no design " + fromId);
    if (P.designs.some((x) => x.id === newId)) throw new Error("PBArt.copyAs: id taken " + newId);
    P.designs.push(Object.assign({ group: src.group, id: newId, name: src.name, note: src.note, draw: src.draw }, patch));
  };
})(typeof window !== "undefined" ? window : globalThis);

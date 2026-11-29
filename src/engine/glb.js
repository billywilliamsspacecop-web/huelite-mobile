// The print as a glTF binary (.glb) at its real size, for the Size stage's 3D
// view and AR (model-viewer: WebXR on Android, Quick Look on iPhone, which it
// converts to USDZ itself). Metres, Y up. The relief comes from a coarse grid
// of the solved heights; the top is textured with the print's flat colours,
// the underside with its back art, and the edges are the base filament.

/**
 * grid: { heights (layers), w, h, mask|null }, sizes in mm, cols = how many
 * grid cells across (the long edge). front/back: PNG bytes (Uint8Array) or null.
 * upright: true stands it up facing +Z (for a wall), false lies it face up.
 * liftM: > 0 floats it that many metres up. AR sets a model's lowest point on
 *   the floor, so an invisible speck at the origin is that lowest point and the
 *   print hangs above it, standing up.
 * spinS: > 0 turns it round once every spinS seconds (a looping animation,
 *   which keeps playing in AR), so the back comes round too.
 */
export function makeGlb({ heights, w, h, mask = null, widthMm, layerH, baseMm, maxCells = 180,
                          front = null, back = null, edgeRgb = [40, 40, 38], upright = false, liftM = 0, spinS = 0 }) {
  const f = Math.max(1, Math.ceil(Math.max(w, h) / maxCells));
  const cw = Math.ceil(w / f), ch = Math.ceil(h / f);
  const cell = widthMm / w * f / 1000;                       // metres per grid cell
  const Wm = widthMm / 1000, Hm = widthMm * h / w / 1000;
  // per cell: inside? and top height (max of its pixels, so details stay)
  const inside = new Uint8Array(cw * ch), top = new Float32Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (mask && !mask[i]) continue;
    const c = Math.floor(y / f) * cw + Math.floor(x / f);
    inside[c] = 1;
    const z = (baseMm + heights[i] * layerH) / 1000;
    if (z > top[c]) top[c] = z;
  }
  const isIn = (cx, cy) => cx >= 0 && cy >= 0 && cx < cw && cy < ch && inside[cy * cw + cx];
  // corner heights: the mean of the inside cells around each grid point
  const vh = new Float32Array((cw + 1) * (ch + 1));
  for (let gy = 0; gy <= ch; gy++) for (let gx = 0; gx <= cw; gx++) {
    let s = 0, n = 0;
    for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      if (isIn(gx + dx, gy + dy)) { s += top[(gy + dy) * cw + gx + dx]; n++; }
    }
    vh[gy * (cw + 1) + gx] = n ? s / n : 0;
  }
  const X = (gx) => Math.min(gx * cell, Wm) - Wm / 2;          // model x
  const Z = (gy) => Math.min(gy * cell, Hm) - Hm / 2;          // model z: image top = -z (away)
  const U = (gx) => Math.min(1, gx * cell / Wm), V = (gy) => Math.min(1, gy * cell / Hm);

  const prims = { top: newPrim(), bottom: newPrim(), side: newPrim() };
  const quad = (p, pts, n) => {                                // pts: 4 x [x, y, z, u, v], counter-clockwise from outside
    const o = p.pos.length / 3;
    for (const [x, y, z, u, v] of pts) { p.pos.push(x, y, z); p.nrm.push(...n); p.uv.push(u, v); }
    p.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    if (!inside[cy * cw + cx]) continue;
    const g = (gx, gy) => vh[gy * (cw + 1) + gx];
    // top, seen from +y: (cx,cy+1) (cx+1,cy+1) (cx+1,cy) (cx,cy) runs counter-clockwise
    quad(prims.top, [
      [X(cx), g(cx, cy + 1), Z(cy + 1), U(cx), V(cy + 1)],
      [X(cx + 1), g(cx + 1, cy + 1), Z(cy + 1), U(cx + 1), V(cy + 1)],
      [X(cx + 1), g(cx + 1, cy), Z(cy), U(cx + 1), V(cy)],
      [X(cx), g(cx, cy), Z(cy), U(cx), V(cy)]], [0, 1, 0]);
    // underside, seen from -y; its art is mirrored left to right (as when turned over)
    quad(prims.bottom, [
      [X(cx), 0, Z(cy), 1 - U(cx), V(cy)],
      [X(cx + 1), 0, Z(cy), 1 - U(cx + 1), V(cy)],
      [X(cx + 1), 0, Z(cy + 1), 1 - U(cx + 1), V(cy + 1)],
      [X(cx), 0, Z(cy + 1), 1 - U(cx), V(cy + 1)]], [0, -1, 0]);
    // walls where the neighbour is outside
    const wall = (ax, az, ay, bx, bz, by, n) => quad(prims.side, [
      [ax, 0, az, 0, 0], [bx, 0, bz, 1, 0], [bx, by, bz, 1, 1], [ax, ay, az, 0, 1]], n);
    if (!isIn(cx, cy - 1)) wall(X(cx + 1), Z(cy), g(cx + 1, cy), X(cx), Z(cy), g(cx, cy), [0, 0, -1]);
    if (!isIn(cx, cy + 1)) wall(X(cx), Z(cy + 1), g(cx, cy + 1), X(cx + 1), Z(cy + 1), g(cx + 1, cy + 1), [0, 0, 1]);
    if (!isIn(cx - 1, cy)) wall(X(cx), Z(cy), g(cx, cy), X(cx), Z(cy + 1), g(cx, cy + 1), [-1, 0, 0]);
    if (!isIn(cx + 1, cy)) wall(X(cx + 1), Z(cy + 1), g(cx + 1, cy + 1), X(cx + 1), Z(cy), g(cx + 1, cy), [1, 0, 0]);
  }
  if (liftM > 0) upright = true;
  // the slab's middle (x, z) is the spin axis; its thickness sits off it a little, which is fine
  return pack(prims, { front, back, edgeRgb, upright, liftM, spinS, halfH: Hm / 2 });
}

function newPrim() { return { pos: [], nrm: [], uv: [], idx: [] }; }

/** glTF JSON + one binary buffer: three primitives, up to two PNG textures. */
function pack(prims, { front, back, edgeRgb, upright, liftM = 0, spinS = 0, halfH = 0 }) {
  const bin = [], views = [], accessors = [];
  let off = 0;
  const addView = (bytes, target) => {
    const pad = (4 - (bytes.byteLength % 4)) % 4;
    views.push({ buffer: 0, byteOffset: off, byteLength: bytes.byteLength, ...(target ? { target } : {}) });
    bin.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    if (pad) bin.push(new Uint8Array(pad));
    off += bytes.byteLength + pad;
    return views.length - 1;
  };
  const addAccessor = (arr, type, comp, target, minmax = false) => {
    const view = addView(arr, target);
    const n = { VEC4: 4, VEC3: 3, VEC2: 2, SCALAR: 1 }[type];
    const a = { bufferView: view, componentType: comp, count: arr.length / n, type };
    if (minmax) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) {
        if (arr[i + k] < min[k]) min[k] = arr[i + k]; if (arr[i + k] > max[k]) max[k] = arr[i + k];
      }
      a.min = min; a.max = max;
    }
    accessors.push(a);
    return accessors.length - 1;
  };
  const images = [], textures = [], materials = [];
  const texMat = (png, name) => {
    images.push({ bufferView: addView(png), mimeType: "image/png" });
    textures.push({ source: images.length - 1, sampler: 0 });
    materials.push({ name, pbrMetallicRoughness: { baseColorTexture: { index: textures.length - 1 }, metallicFactor: 0, roughnessFactor: 0.85 } });
    return materials.length - 1;
  };
  const plain = (rgb, name) => {
    materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [...rgb.map((v) => Math.pow(v / 255, 2.2)), 1], metallicFactor: 0, roughnessFactor: 0.9 } });
    return materials.length - 1;
  };
  const edgeMat = plain(edgeRgb, "edge");
  const mats = { top: front ? texMat(front, "front") : edgeMat, bottom: back ? texMat(back, "back") : edgeMat, side: edgeMat };
  const primitives = [];
  for (const [k, p] of Object.entries(prims)) {
    if (!p.idx.length) continue;
    primitives.push({
      attributes: {
        POSITION: addAccessor(new Float32Array(p.pos), "VEC3", 5126, 34962, true),
        NORMAL: addAccessor(new Float32Array(p.nrm), "VEC3", 5126, 34962),
        TEXCOORD_0: addAccessor(new Float32Array(p.uv), "VEC2", 5126, 34962),
      },
      indices: addAccessor(new Uint32Array(p.idx), "SCALAR", 5125, 34963),
      material: mats[k],
    });
  }
  // upright: turn +90 degrees about x, so the face (+y) looks along +z (out of the wall)
  // and the picture's top (-z) points up
  const meshes = [{ name: "print", primitives }];
  const nodes = [
    { name: "turntable", children: [1], ...(liftM > 0 ? { translation: [0, liftM + halfH, 0] } : {}) },
    { name: "print", mesh: 0, ...(upright ? { rotation: [Math.SQRT1_2, 0, 0, Math.SQRT1_2] } : {}) },
  ];
  const sceneNodes = [0];
  if (liftM > 0) {
    // the invisible speck at the floor (a 1 mm triangle, fully transparent)
    const ghost = materials.push({ name: "anchor", alphaMode: "BLEND", pbrMetallicRoughness: { baseColorFactor: [0, 0, 0, 0] } }) - 1;
    const t = 0.0005;
    meshes.push({ name: "anchor", primitives: [{ attributes: {
      POSITION: addAccessor(new Float32Array([-t, 0, 0, t, 0, 0, 0, 0, -t]), "VEC3", 5126, 34962, true),
      NORMAL: addAccessor(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), "VEC3", 5126, 34962),
    }, material: ghost }] });
    nodes.push({ name: "anchor", mesh: 1 });
    sceneNodes.push(2);
  }
  let animations;
  if (spinS > 0) {
    const times = new Float32Array([0, 0.25, 0.5, 0.75, 1].map((k) => k * spinS));
    const quats = new Float32Array([0, 90, 180, 270, 360].flatMap((d) => {
      const a = d * Math.PI / 360;                           // half the angle
      return [0, Math.sin(a), 0, Math.cos(a)];
    }));
    const input = addAccessor(times, "SCALAR", 5126);
    accessors[input].min = [0]; accessors[input].max = [spinS];
    const output = addAccessor(quats, "VEC4", 5126);
    animations = [{ name: "spin", samplers: [{ input, output, interpolation: "LINEAR" }],
                    channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }] }];
  }
  const json = {
    asset: { version: "2.0", generator: "HueLite" },
    scene: 0, scenes: [{ nodes: sceneNodes }], nodes,
    meshes,
    ...(animations ? { animations } : {}),
    materials, accessors, bufferViews: views, buffers: [{ byteLength: off }],
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] } : {}),
  };
  let jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jpad = (4 - (jsonBytes.length % 4)) % 4;
  if (jpad) { const t = new Uint8Array(jsonBytes.length + jpad); t.set(jsonBytes); t.fill(0x20, jsonBytes.length); jsonBytes = t; }
  const total = 12 + 8 + jsonBytes.length + 8 + off;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.length, true); dv.setUint32(16, 0x4e4f534a, true); out.set(jsonBytes, 20);
  let p = 20 + jsonBytes.length;
  dv.setUint32(p, off, true); dv.setUint32(p + 4, 0x004e4942, true); p += 8;
  for (const b of bin) { out.set(b, p); p += b.length; }
  return out;
}

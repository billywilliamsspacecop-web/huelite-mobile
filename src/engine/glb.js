// The print as a glTF binary (.glb) at its real size, for the Size stage's 3D
// view and AR (model-viewer: WebXR on Android, Quick Look on iPhone, which it
// converts to USDZ itself). Metres, Y up. The relief comes from a coarse grid
// of the solved heights; the top is textured with the print's flat colours,
// the underside with its back art, and the edges are the base filament.

/**
 * grid: { heights (layers), w, h, mask|null }, sizes in mm. front/back: PNG
 * bytes (Uint8Array) or null.
 * cellCap: at most this many grid cells (about 0.4 mm cells on a 200 mm print).
 * sideTex + zMaxMm: the edges' picture (filament bands with layer lines, row 0
 *   at zMaxMm, the bottom row at 0), so the sides read like a real print.
 * extra: traced parts from the export ({ vertices (mm, model coords: z up, +y
 *   the picture's top), triangles, rgb }): the raised branding, art border.
 * upright: true stands it up facing +Z (for a wall), false lies it face up.
 * liftM: > 0 floats it that many metres up. AR sets a model's lowest point on
 *   the floor, so an invisible speck at the origin is that lowest point and the
 *   print hangs above it, standing up.
 * spinS: > 0 turns it round once every spinS seconds (a looping animation,
 *   which keeps playing in AR), so the back comes round too.
 */
export function makeGlb({ heights, w, h, mask = null, widthMm, layerH, baseMm, cellCap = 160_000, maxCells = 0,
                          front = null, back = null, sideTex = null, zMaxMm = 0, extra = [],
                          edgeRgb = [40, 40, 38], upright = false, liftM = 0, spinS = 0 }) {
  let f = Math.max(1, Math.ceil(Math.sqrt(w * h / cellCap)));
  if (maxCells) f = Math.max(f, Math.ceil(Math.max(w, h) / maxCells));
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
  const GW = cw + 1;
  const vh = new Float32Array(GW * (ch + 1)), used = new Uint8Array(GW * (ch + 1));
  for (let gy = 0; gy <= ch; gy++) for (let gx = 0; gx <= cw; gx++) {
    let s = 0, n = 0;
    for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      if (isIn(gx + dx, gy + dy)) { s += top[(gy + dy) * cw + gx + dx]; n++; }
    }
    vh[gy * GW + gx] = n ? s / n : 0;
    used[gy * GW + gx] = n ? 1 : 0;
  }
  const X = (gx) => Math.min(gx * cell, Wm) - Wm / 2;          // model x
  const Z = (gy) => Math.min(gy * cell, Hm) - Hm / 2;          // model z: image top = -z (away)
  const U = (gx) => Math.min(1, gx * cell / Wm), V = (gy) => Math.min(1, gy * cell / Hm);
  const g = (gx, gy) => vh[gy * GW + gx];

  // top and bottom: shared grid vertices (smooth shading from the relief's slope)
  const prims = { top: newPrim(), bottom: newPrim(), side: newPrim() };
  const topIdx = new Int32Array(GW * (ch + 1)).fill(-1);
  for (let gy = 0; gy <= ch; gy++) for (let gx = 0; gx <= cw; gx++) {
    const k = gy * GW + gx;
    if (!used[k]) continue;
    const hx = (a, b) => (used[gy * GW + a] ? g(a, gy) : g(gx, gy)) - (used[gy * GW + b] ? g(b, gy) : g(gx, gy));
    const hz = (a, b) => (used[a * GW + gx] ? g(gx, a) : g(gx, gy)) - (used[b * GW + gx] ? g(gx, b) : g(gx, gy));
    const dx = hx(Math.min(cw, gx + 1), Math.max(0, gx - 1)) / (2 * cell);
    const dz = hz(Math.min(ch, gy + 1), Math.max(0, gy - 1)) / (2 * cell);
    const len = Math.hypot(dx, 1, dz);
    const t = prims.top;
    topIdx[k] = t.pos.length / 3;
    t.pos.push(X(gx), g(gx, gy), Z(gy)); t.nrm.push(-dx / len, 1 / len, -dz / len); t.uv.push(U(gx), V(gy));
  }
  // the underside is flat: one strip per run of inside cells in a row (its art is
  // mirrored left to right, as when turned over)
  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw;) {
      if (!inside[cy * cw + cx]) { cx++; continue; }
      const c0 = cx;
      while (cx < cw && inside[cy * cw + cx]) cx++;
      const p = prims.bottom, o = p.pos.length / 3;
      for (const [gx, gy] of [[c0, cy], [cx, cy], [cx, cy + 1], [c0, cy + 1]]) {
        p.pos.push(X(gx), 0, Z(gy)); p.nrm.push(0, -1, 0); p.uv.push(1 - U(gx), V(gy));
      }
      p.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  const zTex = zMaxMm > 0 ? zMaxMm / 1000 : 0;
  const sideV = (y) => (zTex ? 1 - Math.min(1, y / zTex) : 0);
  const wall = (ax, az, ay, bx, bz, by, n) => {
    const p = prims.side, o = p.pos.length / 3;
    for (const [x, y, z, u] of [[ax, 0, az, 0], [bx, 0, bz, 1], [bx, by, bz, 1], [ax, ay, az, 0]]) {
      p.pos.push(x, y, z); p.nrm.push(...n); p.uv.push(u, sideV(y));
    }
    p.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    if (!inside[cy * cw + cx]) continue;
    const a = cy * GW + cx, b = a + 1, c = a + GW + 1, d = a + GW;   // (cx,cy) (cx+1,cy) (cx+1,cy+1) (cx,cy+1)
    // top, seen from +y: d c b a runs counter-clockwise
    prims.top.idx.push(topIdx[d], topIdx[c], topIdx[b], topIdx[d], topIdx[b], topIdx[a]);
    // walls where the neighbour is outside
    if (!isIn(cx, cy - 1)) wall(X(cx + 1), Z(cy), g(cx + 1, cy), X(cx), Z(cy), g(cx, cy), [0, 0, -1]);
    if (!isIn(cx, cy + 1)) wall(X(cx), Z(cy + 1), g(cx, cy + 1), X(cx + 1), Z(cy + 1), g(cx + 1, cy + 1), [0, 0, 1]);
    if (!isIn(cx - 1, cy)) wall(X(cx), Z(cy), g(cx, cy), X(cx), Z(cy + 1), g(cx, cy + 1), [-1, 0, 0]);
    if (!isIn(cx + 1, cy)) wall(X(cx + 1), Z(cy + 1), g(cx + 1, cy + 1), X(cx + 1), Z(cy), g(cx + 1, cy), [1, 0, 0]);
  }
  // the export's traced parts, in glTF axes: (x, y, z) mm -> (x, z, -y) m
  const extras = [];
  for (const e of extra) {
    if (!e?.triangles?.length) continue;
    const v = e.vertices, pos = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { pos[i] = v[i] / 1000; pos[i + 1] = v[i + 2] / 1000; pos[i + 2] = -v[i + 1] / 1000; }
    extras.push({ pos, idx: e.triangles instanceof Uint32Array ? e.triangles : Uint32Array.from(e.triangles), rgb: e.rgb || edgeRgb });
  }
  if (liftM > 0) upright = true;
  return pack(prims, { front, back, sideTex, extras, edgeRgb, upright, liftM, spinS, halfH: Hm / 2 });
}

function newPrim() { return { pos: [], nrm: [], uv: [], idx: [] }; }

/** glTF JSON + one binary buffer: three primitives, up to two PNG textures. */
function pack(prims, { front, back, sideTex = null, extras = [], edgeRgb, upright, liftM = 0, spinS = 0, halfH = 0 }) {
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
  const mats = { top: front ? texMat(front, "front") : edgeMat, bottom: back ? texMat(back, "back") : edgeMat,
                 side: sideTex ? texMat(sideTex, "layers") : edgeMat };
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
  for (const [i, e] of extras.entries()) {
    // flat-shaded (no normals: viewers compute them per face), one filament colour each
    primitives.push({ attributes: { POSITION: addAccessor(e.pos, "VEC3", 5126, 34962, true) },
                      indices: addAccessor(e.idx, "SCALAR", 5125, 34963), material: plain(e.rgb, `part ${i + 1}`) });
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

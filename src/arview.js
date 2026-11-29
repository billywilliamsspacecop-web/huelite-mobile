// HueLite's own AR viewer, for phones whose browser has WebXR (Android:
// Samsung Internet, Chrome). model-viewer's AR always starts a model a metre
// or more away and only slides it along the floor; here the print floats
// where you can see it, at its real size, and moves any way you like:
//   one finger drags it (up and down too) and a flick sends it gliding,
//   two fingers pinch it nearer or further and twist it round,
//   and the phone itself is your hand: walk into the print and it's bumped away.
// With the phone's depth sensing, real things in front of the print (your hand)
// hide it; with hit testing, it casts a soft shadow on the surface below.
// Phones can't see hands in web AR, so the phone stands in for them.
// iPhones keep model-viewer's Quick Look (Safari has no WebXR AR).

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** Can this browser run an immersive AR session? */
export async function canWebXRAR() {
  try { return !!navigator.xr && await navigator.xr.isSessionSupported("immersive-ar"); } catch { return false; }
}

const BUMP = 0.16;         // m: how close the phone gets before the print is pushed
const GLIDE = 1.8;         // 1/s: how fast a flicked print slows down
const SPIN_S = 14;         // s per turn

/**
 * Start AR now (call it straight from a tap: browsers need the user's gesture).
 * glb: the print as GLB bytes, standing up (face toward +z) - or, to browse
 * several prints, gallery: { count, index, load(i) -> Promise<{ glb, sizeM, name }> }
 * (‹ › buttons step through them; each is built when it's first shown).
 * angle: "stand" | "tilt" (leaning back 45 degrees) | "flat".
 * Resolves when AR has started; onEnd runs when it closes.
 */
export async function startWebXRAR({ glb = null, sizeM = 0.2, name = "", gallery = null, angle = "stand", spin = false, onEnd = () => {} }) {
  gallery ??= { count: 1, index: 0, load: async () => ({ glb, sizeM, name }) };
  const overlay = buildOverlay(gallery.count > 1);
  document.body.append(overlay.root);
  let session;
  try {
    // depth-sensing: things in front of the print (your hand) hide it; hit-test: find
    // the surface under it for its shadow. Both optional: phones without them still work.
    session = await navigator.xr.requestSession("immersive-ar", {
      optionalFeatures: ["dom-overlay", "depth-sensing", "hit-test"], domOverlay: { root: overlay.root },
      depthSensing: { usagePreference: ["cpu-optimized"], dataFormatPreference: ["luminance-alpha", "float32"] } });
  } catch (err) {
    overlay.root.remove();
    throw err;
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 50);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555560, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.4, 1, 0.6);
  scene.add(sun);

  // ---- your hand in front: the phone's depth map (metres to whatever the camera sees),
  // compared per pixel with the print's own distance; nearer real things hide it
  const occl = {
    uDepthTex: { value: null }, uUvT: { value: new THREE.Matrix4() },
    uRes: { value: new THREE.Vector2(1, 1) }, uDepthOn: { value: 0 },
  };
  let depthBuf = null, depthTex = null;
  const occlude = (root) => occludeWithDepth(root, occl);
  const readDepth = (frame, view) => {
    let info = null;
    try { info = frame.getDepthInformation?.(view); } catch { info = null; }
    if (!info || !info.data) { occl.uDepthOn.value = 0; return; }
    const { width: dw, height: dh, rawValueToMeters: k } = info;
    if (!depthBuf || depthBuf.length !== dw * dh) {
      depthBuf = new Float32Array(dw * dh);
      depthTex?.dispose();
      depthTex = new THREE.DataTexture(depthBuf, dw, dh, THREE.RedFormat, THREE.FloatType);
      depthTex.magFilter = depthTex.minFilter = THREE.NearestFilter;
      occl.uDepthTex.value = depthTex;
    }
    const src = session.depthDataFormat === "float32" ? new Float32Array(info.data) : new Uint16Array(info.data);
    for (let i = 0; i < depthBuf.length; i++) depthBuf[i] = src[i] * k;
    depthTex.needsUpdate = true;
    occl.uUvT.value.fromArray(info.normDepthBufferFromNormView.matrix);
    occl.uDepthOn.value = 1;
  };

  // ---- its shadow: a soft dark patch on the real surface under it (found by a hit test
  // straight down from the print), fainter the higher it floats
  const shadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, "rgba(0,0,0,0.85)"); gr.addColorStop(0.55, "rgba(0,0,0,0.45)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.visible = false;
  scene.add(shadow);
  let hitSrc = null, hitAt = null, hitBusy = false, floorY = null, hitTried = 0;
  const box = new THREE.Box3(), bsz = new THREE.Vector3();
  const aimHit = (t) => {
    // a fresh downward ray when the print has moved; at most twice a second
    if (hitBusy || !session.requestHitTestSource || t - hitTried < 500) return;
    if (hitAt && hitAt.distanceTo(holder.position) < 0.04) return;
    hitTried = t; hitBusy = true;
    const p = holder.position.clone();
    session.requestHitTestSource({ space: renderer.xr.getReferenceSpace(),
      offsetRay: new XRRay(new DOMPointReadOnly(p.x, p.y, p.z, 1), new DOMPointReadOnly(0, -1, 0, 0)) })
      .then((src) => { hitSrc?.cancel?.(); hitSrc = src; hitAt = p; })
      .catch(() => {}).finally(() => { hitBusy = false; });
  };
  const placeShadow = (frame, dt) => {
    if (hitSrc) {
      const res = frame.getHitTestResults(hitSrc);
      const pose = res[0]?.getPose(renderer.xr.getReferenceSpace());
      if (pose) { const y = pose.transform.position.y; floorY = floorY == null ? y : floorY + (y - floorY) * Math.min(1, dt * 6); }
    }
    if (floorY == null || !showing) { shadow.visible = false; return; }
    box.setFromObject(tilt); box.getSize(bsz);
    const gap = box.min.y - floorY;
    if (gap < -0.02) { shadow.visible = false; return; }      // it's sunk into the floor: no shadow
    shadow.visible = true;
    shadow.position.set((box.min.x + box.max.x) / 2, floorY + 0.002, (box.min.z + box.max.z) / 2);
    const spread = 1 + Math.min(1.5, gap * 1.2);              // higher: a softer, wider patch
    shadow.scale.set(Math.max(0.05, bsz.x) * 1.15 * spread, Math.max(0.05, bsz.z + 0.04) * 1.3 * spread, 1);
    shadow.material.opacity = 0.6 * Math.max(0.08, 1 - gap / 1.6);
  };

  // holder: where it is and which way it faces; tilt: standing up or lying flat
  const holder = new THREE.Group(), tilt = new THREE.Group();
  holder.add(tilt);
  holder.visible = false;
  scene.add(holder);
  const ANGLES = { stand: 0, tilt: -Math.PI / 4, flat: -Math.PI / 2 }, ORDER = ["stand", "tilt", "flat"];
  let pose = ANGLES[angle] != null ? angle : "stand", spinning = spin, turnBy = 0;
  tilt.rotation.x = ANGLES[pose];

  // the print(s): built on first show, kept, the next one made ready in the background
  const made = new Map();
  const parse = (bytes) => new Promise((res, rej) =>
    new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", (g) => res(g.scene), rej));
  const get = (i) => {
    if (!made.has(i)) made.set(i, gallery.load(i).then(async (m) => ({ ...m, obj: await parse(m.glb) })).catch((err) => {
      made.delete(i);
      throw err;
    }));
    return made.get(i);
  };
  let at = gallery.index, showing = null, swapSeq = 0;
  const show = async (i) => {
    const seq = ++swapSeq;
    at = (i + gallery.count) % gallery.count;
    overlay.title(gallery.count > 1 ? `loading ${at + 1} of ${gallery.count}…` : "loading…");
    try {
      const m = await get(at);
      if (seq !== swapSeq) return;
      if (showing) tilt.remove(showing);
      occlude(m.obj);
      tilt.add(m.obj);
      showing = m.obj;
      sizeM = m.sizeM || sizeM;
      overlay.title(gallery.count > 1 ? `${m.name || "untitled"} · ${at + 1} of ${gallery.count}` : (m.name || ""));
      if (gallery.count > 1) get((at + 1) % gallery.count).catch(() => {});   // the next one, ready
    } catch (err) {
      console.error("AR model", err);
      if (seq === swapSeq) overlay.title("couldn't build this one: try the next");
    }
  };
  show(at);

  const camPos = new THREE.Vector3(), camDir = new THREE.Vector3(), camQ = new THREE.Quaternion();
  const vel = new THREE.Vector3(), tmp = new THREE.Vector3();
  let placed = false, last = 0, fovY = 1;
  const xrCam = () => renderer.xr.getCamera();
  const readCamera = () => {
    const c = xrCam();
    c.getWorldPosition(camPos);
    c.getWorldDirection(camDir);
    c.getWorldQuaternion(camQ);
    const p = c.cameras?.[0]?.projectionMatrix?.elements;
    if (p && p[5]) fovY = 2 * Math.atan(1 / p[5]);
  };
  // in front of you, as close as fits it in about two thirds of the screen
  const startDist = () => Math.min(3, Math.max(0.35, (sizeM / 0.65) / (2 * Math.tan(fovY / 2))));
  const faceCamera = () => { holder.rotation.y = Math.atan2(camPos.x - holder.position.x, camPos.z - holder.position.z); };
  const bringHere = () => {
    readCamera();
    holder.position.copy(camPos).addScaledVector(camDir, startDist());
    vel.set(0, 0, 0);
    faceCamera();
  };

  // ---- touch: on the overlay (dom-overlay gives the page its own touches)
  const pts = new Map();
  let span0 = 0, ang0 = 0, lastMove = 0;
  const two = () => { const [a, b] = [...pts.values()]; return { span: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const surf = overlay.surface;
  surf.addEventListener("pointerdown", (e) => {
    try { surf.setPointerCapture(e.pointerId); } catch { /* fine */ }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) ({ span: span0, ang: ang0 } = two());
    vel.set(0, 0, 0);
    lastMove = performance.now();
  });
  surf.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId);
    if (!p || !placed) return;
    readCamera();
    if (pts.size === 1) {
      // drag in the screen's plane at the print's distance: right and up as you see them
      const dist = tmp.copy(holder.position).sub(camPos).length();
      const k = dist * 2 * Math.tan(fovY / 2) / innerHeight;
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camQ), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camQ);
      const move = right.multiplyScalar((e.clientX - p.x) * k).addScaledVector(up, -(e.clientY - p.y) * k);
      holder.position.add(move);
      const now = performance.now(), dt = Math.max(8, now - lastMove) / 1000;
      vel.lerp(move.divideScalar(dt), 0.5);          // for the flick
      lastMove = now;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) {
      const { span, ang } = two();
      // spread to bring it nearer, pinch to push it away
      const to = tmp.copy(holder.position).sub(camPos);
      const len = Math.min(5, Math.max(0.12, to.length() * (span0 / Math.max(1, span))));
      holder.position.copy(camPos).addScaledVector(to.normalize(), len);
      holder.rotation.y -= ang - ang0;
      span0 = span; ang0 = ang;
    }
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (performance.now() - lastMove > 90) vel.set(0, 0, 0);   // a held finger lifts without a flick
    if (pts.size === 2) ({ span: span0, ang: ang0 } = two());
  };
  surf.addEventListener("pointerup", up);
  surf.addEventListener("pointercancel", up);
  // taps on our overlay aren't taps on the world
  overlay.root.addEventListener("beforexrselect", (e) => e.preventDefault());

  overlay.on("spin", () => { spinning = !spinning; return spinning; });
  overlay.on("flip", () => { turnBy += Math.PI; });
  overlay.on("angle", () => { pose = ORDER[(ORDER.indexOf(pose) + 1) % ORDER.length]; overlay.angle(pose); });
  overlay.on("prev", () => { show(at - 1); });
  overlay.on("next", () => { show(at + 1); });
  overlay.on("here", () => bringHere());
  overlay.on("done", () => session.end().catch(() => {}));
  overlay.set("spin", spinning);
  overlay.angle(pose);

  // no overlay (a browser without dom-overlay): a tap brings it back in front
  session.addEventListener("select", () => { if (!session.domOverlayState) bringHere(); });

  renderer.setAnimationLoop((t, frame) => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    readCamera();
    if (!placed && camPos.lengthSq() + camDir.lengthSq() > 0) {
      bringHere();
      placed = true;
      holder.visible = true;
      overlay.hint();
    }
    if (placed && dt) {
      if (pts.size === 0) {
        holder.position.addScaledVector(vel, dt);
        vel.multiplyScalar(Math.exp(-GLIDE * dt));
      }
      // the phone bumps it: push it out of the phone's way, and keep some of the push
      const off = tmp.copy(holder.position).sub(camPos);
      const d = off.length();
      if (d < BUMP && d > 1e-4) {
        off.normalize();
        holder.position.copy(camPos).addScaledVector(off, BUMP);
        vel.addScaledVector(off, (BUMP - d) / dt * 0.6);
        overlay.buzz();
      }
      if (spinning) holder.rotation.y += dt * 2 * Math.PI / SPIN_S;
      if (turnBy) { const step = Math.sign(turnBy) * Math.min(Math.abs(turnBy), dt * Math.PI * 1.6); holder.rotation.y += step; turnBy -= step; }
      const goal = ANGLES[pose];
      tilt.rotation.x += (goal - tilt.rotation.x) * Math.min(1, dt * 8);
    }
    if (frame && placed) {
      const ref = renderer.xr.getReferenceSpace(), vp = frame.getViewerPose(ref);
      const view = vp?.views?.[0];
      if (view) {
        readDepth(frame, view);
        const v = xrCam().cameras?.[0]?.viewport;
        if (v) occl.uRes.value.set(v.z, v.w);
      }
      aimHit(t);
      placeShadow(frame, dt);
    }
    renderer.render(scene, camera);
  });

  session.addEventListener("end", () => {
    renderer.setAnimationLoop(null);
    hitSrc?.cancel?.();
    depthTex?.dispose();
    renderer.dispose();
    overlay.root.remove();
    onEnd();
  });
  await renderer.xr.setSession(session);
  return session;
}

/** Make a model's materials hide wherever the depth map (occl.uDepthTex, metres)
 *  says something real is nearer than the model: occl holds the shared
 *  uniforms uDepthTex, uUvT (normalized view -> depth buffer), uRes, uDepthOn. */
export function occludeWithDepth(root, occl) {
  root.traverse((o) => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      if (m.userData.occl) continue;
      m.userData.occl = true;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, occl);
        sh.fragmentShader = "uniform sampler2D uDepthTex;\nuniform mat4 uUvT;\nuniform vec2 uRes;\nuniform float uDepthOn;\n" +
          sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
  if (uDepthOn > 0.5) {
    vec2 uv = gl_FragCoord.xy / uRes;
    uv.y = 1.0 - uv.y;                                     // normalized view: origin top left
    vec2 duv = (uUvT * vec4(uv, 0.0, 1.0)).xy;
    float real = texture2D(uDepthTex, duv).r;
    float virt = vViewPosition.z;                        // three keeps -mvPosition: the distance in front
    if (real > 0.05 && duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) {
      // a soft, speckled edge: the depth map is coarse
      float occ = smoothstep(-0.015, 0.03, virt - real);
      float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      if (occ > n) discard;
    }
  }`);
      };
      m.needsUpdate = true;
    }
  });
}

/** The on-screen controls over the camera view. */
function buildOverlay(browse = false) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const root = el("div", "xr-ui");
  const surface = el("div", "xr-surface");
  const hint = el("p", "xr-hint", "finding your room… move the phone a little");
  const title = el("p", "xr-title", "");
  const bar = el("div", "xr-bar");
  const btns = {};
  const list = [["spin", "↻ spin"], ["flip", "⇅ flip"], ["angle", "▯ standing"], ["here", "◎ bring here"], ["done", "✕ done"]];
  if (browse) list.unshift(["prev", "‹ prev"]), list.splice(list.length - 1, 0, ["next", "next ›"]);
  for (const [k, label] of list) {
    const b = el("button", `xr-btn xr-${k}`, label);
    b.type = "button";
    btns[k] = b;
    bar.append(b);
  }
  root.append(surface, hint, title, bar);
  const handlers = {};
  for (const [k, b] of Object.entries(btns)) {
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = handlers[k]?.();
      if (typeof r === "boolean") set(k, r);
    });
  }
  function set(k, on) { btns[k].classList.toggle("on", !!on); }
  let buzzed = 0;
  return {
    root, surface,
    on: (k, fn) => { handlers[k] = fn; },
    set,
    title(t) { title.textContent = t; title.hidden = !t; },
    angle(p) { btns.angle.textContent = { stand: "▯ standing", tilt: "◸ 45°", flat: "▭ flat" }[p]; },
    hint() {
      hint.textContent = "drag to move it (up and down too) · flick it to send it gliding · pinch to push it away or bring it closer · twist to turn · walk into it to bump it";
      setTimeout(() => hint.classList.add("fade"), 7000);
    },
    buzz() {
      const now = performance.now();
      if (now - buzzed > 400) { buzzed = now; try { navigator.vibrate?.(15); } catch { /* no vibration */ } }
    },
  };
}

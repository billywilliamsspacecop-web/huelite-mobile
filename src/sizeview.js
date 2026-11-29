// The Size stage's read-outs: a print's size in inches and centimetres, and a
// to-scale drawing of it next to everyday things. Our own simple drawings of
// each object (no photos or logos); sizes are the common published ones.

const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, String(v));
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
};

/** Everyday things, front-on, in mm (w x h). */
export const OBJECTS = [
  { key: "phone", name: "iPhone", w: 71.6, h: 147.6, note: "a 6.1-inch iPhone" },
  { key: "brick", name: "brick (top)", w: 194, h: 92, note: "the top of a standard US brick (7 5/8 × 3 5/8 in), with its three holes" },
  { key: "can", name: "soda can", w: 66, h: 122, note: "a 12 oz can" },
  { key: "card", name: "credit card", w: 85.6, h: 54, note: "a bank card" },
  { key: "bill", name: "dollar bill", w: 156, h: 66.3, note: "a US bill" },
  { key: "paper", name: "letter paper", w: 216, h: 279, note: "8 1/2 × 11 in" },
  { key: "door", name: "door", w: 813, h: 2032, note: "an interior door (32 × 80 in)" },
];

const MM_PER_IN = 25.4;

/** mm as inches to the nearest 1/16, like a tape measure: 7 7/8″. */
export function inches(mm) {
  const sixteenths = Math.round(mm / MM_PER_IN * 16);
  const whole = Math.floor(sixteenths / 16);
  let n = sixteenths % 16, d = 16;
  while (n && n % 2 === 0) { n /= 2; d /= 2; }
  if (!n) return `${whole}″`;
  return whole ? `${whole} ${n}/${d}″` : `${n}/${d}″`;
}

/** Feet and inches past 2 ft: 3′ 3 3/8″. */
export function feetInches(mm) {
  const totalIn = mm / MM_PER_IN;
  if (totalIn < 24) return inches(mm);
  const ft = Math.floor(totalIn / 12);
  return `${ft}′ ${inches(mm - ft * 12 * MM_PER_IN)}`;
}

/** Short comparisons: "about 1.4 iPhones tall", "covers 3 brick tops". */
export function facts(p) {
  const out = [];
  const nice = (v) => (v >= 10 ? v.toFixed(0) : v >= 2 ? v.toFixed(1).replace(/\.0$/, "") : v.toFixed(2).replace(/0$/, ""));
  const phone = OBJECTS[0], brick = OBJECTS[1], can = OBJECTS[2], door = OBJECTS[6];
  if (p.h < 2.5 * door.h) {
    out.push(`as tall as ${nice(p.h / phone.h)} iPhones stood on end, and ${nice(p.w / phone.w)} iPhones wide`);
    out.push(`${nice(p.h / can.h)} soda cans tall`);
  }
  const bricks = (p.w * p.h) / (brick.w * brick.h);
  out.push(bricks < 1 ? `${Math.round(bricks * 100)}% of a brick's top` : `covers the tops of about ${nice(bricks)} bricks`);
  if (p.w > 500 || p.h > 500) out.push(`${nice(p.h / door.h * 100)}% of a door's height`);
  return out;
}

/** The print (its front picture) beside one or more objects, to scale. */
export function comparisonSvg(print, objects, { image = null, round = 3 } = {}) {
  const gap = Math.max(14, Math.max(print.w, ...objects.map((o) => o.w)) * 0.08);
  const items = [{ kind: "print", w: print.w, h: print.h }, ...objects.map((o) => ({ kind: o.key, w: o.w, h: o.h, o }))];
  const tallest = Math.max(...items.map((i) => i.h));
  const label = tallest * 0.085;
  let x = 0;
  const g = el("g");
  for (const it of items) {
    const y = tallest - it.h;
    g.append(drawItem(it, x, y, { image, round, stroke: tallest / 300 }));
    const t1 = el("text", { x: x + it.w / 2, y: tallest + label * 1.15, "text-anchor": "middle", "font-size": label * 0.8, class: "cmp-name" },
      it.kind === "print" ? "your print" : it.o.name);
    const t2 = el("text", { x: x + it.w / 2, y: tallest + label * 2.15, "text-anchor": "middle", "font-size": label * 0.7, class: "cmp-size" },
      `${inches(it.w)} × ${inches(it.h)}`);
    g.append(t1, t2);
    x += it.w + gap;
  }
  const W = x - gap, H = tallest + label * 2.6;
  return el("svg", { viewBox: `${-W * 0.02} ${-tallest * 0.04} ${W * 1.04} ${H + tallest * 0.04}`, class: "cmp-svg", role: "img",
    "aria-label": `your print next to ${objects.map((o) => o.name).join(", ")}` }, g);
}

function drawItem(it, x, y, { image, round, stroke }) {
  const { w, h } = it;
  const r = (k) => Math.min(w, h) * k;
  switch (it.kind) {
    case "print": {
      const id = `cp${Math.random().toString(36).slice(2, 8)}`;
      return el("g", {},
        el("clipPath", { id }, el("rect", { x, y, width: w, height: h, rx: round, ry: round })),
        image ? el("image", { href: image, x, y, width: w, height: h, preserveAspectRatio: "none", "clip-path": `url(#${id})` })
              : el("rect", { x, y, width: w, height: h, rx: round, fill: "#555" }),
        el("rect", { x, y, width: w, height: h, rx: round, fill: "none", stroke: "var(--accent)", "stroke-width": stroke * 2 }));
    }
    case "phone": return el("g", {},
      el("rect", { x, y, width: w, height: h, rx: r(0.17), fill: "#2b2b2e", stroke: "#8a8a90", "stroke-width": stroke }),
      el("rect", { x: x + w * 0.05, y: y + w * 0.05, width: w * 0.9, height: h - w * 0.1, rx: r(0.13), fill: "#14161c" }),
      el("rect", { x: x + w * 0.36, y: y + w * 0.09, width: w * 0.28, height: w * 0.09, rx: w * 0.045, fill: "#000" }));
    case "brick": return el("g", {},
      // seen from above: the top face with its three cores (about 1 1/4 in across)
      el("rect", { x, y, width: w, height: h, rx: r(0.04), fill: "#a4432f", stroke: "#6e2a1d", "stroke-width": stroke }),
      el("rect", { x: x + w * 0.02, y: y + h * 0.05, width: w * 0.96, height: h * 0.9, rx: r(0.03), fill: "#b44e37" }),
      ...[0.2, 0.5, 0.8].flatMap((k) => [
        el("circle", { cx: x + w * k, cy: y + h / 2, r: 16, fill: "#3a1610", stroke: "#6e2a1d", "stroke-width": stroke }),
        el("circle", { cx: x + w * k + 2.5, cy: y + h / 2 + 2.5, r: 12, fill: "#1f0b07" })]));
    case "can": return el("g", {},
      el("rect", { x, y: y + h * 0.04, width: w, height: h * 0.92, rx: r(0.08), fill: "#c8ccd0", stroke: "#7f858b", "stroke-width": stroke }),
      el("rect", { x, y: y + h * 0.2, width: w, height: h * 0.6, fill: "#c0392b" }),
      el("ellipse", { cx: x + w / 2, cy: y + h * 0.05, rx: w * 0.42, ry: h * 0.04, fill: "#dfe2e5", stroke: "#7f858b", "stroke-width": stroke }));
    case "card": return el("g", {},
      el("rect", { x, y, width: w, height: h, rx: r(0.06), fill: "#2c5d8f", stroke: "#173a5c", "stroke-width": stroke }),
      el("rect", { x: x + w * 0.1, y: y + h * 0.35, width: w * 0.16, height: h * 0.2, rx: r(0.02), fill: "#d8b85a" }));
    case "bill": return el("g", {},
      el("rect", { x, y, width: w, height: h, fill: "#cfdcc4", stroke: "#5f7a52", "stroke-width": stroke }),
      el("ellipse", { cx: x + w / 2, cy: y + h / 2, rx: h * 0.32, ry: h * 0.38, fill: "none", stroke: "#5f7a52", "stroke-width": stroke * 2 }));
    case "paper": return el("g", {},
      el("rect", { x, y, width: w, height: h, fill: "#f2f2ec", stroke: "#a9a9a1", "stroke-width": stroke }),
      ...[0.2, 0.3, 0.4, 0.5, 0.6].map((k) => el("rect", { x: x + w * 0.12, y: y + h * k, width: w * 0.76, height: h * 0.012, fill: "#c9c9c1" })));
    case "door": return el("g", {},
      el("rect", { x, y, width: w, height: h, fill: "#8a6340", stroke: "#4f371f", "stroke-width": stroke * 2 }),
      el("rect", { x: x + w * 0.12, y: y + h * 0.06, width: w * 0.76, height: h * 0.36, fill: "none", stroke: "#5f4429", "stroke-width": stroke * 2 }),
      el("rect", { x: x + w * 0.12, y: y + h * 0.5, width: w * 0.76, height: h * 0.44, fill: "none", stroke: "#5f4429", "stroke-width": stroke * 2 }),
      el("circle", { cx: x + w * 0.86, cy: y + h * 0.5, r: w * 0.035, fill: "#d8c27a" }));
    default: return el("g");
  }
}

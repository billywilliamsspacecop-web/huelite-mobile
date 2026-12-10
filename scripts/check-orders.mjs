// node scripts/check-orders.mjs: order → project settings, the part of orders.js with branches
import assert from "node:assert/strict";
import { projectSetup, backWords } from "../src/orders.js";
const order = { number: "1005", name: "Alex Schultz", items: [
  { size: "brick", dims: "75 × 115 mm", back: "sealife", back_name: "Sea Life" },
  { size: "200", dims: "160 × 200 mm", back: "pick", back_name: "We pick" },
  { size: "keepsake", dims: "150 × 150 mm", back: "topo", back_name: "Topography" }] };
let s = projectSetup(order, order.items[0], 3000, 4000);
assert.deepEqual(s.prep, { preset: "brick", physical_width_mm: 75 });
assert.deepEqual(s.back, { pattern: "design", design: "octopus" });
assert.equal(s.name, "Alex Schultz"); assert.equal(s.folder, "Orders/#1005 Alex Schultz");
s = projectSetup(order, order.items[1], 2400, 3000);
assert.deepEqual(s.prep, { preset: "custom", physical_width_mm: 160, crop: [0, 0, 2400, 3000] });
assert.equal(s.back.pattern, "topo"); assert.match(backWords(order.items[1]), /you choose/);
s = projectSetup(order, order.items[2], 3000, 3000);
assert.equal(s.prep.preset, "block"); assert.equal(s.back.pattern, "topo");
console.log("orders ok");

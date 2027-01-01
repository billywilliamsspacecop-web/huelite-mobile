// the style kit in Prep (2027-01-01): saved settings are tidied, and the app's list matches the kit's
import fs from "node:fs";
import vm from "node:vm";
import { cleanStyle, copySettings, defaultData, sanitizeProject, STYLE_NAMES } from "../src/state.js";
let fails = 0, runs = 0; const ok = (c, m) => { runs++; if (!c) { fails++; console.log("FAIL", m); } };

const box = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL("../src/engine/print-styles.js", import.meta.url), "utf8"), box);
ok(box.window.PrintStyles.names.join() === STYLE_NAMES.join(), "state.js lists the kit's styles, in order");
ok(STYLE_NAMES.length === 17, "17 styles");

ok(cleanStyle(undefined).name === "" && cleanStyle(undefined).detail === 1, "older projects: no style");
const bad = cleanStyle({ name: "constructor", ink: "url(x)", detail: 99, invert: "yes" });
ok(bad.name === "" && bad.ink === "" && bad.detail === 2 && bad.invert === false, "junk from a zip is dropped");

const d = defaultData("a");
ok(sanitizeProject(d).prep.style.name === "", "a new project starts plain");
d.prep.style = { name: "knit", ink: "green", detail: 1.5, invert: true };
const back = sanitizeProject(JSON.parse(JSON.stringify(d))).prep.style;
ok(back.name === "knit" && back.ink === "green" && back.detail === 1.5 && back.invert, "a style survives saving");
ok(copySettings(d, defaultData("b")).prep.style.name === "knit", "copied with the other settings");

console.log(`${runs - fails}/${runs} checks passed`);
process.exit(fails ? 1 : 0);

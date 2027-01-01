// The style kit on a photo: Prep's last step, after the crop and the painting adjustments.
// print-styles.js is Print-Brick's own kit, copied unchanged from printbricks-site-starter
// (brand/styles/print-styles.js); to update it, copy the new file over. It sets window.PrintStyles.
import "./print-styles.js";
import { STYLE_NAMES } from "../state.js";

const kit = () => globalThis.PrintStyles;
export const STYLES = STYLE_NAMES.map((key) => ({ key, ...kit().STYLES[key] }));
export const styleLabel = (key) => kit().STYLES[key]?.label || "";
export const INKS = ["ink", "cobalt", "green"].map((key) => ({ key, hex: kit().COLORS[key] }));

/** img (ImageData-like) as a canvas; where `mask` is 0 it is see-through, so the kit draws it as a cut-out. */
function sourceCanvas(img, mask) {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const px = new Uint8ClampedArray(img.data);
  for (let i = 0; i < img.width * img.height; i++) px[i * 4 + 3] = mask && !mask[i] ? 0 : 255;
  c.getContext("2d").putImageData(new ImageData(px, img.width, img.height), 0, 0);
  return c;
}

const options = (style) => ({ detail: style.detail || 1, invert: !!style.invert, ...(style.ink ? { ink: style.ink } : {}) });

/** The styled picture at the same size, as ImageData. The same input and size always gives the same picture. */
export function applyStyle(img, style, mask = null) {
  const { width, height } = img;
  const c = kit().render(style.name, sourceCanvas(img, mask), { width, height, ...options(style) });
  return c.getContext("2d").getImageData(0, 0, width, height);
}

/** Small square samples of every style on this picture. Bigger marks than the real thing, so they read at thumb size. */
export function thumbMaker(img, mask = null) {
  const src = sourceCanvas(img, mask);
  return (style, size) => kit().render(style.name, src, { width: size, height: size, ...options(style), detail: 0.55 });
}

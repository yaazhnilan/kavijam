import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

type Rgb = [number, number, number];
const hex = (h: string): Rgb => {
  const s = h.length === 4 ? h.replace(/[0-9a-f]/gi, "$&$&") : h;
  return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as Rgb;
};
/** `top` at `alpha` painted over `under`. */
const over = (top: Rgb, alpha: number, under: Rgb) => top.map((c, i) => c * alpha + under[i] * (1 - alpha)) as Rgb;
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The body of the first rule that starts with `start`, after `from`. */
function block(start: string, from = 0) {
  const at = css.indexOf(start, from);
  if (at < 0) throw new Error(`No "${start}" in globals.css`);
  let depth = 0;
  for (let i = css.indexOf("{", at); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(css.indexOf("{", at) + 1, i);
  }
  throw new Error(`"${start}" never closes`);
}
const colours = (body: string) => Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6})\b/gi)].map((m) => [m[1], m[2]]));

const light = colours(block(":root {"));
const dark = { ...light, ...colours(block("@media (prefers-color-scheme: dark)")) };
const darkPaper = colours(block("@media (prefers-color-scheme: dark)", css.indexOf('[data-theme="dusk"]')));
const more = block("@media (prefers-contrast: more)");
const moreLight = colours(block(":root {", css.indexOf("@media (prefers-contrast: more)")));
const moreDark = colours(more.slice(more.indexOf("@media (prefers-color-scheme: dark)")));

const looks: [string, Record<string, string>][] = [];
for (const theme of ["classic", "dusk", "forest", "rose"]) {
  const own = theme === "classic" ? {} : colours(block(`[data-theme="${theme}"] {`));
  const inDark = theme === "classic" ? {} : { ...own, ...darkPaper };
  looks.push([`${theme}, light`, { ...light, ...own }], [`${theme}, dark`, { ...dark, ...inDark }]);
  looks.push([`${theme}, light, more contrast`, { ...light, ...own, ...moreLight }], [`${theme}, dark, more contrast`, { ...dark, ...inDark, ...moreDark }]);
}

const dotMix = +css.match(/\.poet-dot \{[^}]*var\(--t\) (\d+)%, var\(--ink\)/)![1] / 100;

describe.each(looks)("text in the %s look", (name, c) => {
  const atLeast = name.includes("more contrast") ? 7 : 4.5;

  it.each(["ink", "ink-soft", "muted"])("%s reads on every background", (text) => {
    for (const under of ["paper", "paper-2", "card"]) expect(contrast(hex(c[text]), hex(c[under])), `${text} on ${under}`).toBeGreaterThanOrEqual(atLeast);
  });

  it.each(["danger", "ok", "marigold-ink"])("%s reads on every background", (text) => {
    for (const under of ["paper", "paper-2", "card"]) expect(contrast(hex(c[text]), hex(c[under])), `${text} on ${under}`).toBeGreaterThanOrEqual(4.5);
  });

  it("warnings read on their own tint", () => {
    expect(contrast(hex(c.danger), over(hex(c.danger), 0.1, hex(c.paper)))).toBeGreaterThanOrEqual(4.5);
  });

  it("reads on buttons, badges and poets' initials", () => {
    expect(contrast(hex(c["on-marigold"]), hex(c.marigold)), "on-marigold on marigold").toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex(c.paper), hex(c.ink)), "paper on ink").toBeGreaterThanOrEqual(4.5);
    for (let i = 1; i <= 6; i++) {
      const tint = hex(c[`tint-${i}`]);
      expect(contrast(hex(c["on-tint"]), tint), `on-tint on tint-${i}`).toBeGreaterThanOrEqual(4.5);
      for (const under of ["paper", "card"]) expect(contrast(over(tint, dotMix, hex(c.ink)), over(tint, 0.14, hex(c[under]))), `initial ${i} on ${under}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it("text over a photo reads even when the photo is white", () => {
  const veil = css.match(/\.photo-bg::after[^}]*linear-gradient\(180deg, rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/)!;
  const back = over([+veil[1], +veil[2], +veil[3]], +veil[4], [255, 255, 255]);
  const white: Rgb = [255, 255, 255];
  const soft = +css.match(/\.poem-photo \.text-muted[^}]*rgb\(255 255 255 \/ ([\d.]+)\)/)![1];
  expect(contrast(over(white, soft, back), back)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(hex(css.match(/\.poem-photo \.text-ok \{ color: (#\w+)/)![1]), back)).toBeGreaterThanOrEqual(4.5);
});

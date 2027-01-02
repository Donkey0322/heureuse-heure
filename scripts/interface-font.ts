import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

import type { Plugin } from "vite";

const ID = "virtual:interface-font.css";
const TEXTS = fileURLToPath(new URL("../src/app/texts/zh.ts", import.meta.url));

type Range = { from: number; to: number };

const rangesOf = (list: string): Range[] =>
  list.split(",").map((item) => {
    const [from, to = from] = item
      .trim()
      .slice("U+".length)
      .split("-")
      .map((digits) => parseInt(digits, 16));
    return { from: from!, to: to! };
  });

/**
 * The font comes in files of common characters, and the interface alone would
 * need over 1.5 MB of them. This puts just its own characters in one style
 * sheet. What people type themselves still comes from the whole font.
 */
async function interfaceFont() {
  const source = createRequire(import.meta.url).resolve(
    "@fontsource-variable/chiron-goround-tc/index.css"
  );
  const characters = Array.from(
    new Set(readFileSync(TEXTS, "utf8").replace(/[\0-\u2fff]/g, ""))
  );
  const faces = readFileSync(source, "utf8").matchAll(
    /url\((\S+?)\)[^}]*?unicode-range: ([^;]+);/g
  );
  const styles: string[] = [];
  for (const [, file, list] of faces) {
    const ranges = rangesOf(list!);
    const own = characters.filter((character) => {
      const code = character.codePointAt(0)!;
      return ranges.some(({ from, to }) => code >= from && code <= to);
    });
    if (own.length === 0) continue;
    const font = await subsetFont(
      readFileSync(join(dirname(source), file!)),
      own.join(""),
      { targetFormat: "woff2" }
    );
    styles.push(`@font-face {
  font-family: "Interface TC";
  font-weight: 200 900;
  src: url(data:font/woff2;base64,${font.toString("base64")}) format("woff2");
  unicode-range: ${own.map((each) => `U+${each.codePointAt(0)!.toString(16)}`).join(", ")};
}`);
  }
  return styles.join("\n");
}

/** Makes the style sheet `virtual:interface-font.css`. */
export const interfaceFontPlugin = (): Plugin => ({
  name: "interface-font",
  resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
  load(id) {
    if (id !== `\0${ID}`) return undefined;
    this.addWatchFile(TEXTS);
    return interfaceFont();
  },
});

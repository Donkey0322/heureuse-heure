// Fails when a production build contains fixture prompts or images that nobody
// reviewed. Usage: node scripts/check-bundle.mjs [dist directory]
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = process.argv[2] ?? join(root, "dist");
const IMAGE = /\.(jpe?g|png|webp|gif|avif|heic)$/i;
const TEXT = /\.(html|js|mjs|css|json|map|svg|txt|webmanifest)$/i;

const listFiles = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));

// macOS may store names decomposed, so compare everything in NFC.
const nfc = (text) => text.normalize("NFC");

const { submissions } = JSON.parse(
  readFileSync(join(root, "tests/fixtures/fishbowl-prompts.json"), "utf8")
);
const forbidden = new Set(submissions.map((s) => nfc(s.text)));

const files = listFiles(dist);
if (!files.some((f) => basename(f) === "index.html")) {
  console.error(`No index.html in ${dist}. Run the build first.`);
  process.exit(1);
}

// Only these reviewed illustrations may ship as raster assets.
const artwork = new Map([
  [
    "scenes.webp",
    "dedfce5766380b0f7b5129df53e0a0915f9c7d7403f2ccb47e7d74bb48ef3642",
  ],
  [
    "puzzled.webp",
    "4a6798fe043ad591f1d265f14ff8a88476701b79e1f86ad54e22e40d993190ec",
  ],
  [
    "friends.webp",
    "fa0084dba5797351507629685863088bafb5fae27910e4e60f4ff4ef320a8a4d",
  ],
  [
    "cheer.webp",
    "997816d28412960f9ec1304fcbda990305dcc33a3aa6890be1ff4bd447dd085c",
  ],
  [
    "covers.webp",
    "7cc96e9b382b18475ddde499ebdd65d2c585627cdab23bd99852521c4c7c3901",
  ],
  [
    "rule-icons.webp",
    "8a5f4f236b40131e3ad84d669431008c5a80e0afdb5742273cb89ff090317cda",
  ],
  [
    "team-icons.webp",
    "60ea30186064c73f010f0a2c6ae556711a87f065ac3fb6f7951f4fa3c3674468",
  ],
  [
    "swimming-fish.webp",
    "8b5e50c0e136f89aa1e37bc3cf1ddc91177912ec598db299e6a1bf6a438cb731",
  ],
  [
    "tidying-up.webp",
    "8f5d3c241655a1f911b354587d3c3ce87198bbbf9bd73922782af9628b7536e4",
  ],
  [
    "wordmark.webp",
    "c23a206ea39de09a374f3b15f9ed32056de1af751debd024ab3cb7abb816a7fa",
  ],
  [
    "leave.webp",
    "de51bfff7a680f2fd7e0fd2cc18da1757878ec97c31074725b45e904395ec10c",
  ],
  [
    "preview.jpg",
    "da0420220a6828a114cff3c5fff68675b0aa3aed8402b6fa5a10d361af0a7a34",
  ],
  [
    "wordmark-zh.webp",
    "df7ec57c6f9d37988c8f64fd1e1986c277cab0e87a6f234c6e2addfbe6c14f23",
  ],
  [
    "preview-zh.jpg",
    "caa07d14d8376ce74192c109726529576fc96da40ea2c77d183e264a91e03eef",
  ],
]);
const problems = [];
for (const file of files) {
  const name = nfc(relative(dist, file));
  if (IMAGE.test(name)) {
    const digest = createHash("sha256")
      .update(readFileSync(file))
      .digest("hex");
    if (artwork.get(name) !== digest) problems.push(`${name}: image file`);
  }
  let content = name;
  if (TEXT.test(name)) {
    const text = readFileSync(file, "utf8");
    content += `\n${nfc(text)}`;
    if (/data:image\/(?!svg)/.test(text))
      problems.push(`${name}: inlined image`);
  }
  for (const prompt of forbidden) {
    if (
      content.includes(prompt) ||
      content.includes(encodeURIComponent(prompt))
    )
      problems.push(`${name}: contains "${prompt}"`);
  }
}

if (problems.length > 0) {
  console.error(`Bundle check failed:\n${problems.slice(0, 20).join("\n")}`);
  if (problems.length > 20) console.error(`and ${problems.length - 20} more`);
  process.exit(1);
}
console.log(
  `Bundle check passed: ${files.length} files and ${forbidden.size} prompts checked.`
);

// Fails when a production build contains local photos, their filename hints or
// fixture prompts. Usage: node scripts/check-bundle.mjs [dist directory]
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = process.argv[2] ?? join(root, "dist");
const PHOTO = /\.(jpe?g|png|webp|gif|avif|heic)$/i;
const TEXT = /\.(html|js|mjs|css|json|map|svg|txt|webmanifest)$/i;

const listFiles = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));

// macOS may store names decomposed, so compare everything in NFC.
const nfc = (text) => text.normalize("NFC");

const photos = listFiles(join(root, "src/app/assets")).filter((f) => PHOTO.test(f));
const { submissions } = JSON.parse(
  readFileSync(join(root, "tests/fixtures/fishbowl-prompts.json"), "utf8")
);
const forbidden = new Set([
  ...photos.map((f) => nfc(basename(f, extname(f)))),
  ...submissions.flatMap((s) => [nfc(s.place), nfc(s.action)]),
]);

const files = listFiles(dist);
if (!files.some((f) => basename(f) === "index.html")) {
  console.error(`No index.html in ${dist}. Run the build first.`);
  process.exit(1);
}

const problems = [];
for (const file of files) {
  const name = nfc(relative(dist, file));
  if (PHOTO.test(name)) problems.push(`${name}: image file`);
  let content = name;
  if (TEXT.test(name)) {
    const text = readFileSync(file, "utf8");
    content += `\n${nfc(text)}`;
    if (/data:image\/(?!svg)/.test(text)) problems.push(`${name}: inlined image`);
  }
  for (const hint of forbidden) {
    if (content.includes(hint) || content.includes(encodeURIComponent(hint)))
      problems.push(`${name}: contains "${hint}"`);
  }
}

if (problems.length > 0) {
  console.error(`Bundle check failed:\n${problems.slice(0, 20).join("\n")}`);
  if (problems.length > 20) console.error(`and ${problems.length - 20} more`);
  process.exit(1);
}
console.log(
  `Bundle check passed: ${files.length} files, ${photos.length} local photos and ${forbidden.size} hints checked.`
);

/**
 * Prepares a release from the commits that are on main but not in production.
 *
 *   node scripts/release.ts prepare  Writes the version and the changelog and
 *                                    commits them. Prints the commit and tag.
 *   node scripts/release.ts notes    Prints the latest changelog entry.
 *
 * Everything is worked out from the production branch. Running it again before
 * a release ships therefore replaces that release instead of adding another.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const PRODUCTION = "origin/production";
const REPOSITORY = "https://github.com/Donkey0322/heureuse-heure";
/** Commit types that users or operators notice, in the changelog's order. */
const SECTIONS = {
  feat: "Features",
  fix: "Fixes",
  perf: "Performance",
  revert: "Reverts",
  ci: "Delivery",
};

type Change = {
  sha: string;
  type: keyof typeof SECTIONS;
  summary: string;
  breaking: boolean;
};

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();

const versionIn = (json: string) =>
  (JSON.parse(json) as { version: string }).version;

function changesIn(range: string): Change[] {
  return git("log", "--no-merges", "--format=%H%x1f%B%x1e", range)
    .split("\x1e")
    .flatMap((entry) => {
      const [sha, message = ""] = entry.trim().split("\x1f");
      const title = /^(\w+)(?:\([^)]*\))?(!)?: (.+)/.exec(message);
      const type = title?.[1] ?? "";
      const breaking =
        Boolean(title?.[2]) || /^BREAKING[ -]CHANGE: /m.test(message);
      if (!sha || !title || (!Object.hasOwn(SECTIONS, type) && !breaking))
        return [];
      return {
        sha,
        type: Object.hasOwn(SECTIONS, type) ? (type as Change["type"]) : "feat",
        summary: title[3]!,
        breaking,
      };
    });
}

function nextVersion(current: string, changes: Change[]) {
  const [major = 0, minor = 0, patch = 0] = current.split(".").map(Number);
  if (major === 0) return "1.0.0";
  if (changes.some((change) => change.breaking)) return `${major + 1}.0.0`;
  if (changes.some((change) => change.type === "feat"))
    return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function entryFor(version: string, changes: Change[]) {
  const day = new Date().toISOString().slice(0, 10);
  const lines = [`## ${version} (${day})`];
  for (const [type, heading] of Object.entries(SECTIONS)) {
    const matching = changes.filter((change) => change.type === type);
    if (matching.length === 0) continue;
    lines.push("", `### ${heading}`, "");
    for (const { sha, summary, breaking } of matching) {
      const link = `[${sha.slice(0, 7)}](${REPOSITORY}/commit/${sha})`;
      lines.push(`- ${breaking ? "**Breaking:** " : ""}${summary} (${link})`);
    }
  }
  return lines.join("\n");
}

function prepare() {
  const released = versionIn(git("show", `${PRODUCTION}:package.json`));
  // Nothing has shipped yet, so production's own history counts as new.
  const first = released === "0.0.0";
  const changes = changesIn(first ? "HEAD" : `${PRODUCTION}..HEAD`);
  if (changes.length === 0) return null;

  const version = nextVersion(released, changes);
  const title = `chore: release v${version}`;
  if (git("log", "-1", "--format=%s") !== title) {
    const metadata = readFileSync("package.json", "utf8");
    writeFileSync(
      "package.json",
      metadata.replace(/^( {2}"version": )"[^"]*"/m, `$1"${version}"`)
    );
    if (versionIn(readFileSync("package.json", "utf8")) !== version) {
      throw new Error("Could not write the version to package.json.");
    }
    const older = first ? "" : git("show", `${PRODUCTION}:CHANGELOG.md`);
    const history = older.replace(/^# Changelog\s*/, "");
    writeFileSync(
      "CHANGELOG.md",
      `${["# Changelog", entryFor(version, changes), history].filter(Boolean).join("\n\n")}\n`
    );
    git("add", "package.json", "CHANGELOG.md");
    git("commit", "--quiet", "--message", title);
  }
  return { source: git("rev-parse", "HEAD"), tag: `v${version}` };
}

function notes() {
  const changelog = existsSync("CHANGELOG.md")
    ? readFileSync("CHANGELOG.md", "utf8")
    : "";
  const latest = changelog.split(/^## .+$/m)[1]?.trim();
  if (!latest) throw new Error("CHANGELOG.md has no entry.");
  return latest;
}

const command = process.argv[2];
if (command === "prepare") {
  const release = prepare();
  // In the format of GITHUB_OUTPUT.
  if (release) console.log(`source=${release.source}\ntag=${release.tag}`);
  else console.error("Nothing on main needs a release.");
} else if (command === "notes") {
  console.log(notes());
} else {
  console.error("Usage: node scripts/release.ts prepare|notes");
  process.exit(1);
}

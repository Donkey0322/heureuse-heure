import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

const script = resolve("scripts/release.ts");
let folder: string;

const run = (command: string, ...args: string[]) =>
  execFileSync(command, args, {
    cwd: folder,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  }).trim();
const commit = (message: string) =>
  run("git", "commit", "--quiet", "--allow-empty", "-m", message);
const prepare = () => run(process.execPath, script, "prepare");
const changelog = () => readFileSync(join(folder, "CHANGELOG.md"), "utf8");
/** Merges main into production, as merging the release PR does. */
function ship() {
  run("git", "checkout", "--quiet", "production");
  run("git", "merge", "--quiet", "--no-ff", "-m", "Release", "main");
  run("git", "update-ref", "refs/remotes/origin/production", "production");
  run("git", "checkout", "--quiet", "main");
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "release-"));
  run("git", "init", "--quiet", "--initial-branch=main");
  writeFileSync(
    join(folder, "package.json"),
    '{\n  "name": "game",\n  "version": "0.0.0",\n  "private": true\n}\n'
  );
  run("git", "add", ".");
  commit("feat: open rooms");
  run("git", "branch", "production");
  run("git", "update-ref", "refs/remotes/origin/production", "production");
});
afterEach(() => rmSync(folder, { recursive: true }));

it("releases 1.0.0 first and then follows the commit types", () => {
  expect(prepare()).toMatch(/^source=[0-9a-f]{40}\ntag=v1\.0\.0$/);
  expect(changelog()).toContain("### Features\n\n- open rooms (");
  ship();

  commit("docs: explain the rules");
  expect(prepare()).toBe("");

  commit("fix(app): keep the draft");
  expect(prepare()).toContain("tag=v1.0.1");
  ship();
  commit("feat: add a game");
  commit("fix: count points once");
  expect(prepare()).toContain("tag=v1.1.0");
  ship();
  commit("feat!: change the room links");
  expect(prepare()).toContain("tag=v2.0.0");
  expect(changelog().match(/^## \S+/gm)).toEqual([
    "## 2.0.0",
    "## 1.1.0",
    "## 1.0.1",
    "## 1.0.0",
  ]);
  expect(run(process.execPath, script, "notes")).toMatch(
    /^### Features\n\n- \*\*Breaking:\*\* change the room links \(.+\)$/
  );
});

it("resumes or replaces a release that has not shipped", () => {
  prepare();
  ship();
  commit("fix: keep the draft");
  const pending = prepare();
  expect(prepare()).toBe(pending);

  commit("feat: add a game");
  const replaced = prepare();
  expect(replaced).toContain("tag=v1.1.0");
  expect(replaced).not.toBe(pending);
  expect(changelog().match(/^## \S+/gm)).toEqual(["## 1.1.0", "## 1.0.0"]);
  expect(changelog()).toContain("keep the draft");
});

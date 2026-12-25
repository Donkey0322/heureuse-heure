import { type Browser, expect, type Page, test } from "@playwright/test";
import { joinAll, openRoom, roomPath, submitPrompt } from "./helpers.ts";

/** Brings a host and four phones to the point where the first turn can begin. */
async function prepare(host: Page, browser: Browser, seconds: string) {
  await openRoom(host, { "Turns per team": "1", "Seconds per turn": seconds });
  const names = ["安", "寶", "彩", "丁"];
  const phones = await joinAll(browser, await roomPath(host), names);
  await host.getByRole("button", { name: "Lock teams" }).click();
  await Promise.all(
    phones.map((phone, index) =>
      submitPrompt(phone, 1, `地點${index}`, `動作${index}`)
    )
  );
  await host.getByRole("button", { name: "Lock prompts" }).click();
  await host.getByRole("button", { name: "Go to the first turn" }).click();
  // Guests alternate between the teams in the order they joined.
  const [an, bao, cai, ding] = phones as [Page, Page, Page, Page];
  return { an, bao, cai, ding };
}

const scene = (page: Page) => page.getByRole("region", { name: "Scene" });
const score = (page: Page) => page.getByRole("region", { name: "Score" });
const button = (page: Page, name: string) => page.getByRole("button", { name });

async function start(host: Page, performer: Page) {
  await expect(button(host, "Start the clock")).toBeDisabled();
  await button(performer, "I’m ready").click();
  await button(host, "Start the clock").click();
  await expect(scene(performer)).toContainText(/地點\d/);
}

test("a whole game with a pass, a correction, a tie and a second match", async ({
  page: host,
  browser,
}) => {
  const { an, bao, cai } = await prepare(host, browser, "60");

  // Team A: the host swaps the clue giver, who then passes once.
  await button(host, "彩").click();
  await expect(an.getByText("Next: 彩 (Team A)")).toBeVisible();
  await button(host, "安").click();
  await start(host, an);
  await expect(scene(cai)).toContainText("Your team is guessing");
  await expect(scene(bao)).toContainText("Team A is guessing");
  for (const phone of [bao, cai]) {
    await expect(scene(phone)).not.toContainText(/地點|動作/);
  }
  const before = await scene(an).getByRole("definition").allTextContents();
  await button(an, "Pass").click();
  await expect(button(an, "Pass")).toBeHidden();
  await expect(host.getByText("This is a new scene")).toBeVisible();
  const after = await scene(an).getByRole("definition").allTextContents();
  expect(after).not.toEqual(before);

  // A reload during the turn brings the clue giver back to the same scene.
  await an.reload();
  await expect(scene(an).getByRole("definition")).toHaveText(after);

  await button(host, "Place guessed").click();
  await expect(scene(cai)).toContainText(after[0]!);
  await expect(scene(cai)).not.toContainText("動作");
  await button(host, "Action guessed").click();
  for (const page of [host, an, bao, cai]) {
    await expect(page.getByText("Team A: 3 points")).toBeVisible();
    await expect(page.getByText("bonus point for speed")).toBeVisible();
  }

  await button(host, "Do not count Action").click();
  await host.getByLabel("Reason").fill("我聽錯了");
  await button(host, "Save correction").click();
  await expect(bao.getByText("Corrected: Action does not count. 我聽錯了")).toBeVisible();
  await expect(bao.getByText("Team A: 1 point")).toBeVisible();

  // Team B: one part, and then the host ends the turn.
  await button(host, "Next turn").click();
  await expect(bao.getByText("Turn 2 of 2")).toBeVisible();
  await start(host, bao);
  await button(host, "Place guessed").click();
  await expect(button(bao, "Pass")).toBeHidden();
  await button(host, "End this turn").click();
  await expect(host.getByText("The host ended the turn.")).toBeVisible();
  await button(host, "Show the final result").click();

  for (const page of [host, an, bao]) {
    await expect(page.getByRole("heading", { name: "It’s a tie!" })).toBeVisible();
    await expect(score(page).getByRole("definition")).toHaveText(["1", "1"]);
  }

  // Same room, same people, fresh prompts.
  await button(host, "Play again").click();
  await expect(host.getByText("4 joined")).toBeVisible();
  await expect(an.getByText("you are in")).toBeVisible();
  await button(host, "Lock teams").click();
  await expect(an.getByText("You sent 0 of at most 5")).toBeVisible();
});

test("the clock runs out by itself, also on a phone set to the wrong time", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(60_000);
  const { an, cai } = await prepare(host, browser, "15");
  // This phone is an hour ahead.
  await cai.addInitScript(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 3_600_000;
  });
  await cai.reload();
  await start(host, an);

  const seconds = async (page: Page) =>
    Number(await page.getByRole("timer").textContent());
  expect(await seconds(cai)).toBeGreaterThan(10);
  const [onHost, onPhone] = await Promise.all([seconds(host), seconds(cai)]);
  expect(Math.abs(onHost - onPhone)).toBeLessThanOrEqual(1);

  await expect(cai.getByText("Time ran out.")).toBeVisible({ timeout: 20_000 });
  await expect(host.getByText("Team A: 0 points")).toBeVisible();
});

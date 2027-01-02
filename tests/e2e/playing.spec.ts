import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

import {
  button,
  expectToFit,
  guess,
  lockTeams,
  prepare,
  score,
  secret,
  start,
} from "./helpers.ts";

test("a whole game with a skip, a mistake and a second match", async ({
  page: host,
  browser,
}) => {
  const { an, bao, cai, ding } = await prepare(host, browser, "60");
  const audience = [host, bao, cai, ding];
  const expectNoNames = async (pages: Page[]) => {
    for (const page of pages) {
      await expect(
        page.getByText(/名字\d/).filter({ visible: true })
      ).toHaveCount(0);
    }
  };

  // Round 1: the host replaces the clue giver, and changes their mind.
  await host.getByText("安 is away?").click();
  await button(host, "彩").click();
  await expect(button(cai, "Start the clock")).toBeVisible();
  await expect(button(an, "Start the clock")).toBeHidden();
  await host.getByText("彩 is away?").click();
  await button(host, "安").click();

  const home = (page: Page) => page.getByRole("link", { name: "Back to home" });
  await expect(home(an)).toBeVisible();
  const first = await start(an);
  await expect(home(an)).toBeHidden();
  await expect(home(cai)).toBeVisible();
  await expect(cai.getByText("Shout your guesses!")).toBeVisible();
  await expect(bao.getByText("Team A is guessing. Do not help")).toBeVisible();
  await expect(bao.getByText("You give clues next!")).toBeVisible();
  await expect(ding.getByText("You give clues next!")).toBeHidden();
  await expect(host.getByRole("timer")).toBeVisible();
  await button(an, "Skip").click();
  await expect(secret(an)).not.toHaveText(first);
  await expectNoNames(audience);

  // A reload during the turn brings the clue giver back to the same name.
  const second = (await secret(an).textContent())!;
  await an.reload();
  await expect(secret(an)).toHaveText(second);

  // One name is owed now. All that is left is changing between the two names.
  await expect(button(an, "Skip")).toBeHidden();
  await expect(an.getByText("Last one in the bowl!")).toBeHidden();
  await button(an, `Go back to “${first}”`).click();
  await expect(secret(an)).toHaveText(first);
  await expect(button(an, "Skip")).toBeHidden();
  await button(an, `Go back to “${second}”`).click();
  await expect(secret(an)).toHaveText(second);

  for (let i = 0; i < 3; i++) await guess(an);
  // The skipped name comes back, and it is the last one.
  await expect(secret(an)).toHaveText(first);
  await expect(button(an, "Go back")).toBeHidden();
  await expect(an.getByText("Last one in the bowl!")).toBeVisible();
  await guess(an);
  for (const page of [host, an, bao]) {
    await expect(page.getByText("Round 1 is over")).toBeVisible();
    // The shared screen celebrates first.
    await expect(page.getByRole("heading", { name: "One word" })).toBeVisible({
      timeout: 10_000,
    });
    await expect(score(page, "A")).toHaveText("4");
  }
  await expectNoNames([host, bao, cai, ding]);

  // The same clue giver goes on, and the clock waits for them.
  await expect(an.getByText("Keep going, 安!")).toBeVisible();
  await expect(
    cai.getByText(/^安 goes on with \d+ seconds left/)
  ).toBeVisible();
  await expect(bao.getByText("Team A goes on")).toBeVisible();
  await expect(host.getByText(/^\d+ seconds left. Go on/)).toBeVisible();
  const hint = (await an.getByText(/^You have \d+ seconds/).textContent())!;
  const rest = Number(/\d+/.exec(hint)![0]);
  expect(rest).toBeLessThan(60);

  // The last tap was a mistake, so round 1 goes on with that name.
  await expect(an.getByText("Ask the host to fix the score")).toBeVisible();
  await expect(host.getByText(first)).toBeHidden();
  await host.getByText("Fix the score").click();
  const fixing = host.getByRole("dialog");
  await expect(fixing.getByText("4 points")).toBeVisible();
  await button(host, `${first} counts`).click();
  await expect(fixing.getByText("3 points")).toBeVisible();
  await button(host, "Done").click();
  for (const page of [host, an, bao]) {
    await expect(
      page.getByRole("heading", { name: "Describe it" })
    ).toBeVisible();
    await expect(page.getByText("Round 1 is over")).toBeHidden();
    await expect(score(page, "A")).toHaveText("3");
  }
  expect(await start(an)).toBe(first);
  const shown = Number(await an.getByRole("timer").textContent());
  expect(shown).toBeLessThanOrEqual(rest);
  // All the time spent on fixing the score did not count.
  expect(shown).toBeGreaterThanOrEqual(rest - 2);
  await guess(an);
  await expect(score(host, "A")).toHaveText("4");

  // Rounds 2 and 3 use the same names again. A teammate may take over.
  await expect(host.getByText("One word only")).toBeVisible();
  await host.getByText("安 is away?").click();
  await button(host, "彩").click();
  await expect(cai.getByText("Keep going, 彩!")).toBeVisible();
  await expect(an.getByText("Ask the host to fix the score")).toBeVisible();
  const owed = await start(cai);
  await button(cai, "Skip").click();
  await expect(secret(cai)).not.toHaveText(owed);
  await button(cai, "Go back").click();
  await expect(secret(cai)).toHaveText(owed);
  await guess(cai);
  // Guessing the skipped name earns the next skip.
  await button(cai, "Skip").click();
  await expect(button(cai, "Go back")).toBeVisible();
  for (let i = 0; i < 3; i++) await guess(cai);
  // Nobody has to wait for the celebration.
  await expect(host.getByText("Round 2 is over")).toBeVisible();
  await start(cai);
  await expect(host.getByRole("timer")).toBeVisible();
  await expect(host.getByText("Round 2 is over")).toBeHidden();
  await expect(host.getByText("No words, no sounds")).toBeVisible();
  for (let i = 0; i < 4; i++) await guess(cai);

  // Each phone tells its owner what the result means for them.
  for (const [page, title] of [
    [host, "Team A wins!"],
    [an, "You win!"],
    [ding, "Good game!"],
  ] as const) {
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(score(page, "A")).toHaveText("12");
    await expect(score(page, "B")).toHaveText("0");
  }
  await expect(ding.getByText("Team A wins by 12 points")).toBeVisible();
  await expect(cai.getByText("Ask the host to fix the score")).toBeVisible();
  await expect(an.getByText("Ask the host to fix the score")).toBeHidden();
  await expectToFit(an);
  await button(an, "See all 4 names").click();
  await expect(an.getByText("You wrote these")).toBeVisible();
  await expect(an.getByRole("listitem").getByText(first)).toBeVisible();
  // The big screen belongs to the winners, and fits on a TV.
  await expect(host.getByRole("listitem").getByText("安")).toBeVisible();
  const listed = host.getByRole("listitem").getByText(first);
  await expect(listed).toBeHidden();
  await expectToFit(host);
  await button(host, "See all 4 names").click();
  await expect(listed).toBeVisible();
  await host.keyboard.press("Escape");

  // Same room, same people, fresh names.
  await button(host, "Play again").click();
  await expect(host.getByText("4 joined")).toBeVisible();
  await expect(an.getByText("you are in")).toBeVisible();
  await lockTeams(host);
  await expect(an.getByText("1 of 5")).toBeVisible();
});

test("nobody has to scroll while waiting", async ({ page: host, browser }) => {
  const { an, bao, cai, ding } = await prepare(host, browser, "60");
  const fits = async () => {
    for (const phone of [bao, cai, ding]) await expectToFit(phone);
  };
  await expect(cai.getByText("Get ready to guess!")).toBeVisible();
  await expect(button(an, "Start the clock")).toBeInViewport({ ratio: 1 });
  await fits();
  await start(an);
  await expect(bao.getByText("You give clues next!")).toBeVisible();
  await expect(cai.getByText("Shout your guesses!")).toBeVisible();
  await fits();

  // Whoever goes on has the most to read.
  for (let i = 0; i < 4; i++) await guess(an);
  await expect(an.getByText("Keep going, 安!")).toBeVisible();
  const sizes = [
    [375, 553],
    [390, 664],
    [430, 739],
    [667, 331],
    [844, 340],
  ] as const;
  for (const [width, height] of sizes) {
    for (const phone of [an, bao, cai]) {
      await phone.setViewportSize({ width, height });
      await expectToFit(phone);
    }
    await expect(button(an, "Start the clock")).toBeInViewport({ ratio: 1 });
  }

  // The end has the most to show, above all to whoever guessed the last name.
  for (let round = 0; round < 2; round++) {
    await start(an);
    for (let i = 0; i < 4; i++) await guess(an);
  }
  await expect(an.getByText("You win!")).toBeVisible();
  for (const [width, height] of sizes) {
    for (const phone of [an, bao]) {
      await phone.setViewportSize({ width, height });
      await expectToFit(phone);
      await expect(button(phone, "See all 4 names")).toBeInViewport({
        ratio: 1,
      });
    }
  }
});

test("a long word shrinks instead of being split", async ({
  page: host,
  browser,
}) => {
  const words = ["Voldemort", "Cinderella", "Frankenstein", "Schwarzenegger"];
  const { an } = await prepare(host, browser, "60", words);
  await button(an, "Start the clock").click();
  for (const _ of words) {
    await expect(secret(an)).toHaveText(new RegExp(words.join("|")));
    // As text, because the tests are type-checked without the browser's types.
    const lines = await an.evaluate(`(() => {
      const range = document.createRange();
      range.selectNodeContents(
        document.querySelector('[aria-label="Name to describe"]')
      );
      return range.getClientRects().length;
    })()`);
    expect(lines).toBe(1);
    await guess(an);
  }
});

test("the big screen counts each guess and what is left", async ({
  page: host,
  browser,
}) => {
  const { an } = await prepare(host, browser, "60");
  // A page that is too high would hide the points on a TV.
  await expectToFit(host);
  await start(an);
  await expect(host.getByText("Team A, shout your guesses!")).toBeVisible();
  // Not behind the ring: a click has to reach the digits themselves.
  await host.getByRole("timer").click({ trial: true });
  await expect(host.getByText("4 names left")).toBeVisible();
  await guess(an);
  await expect(host.getByText("3 names left")).toBeVisible();
  await expect(host.getByText("+1")).toBeVisible();
  await expect(score(host, "A")).toHaveText("1");
  await expectToFit(host);
});

test("a second tap on the place of a skip does not undo it", async ({
  page: host,
  browser,
}) => {
  const { an } = await prepare(host, browser, "60");
  const first = await start(an);
  const box = (await button(an, "Skip").boundingBox())!;
  const tap = () =>
    an.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const back = button(an, "Go back");

  await tap();
  await expect(secret(an)).not.toHaveText(first);
  const second = (await secret(an).textContent())!;
  await expect(back).toBeDisabled();
  await tap();
  await expect(back).toBeEnabled();
  await expect(secret(an)).toHaveText(second);

  // The same holds for going back, which leaves a button in that place too.
  await tap();
  await expect(secret(an)).toHaveText(first);
  await tap();
  await expect(back).toBeEnabled();
  await expect(secret(an)).toHaveText(first);

  // Nobody has to wait after a guess, as that tap was elsewhere.
  await back.click();
  await expect(secret(an)).toHaveText(second);
  await button(an, "Guessed").click();
  await expect(secret(an)).not.toHaveText(second);
  await expect(back).toBeEnabled({ timeout: 500 });
});

test("no button is where Safari may keep a tap for itself", async ({
  page: host,
  browser,
}) => {
  const { an } = await prepare(host, browser, "60");
  await start(an);
  // What Safari leaves of an iPhone SE and an iPhone 14, upright and sideways.
  for (const [width, height] of [
    [375, 553],
    [390, 664],
    [667, 325],
    [844, 340],
  ] as const) {
    await an.setViewportSize({ width, height });
    await expect
      .poll(async () => {
        const box = (await button(an, "Skip").boundingBox())!;
        return height - box.y - box.height;
      })
      .toBeGreaterThanOrEqual(44);
    await expectToFit(an);
    await expect(secret(an)).toBeInViewport({ ratio: 1 });
  }
});

test("a phone held sideways shows the name and both buttons", async ({
  page: host,
  browser,
}) => {
  const { an } = await prepare(host, browser, "60");
  // What Safari leaves of an iPhone's screen.
  await an.setViewportSize({ width: 844, height: 340 });
  await start(an);
  await expect(secret(an)).toBeInViewport({ ratio: 1 });
  await expect(button(an, "Guessed")).toBeInViewport({ ratio: 1 });
  await expect(button(an, "Skip")).toBeInViewport({ ratio: 1 });
  await guess(an);
  await expect(an.getByText("1 guessed")).toBeVisible();
});

test("the name disappears on time, even without a connection", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(60_000);
  const { an, bao, cai } = await prepare(host, browser, "15");
  // These phones are an hour ahead.
  for (const phone of [an, cai]) {
    await phone.addInitScript(() => {
      const now = Date.now.bind(Date);
      Date.now = () => now() + 3_600_000;
    });
    await phone.reload();
  }
  const name = await start(an);
  const seconds = async (page: Page) =>
    Number(await page.getByRole("timer").textContent());
  await expect(cai.getByRole("timer")).toBeVisible();
  const [onHost, onPhone] = await Promise.all([seconds(host), seconds(cai)]);
  expect(onPhone).toBeGreaterThan(10);
  expect(Math.abs(onHost - onPhone)).toBeLessThanOrEqual(1);

  // The server can no longer tell this phone that the turn is over.
  await an.context().setOffline(true);
  await expect(an.getByText("Connection lost")).toBeVisible();
  // Longer than the patience between turns: a turn is never covered.
  await an.waitForTimeout(3_500);
  await expect(secret(an)).toHaveText(name);
  await expect(button(an, "Guessed")).toBeVisible();
  await expect(host.getByText("Time ran out.")).toBeVisible({
    timeout: 20_000,
  });
  await expect(an.getByText("Time is up!")).toBeVisible();
  await expect(an.getByText(name)).toBeHidden();
  await expect(button(an, "Guessed")).toBeHidden();

  await an.context().setOffline(false);
  await expect(an.getByText("Team B is next")).toBeVisible({ timeout: 15_000 });
  await expect(an.getByText(name)).toBeHidden();
  await expect(score(bao, "A")).toHaveText("0");
  await expect(button(bao, "Start the clock")).toBeVisible();
});

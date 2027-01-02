import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

import {
  button,
  enterNickname,
  openPhone,
  openRoom,
  roomPath,
} from "./helpers.ts";

/** Makes the server look asleep to this page until the result is called. */
async function putToSleep(page: Page) {
  let wake = () => {};
  const awake = new Promise<void>((resolve) => (wake = resolve));
  await page.route("**/api/health", async (route) => {
    await awake;
    await route.continue();
  });
  await page.routeWebSocket(/socket\.io/, async (socket) => {
    await awake;
    socket.connectToServer();
  });
  return wake;
}

const tidying = (page: Page) => page.getByText("Tidying up…");

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`a host waits for a sleeping server (motion: ${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    const wake = await putToSleep(page);
    await page.goto("/");
    // Looking around needs no server, so nothing covers it.
    await button(page, "Open a room").click();
    await page.waitForTimeout(3500);
    await expect(tidying(page)).toBeHidden();
    await button(page, "Open room").click();
    await expect(tidying(page)).toBeVisible();
    wake();
    await expect(
      page.getByRole("heading", { name: "Join the game!" })
    ).toBeVisible();
    await expect(tidying(page)).toBeHidden();
  });
}

test("a host waits when the first requests are refused", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/health", async (route) => {
    requests += 1;
    // What a page can tell of a refusal: no answer, except to a request that
    // does not want to read it.
    if (requests > 6) await route.continue();
    else if (requests % 2 === 1) await route.abort();
    else await route.fulfill({ status: 502 });
  });
  await page.goto("/new/fishbowl");
  await button(page, "Open room").click();
  await expect(tidying(page)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Join the game!" })
  ).toBeVisible();
});

test("guests wait for a sleeping server and then go on", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);

  const typed = await openPhone(browser);
  let wake = await putToSleep(typed);
  await typed.goto("/");
  await typed.getByLabel("Room code").fill(path.split("/").at(-1)!);
  await button(typed, "Join room").click();
  await expect(tidying(typed)).toBeVisible();
  wake();
  await enterNickname(typed, "小明");
  await expect(tidying(typed)).toBeHidden();

  const scanned = await openPhone(browser);
  wake = await putToSleep(scanned);
  await scanned.goto(path);
  await expect(tidying(scanned)).toBeVisible();
  wake();
  await expect(tidying(scanned)).toBeHidden();
  await enterNickname(scanned, "小華");

  // Opening the page again leads straight to the room.
  wake = await putToSleep(scanned);
  await scanned.reload();
  await expect(tidying(scanned)).toBeVisible();
  wake();
  await expect(scanned.getByText("you are in")).toBeVisible();
});

test("someone can stop waiting for a sleeping server", async ({ page }) => {
  await page.clock.install();
  await putToSleep(page);
  await page.goto("/");
  await page.getByLabel("Room code").fill("123456");
  await button(page, "Join room").click();
  await page.clock.fastForward(3000);
  await expect(tidying(page)).toBeVisible();
  await expect(page.getByText("about a minute")).toBeVisible();
  // The rules of each round pass by in the meantime.
  await expect(page.getByText("Round 1 of 3")).toBeVisible();
  await page.clock.fastForward(6000);
  await expect(page.getByText("Round 2 of 3")).toBeVisible();
  await expect(button(page, "Back to home")).toBeHidden();
  await page.clock.fastForward(54_000);
  await expect(page.getByText("Almost there…")).toBeVisible();
  await button(page, "Back to home").click();
  await expect(tidying(page)).toBeHidden();
  await expect(button(page, "Join room")).toBeEnabled();
  await expect(page.getByRole("alert")).toBeHidden();
});

test("without a network the answer comes at once", async ({ page }) => {
  await page.route("**/api/health", (route) => route.abort());
  await page.goto("/");
  await page.getByLabel("Room code").fill("123456");
  await button(page, "Join room").click();
  await expect(page.getByRole("alert")).toContainText(
    "Could not reach the server"
  );
  await expect(tidying(page)).toBeHidden();
});

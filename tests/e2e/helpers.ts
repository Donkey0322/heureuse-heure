import { devices, expect } from "@playwright/test";

import type { Browser, Page } from "@playwright/test";

export async function openRoom(
  page: Page,
  settings: Record<string, string> = {}
) {
  await page.goto("/");
  await page.getByRole("button", { name: "Open a room" }).click();
  for (const [label, value] of Object.entries(settings)) {
    await page.getByLabel(label).fill(value);
  }
  await page.getByRole("button", { name: "Open room" }).click();
  await expect(
    page.getByRole("heading", { name: "Join the game!" })
  ).toBeVisible();
}

export async function openPhone(browser: Browser) {
  const { defaultBrowserType: _, ...phone } = devices["iPhone 13"]!;
  const context = await browser.newContext({ ...phone, locale: "en-US" });
  return context.newPage();
}

export async function enterNickname(page: Page, nickname: string) {
  await page.getByLabel("Your nickname").fill(nickname);
  await page.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("you are in")).toBeVisible();
}

/** The path that the QR code leads to, from the PIN beside it. */
export async function roomPath(host: Page) {
  return `/r/${await host.getByText(/^\d{6}$/).textContent()}`;
}

export async function joinAll(
  browser: Browser,
  path: string,
  nicknames: string[]
) {
  const phones: Page[] = [];
  // One at a time, because the order of joining decides the first teams.
  for (const nickname of nicknames) {
    const phone = await openPhone(browser);
    await phone.goto(path);
    await enterNickname(phone, nickname);
    phones.push(phone);
  }
  return phones;
}

/** Writes the name in this slot, which is the next empty one. */
export async function submitName(phone: Page, number: number, name: string) {
  const field = phone.getByLabel(`Name ${number}`);
  await field.fill(name);
  await field.press("Enter");
}

/** Changes a name that was sent before. */
export async function changeName(phone: Page, from: string, to: string) {
  await button(phone, from).click();
  const field = phone.getByRole("dialog").getByRole("textbox");
  await field.fill(to);
  await field.press("Enter");
}

export const button = (page: Page, name: string) =>
  page.getByRole("button", { name });
export const score = (page: Page, team: "A" | "B") =>
  page.getByRole("region", { name: `Score: Team ${team}` }).getByRole("status");
export const secret = (phone: Page) => phone.getByLabel("Name to describe");

/** Whether nobody has to scroll, once whatever comes in has landed. */
export const expectToFit = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        "document.documentElement.scrollHeight <= window.innerHeight"
      )
    )
    .toBe(true);

/** The host confirms, because nobody can join a team after this. */
export async function lockTeams(host: Page) {
  await button(host, "Start with").click();
  await button(host, "Lock teams").click();
}

/** The host confirms, because the names cannot change after this. */
export async function startGame(host: Page) {
  await button(host, "Start with").click();
  await host
    .getByRole("dialog")
    .getByRole("button", { name: "Start with" })
    .click();
}

/** Brings a host and four phones to the point where the first turn can begin. */
export async function prepare(
  host: Page,
  browser: Browser,
  seconds: string,
  prompts = ["名字0", "名字1", "名字2", "名字3"]
) {
  await openRoom(host, { "Seconds per turn": seconds });
  const names = ["安", "寶", "彩", "丁"];
  const phones = await joinAll(browser, await roomPath(host), names);
  await lockTeams(host);
  await Promise.all(
    phones.map((phone, index) => submitName(phone, 1, prompts[index]!))
  );
  await startGame(host);
  // Guests alternate between the teams in the order they joined.
  const [an, bao, cai, ding] = phones as [Page, Page, Page, Page];
  return { an, bao, cai, ding };
}

/** The clue giver starts, and tells the name they see. */
export async function start(giver: Page) {
  await button(giver, "Start the clock").click();
  await expect(secret(giver)).toHaveText(/^名字\d$/);
  return (await secret(giver).textContent())!;
}

/** Counts the name on screen, and waits until it is replaced. */
export async function guess(giver: Page) {
  const before = (await secret(giver).textContent())!;
  await button(giver, "Guessed").click();
  await expect(secret(giver).filter({ hasText: before })).toBeHidden();
}

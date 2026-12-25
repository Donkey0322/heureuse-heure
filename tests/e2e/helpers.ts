import { type Browser, devices, expect, type Page } from "@playwright/test";

export async function openRoom(page: Page, settings: Record<string, string> = {}) {
  await page.goto("/");
  await page.getByRole("button", { name: "Open a room" }).click();
  for (const [label, value] of Object.entries(settings)) {
    await page.getByLabel(label).fill(value);
  }
  await page.getByRole("button", { name: "Open room" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for players" })).toBeVisible();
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

/** The path that the QR code and the link under it lead to. */
export async function roomPath(host: Page) {
  const link = await host.getByText(/\/r\/\d{6}$/).textContent();
  return new URL(link!).pathname;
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

export const promptForm = (phone: Page, number: number) =>
  phone.getByRole("region", { name: `Prompt ${number}` });

export async function submitPrompt(
  phone: Page,
  number: number,
  place: string,
  action: string
) {
  const form = promptForm(phone, number);
  await form.getByLabel("Place").fill(place);
  await form.getByLabel("Action").fill(action);
  await form.getByRole("button", { name: /Send|Update/ }).click();
}

/** Brings a host and four phones to the point where the first turn can begin. */
export async function prepare(
  host: Page,
  browser: Browser,
  seconds: string
) {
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

export async function start(host: Page, performer: Page) {
  await expect(host.getByRole("button", { name: "Start the clock" })).toBeDisabled();
  await performer.getByRole("button", { name: "I’m ready" }).click();
  await host.getByRole("button", { name: "Start the clock" }).click();
  await expect(performer.getByRole("region", { name: "Scene" })).toContainText(/地點\d/);
}

export async function startFirstTurn(host: Page, browser: Browser) {
  const phones = await prepare(host, browser, "60");
  await start(host, phones.an);
  return phones;
}

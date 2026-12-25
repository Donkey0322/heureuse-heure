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

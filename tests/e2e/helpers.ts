import { type Browser, devices, expect, type Page } from "@playwright/test";

export async function openRoom(page: Page, settings: Record<string, string> = {}) {
  await page.goto("/");
  await page.getByRole("button", { name: "開房間" }).click();
  for (const [label, value] of Object.entries(settings)) {
    await page.getByLabel(label).fill(value);
  }
  await page.getByRole("button", { name: "開房間" }).click();
  await expect(page.getByRole("heading", { name: "等大家加入" })).toBeVisible();
}

export async function openPhone(browser: Browser) {
  const { defaultBrowserType: _, ...phone } = devices["iPhone 13"]!;
  const context = await browser.newContext({ ...phone, locale: "zh-TW" });
  return context.newPage();
}

export async function enterNickname(page: Page, nickname: string) {
  await page.getByLabel("你的暱稱").fill(nickname);
  await page.getByRole("button", { name: "加入" }).click();
  await expect(page.getByText("你已經加入了")).toBeVisible();
}

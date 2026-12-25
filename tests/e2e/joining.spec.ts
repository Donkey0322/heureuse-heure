import { type Browser, devices, expect, type Page, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";

async function openRoom(page: Page, settings: Record<string, string> = {}) {
  await page.goto("/");
  await page.getByRole("button", { name: "開房間" }).click();
  for (const [label, value] of Object.entries(settings)) {
    await page.getByLabel(label).fill(value);
  }
  await page.getByRole("button", { name: "開房間" }).click();
  await expect(page.getByRole("heading", { name: "等大家加入" })).toBeVisible();
}

/** Reads the code from the pixels on screen, as a phone's camera would. */
async function scanQrCode(page: Page): Promise<string> {
  const image = PNG.sync.read(
    await page.getByRole("img", { name: /QR code/ }).screenshot()
  );
  const code = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
  return code!.data;
}

async function openPhone(browser: Browser) {
  const { defaultBrowserType: _, ...phone } = devices["iPhone 13"]!;
  const context = await browser.newContext({ ...phone, locale: "zh-TW" });
  return context.newPage();
}

async function enterNickname(page: Page, nickname: string) {
  await page.getByLabel("你的暱稱").fill(nickname);
  await page.getByRole("button", { name: "加入" }).click();
  await expect(page.getByText("你已經加入了")).toBeVisible();
}

test("guests join by QR code and by PIN, and survive a reload", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { 每人最多出幾題: "3" });

  const scanned = await openPhone(browser);
  const link = await scanQrCode(host);
  await scanned.goto(link);
  await enterNickname(scanned, "小明");
  await expect(scanned.getByText("每人最多出 3 題")).toBeVisible();
  await expect(host.getByText("已加入 1 人")).toBeVisible();

  const typed = await openPhone(browser);
  await typed.goto("/");
  await typed.getByLabel("輸入房號").fill(link.split("/").at(-1)!);
  await typed.getByRole("button", { name: "加入房間" }).click();
  await enterNickname(typed, "小華");
  await expect(host.getByText("已加入 2 人")).toBeVisible();
  await expect(host.getByRole("listitem")).toHaveText(["小明", "小華"]);

  // The host changes a setting while everyone watches.
  await host.getByLabel("每回合幾秒").fill("60");
  await host.getByRole("button", { name: "儲存設定" }).click();
  await expect(host.getByText("已儲存。")).toBeVisible();
  await expect(scanned.getByText("每回合 60 秒")).toBeVisible();

  await Promise.all([host.reload(), scanned.reload()]);
  await expect(host.getByText("已加入 2 人")).toBeVisible();
  await expect(scanned.getByText("小明")).toBeVisible();
  await expect(scanned.getByText("已加入 2 人")).toBeVisible();
});

test("a lost answer does not create a second guest or room", async ({
  page: host,
  browser,
}) => {
  // The server handles the first request, but its answer never arrives.
  const loseFirstAnswer = async (page: Page, url: string) => {
    let lost = false;
    await page.route(url, async (route) => {
      if (lost) return route.continue();
      lost = true;
      await route.fetch();
      await route.abort();
    });
  };

  await loseFirstAnswer(host, "**/api/rooms");
  await host.goto("/new/fishbowl");
  await host.getByRole("button", { name: "開房間" }).click();
  await expect(host.getByRole("alert")).toContainText("連不上伺服器");
  await host.getByRole("button", { name: "開房間" }).click();
  await expect(host.getByText("已加入 0 人")).toBeVisible();

  const guest = await openPhone(browser);
  await loseFirstAnswer(guest, "**/api/rooms/join");
  await guest.goto(await scanQrCode(host));
  await guest.getByLabel("你的暱稱").fill("小明");
  await guest.getByRole("button", { name: "加入" }).click();
  await expect(guest.getByRole("alert")).toContainText("連不上伺服器");
  await expect(host.getByText("已加入 1 人")).toBeVisible();
  await enterNickname(guest, "小明");
  await expect(guest.getByText("已加入 1 人")).toBeVisible();
});

test("explains a wrong PIN, an unknown game and bad settings", async ({
  page,
}) => {
  await page.goto("/new/chess");
  await expect(page.getByRole("alert")).toHaveText("找不到這個遊戲。");

  await page.goto("/new/fishbowl");
  await page.getByLabel("每回合幾秒").fill("5");
  await page.getByRole("button", { name: "開房間" }).click();
  await expect(page).toHaveURL(/new\/fishbowl/);
  await expect(page.getByLabel("每回合幾秒")).toHaveJSProperty(
    "validity.valid",
    false
  );

  await page.goto("/r/abc");
  await expect(page.getByRole("alert")).toContainText("找不到這個房間");
});

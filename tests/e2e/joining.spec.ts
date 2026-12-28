import { expect, type Page, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { enterNickname, openPhone, openRoom } from "./helpers.ts";

/** Reads the code from the pixels on screen, as a phone's camera would. */
async function scanQrCode(page: Page): Promise<string> {
  const image = PNG.sync.read(
    await page.getByRole("img", { name: /QR code/ }).screenshot()
  );
  const code = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
  return code!.data;
}

test("guests join by QR code and by PIN, and survive a reload", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { "Names per person": "3" });

  const scanned = await openPhone(browser);
  const link = await scanQrCode(host);
  await scanned.goto(link);
  await enterNickname(scanned, "小明");
  await expect(scanned.getByText("writes up to 3 names")).toBeVisible();
  await expect(host.getByText("1 joined")).toBeVisible();

  const typed = await openPhone(browser);
  await typed.goto("/");
  await typed.getByLabel("Room code").fill(link.split("/").at(-1)!);
  await typed.getByRole("button", { name: "Join room" }).click();
  await enterNickname(typed, "小華");
  await expect(host.getByText("2 joined")).toBeVisible();
  await expect(host.getByRole("listitem")).toHaveText(["小明", "小華"]);

  // The host changes a setting while everyone watches.
  await host.getByText("Game settings").click();
  await host.getByLabel("Seconds per turn").fill("60");
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(host.getByText("Saved.")).toBeVisible();
  await expect(scanned.getByText("in 60 seconds")).toBeVisible();

  await Promise.all([host.reload(), scanned.reload()]);
  await expect(host.getByText("2 joined")).toBeVisible();
  await expect(scanned.getByText("小明")).toBeVisible();
  await expect(scanned.getByText("2 joined")).toBeVisible();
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
  await host.getByRole("button", { name: "Open room" }).click();
  await expect(host.getByRole("alert")).toContainText("Could not reach the server");
  await host.getByRole("button", { name: "Open room" }).click();
  await expect(host.getByText("0 joined")).toBeVisible();

  const guest = await openPhone(browser);
  await loseFirstAnswer(guest, "**/api/rooms/join");
  await guest.goto(await scanQrCode(host));
  await guest.getByLabel("Your nickname").fill("小明");
  await guest.getByRole("button", { name: "Join" }).click();
  await expect(guest.getByRole("alert")).toContainText("Could not reach the server");
  await expect(host.getByText("1 joined")).toBeVisible();
  await enterNickname(guest, "小明");
  await expect(guest.getByText("1 joined")).toBeVisible();
});

test("explains a wrong PIN, an unknown game and bad settings", async ({
  page,
}) => {
  await page.goto("/new/chess");
  await expect(page.getByRole("alert")).toHaveText("This game does not exist or is not ready yet.");

  await page.goto("/new/fishbowl");
  await page.getByLabel("Seconds per turn").fill("5");
  await page.getByRole("button", { name: "Open room" }).click();
  await expect(page).toHaveURL(/new\/fishbowl/);
  await expect(page.getByLabel("Seconds per turn")).toHaveJSProperty(
    "validity.valid",
    false
  );

  await page.goto("/r/abc");
  await expect(page.getByRole("alert")).toContainText("There is no such room");
});

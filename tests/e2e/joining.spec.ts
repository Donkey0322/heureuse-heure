import { expect, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";

import type { Page } from "@playwright/test";

import {
  button,
  enterNickname,
  expectToFit,
  openPhone,
  openRoom,
  roomPath,
} from "./helpers.ts";

/**
 * Reads the code from the pixels on screen, as a phone's camera would, and
 * keeps looking until the curtain has opened.
 */
async function scanQrCode(page: Page) {
  let found = "";
  await expect(async () => {
    const image = PNG.sync.read(
      await page.getByRole("img", { name: /QR code/ }).screenshot()
    );
    const code = jsQR(
      new Uint8ClampedArray(image.data),
      image.width,
      image.height
    );
    expect(code).not.toBeNull();
    found = code!.data;
  }).toPass({ timeout: 8_000 });
  return found;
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
  await expect(scanned.getByText("Write up to 3 names")).toBeVisible();
  await expect(host.getByText("1 joined")).toBeVisible();

  const typed = await openPhone(browser);
  await typed.goto("/");
  await typed.getByLabel("Room code").fill(link.split("/").at(-1)!);
  await typed.getByRole("button", { name: "Join room" }).click();
  await enterNickname(typed, "小華");
  await expect(host.getByText("2 joined")).toBeVisible();
  await expect(host.getByRole("listitem")).toHaveText(["小明", "小華"]);
  // Each phone shows its own name, and who else has come.
  await expect(typed.getByText("小華")).toBeVisible();
  await expect(scanned.getByRole("listitem").getByText("小華")).toBeVisible();
  await expectToFit(scanned);

  // The host changes a setting while everyone watches.
  await host.getByRole("button", { name: "Game settings" }).click();
  await expect(
    host.getByText("2 players, up to 6 names in the bowl")
  ).toBeVisible();
  await host.getByLabel("Seconds per turn").fill("60");
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(host.getByText("Saved!")).toBeVisible();
  await expect(scanned.getByText("60 seconds each")).toBeVisible();
  await expect(host.getByText("Saved!")).toBeHidden();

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
  await expect(host.getByRole("alert")).toContainText(
    "Could not reach the server"
  );
  await host.getByRole("button", { name: "Open room" }).click();
  await expect(host.getByText("0 joined")).toBeVisible();

  const guest = await openPhone(browser);
  await loseFirstAnswer(guest, "**/api/rooms/join");
  await guest.goto(await scanQrCode(host));
  await guest.getByLabel("Your nickname").fill("小明");
  await guest.getByRole("button", { name: "Join" }).click();
  await expect(guest.getByRole("alert")).toContainText(
    "Could not reach the server"
  );
  await expect(host.getByText("1 joined")).toBeVisible();
  await enterNickname(guest, "小明");
  await expect(guest.getByText("1 joined")).toBeVisible();
});

test("explains a wrong PIN, an unknown game and bad settings", async ({
  page,
}) => {
  await page.goto("/new/chess");
  await expect(page.getByRole("alert")).toContainText("not ready yet");
  await page.getByRole("button", { name: "See the games" }).click();
  await expect(page.getByLabel("Room code")).toBeVisible();

  await page.goto("/new/fishbowl");
  await page.getByLabel("Seconds per turn").fill("5");
  await page.getByRole("button", { name: "Open room" }).click();
  await expect(page).toHaveURL(/new\/fishbowl/);
  await expect(page.getByLabel("Seconds per turn")).toHaveJSProperty(
    "validity.valid",
    false
  );

  await page.goto("/host/abc");
  await expect(page.getByRole("alert")).toContainText("Page not found");
});

test("the home page checks the code before asking for a nickname", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);
  const pin = path.split("/").at(-1)!;
  const guest = await openPhone(browser);
  await guest.goto("/");
  const tryCode = async (code: string) => {
    await guest.getByLabel("Room code").fill(code);
    await guest.getByRole("button", { name: "Join room" }).click();
  };

  await tryCode(pin === "000000" ? "111111" : "000000");
  await expect(guest.getByRole("alert")).toContainText("There is no such room");
  await expect(guest).toHaveURL("/");

  // A lost connection must not look like a wrong code.
  await guest.route("**/api/rooms/find", (route) => route.abort(), {
    times: 1,
  });
  await tryCode(pin);
  await expect(guest.getByRole("alert")).toContainText(
    "Could not reach the server"
  );

  await tryCode(pin);
  await expect(guest).toHaveURL(path);
  await enterNickname(guest, "小明");
});

test("an old link says so at once, and the code can be fixed there", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);
  const pin = path.split("/").at(-1)!;
  const guest = await openPhone(browser);
  await guest.goto(pin === "000000" ? "/r/111111" : "/r/000000");
  await expect(guest.getByRole("alert")).toContainText("Room not found");
  await guest.getByLabel("Room code").fill(pin);
  await guest.getByLabel("Your nickname").fill("Amy");
  await guest.getByRole("button", { name: "Try again" }).click();
  await expect(guest).toHaveURL(path);
  await expect(guest.getByText("Waiting for the host")).toBeVisible();
  await expect(button(host, "Amy")).toBeVisible();
});

test("a broken link asks for the code", async ({ page: host, browser }) => {
  await openRoom(host);
  const path = await roomPath(host);
  const guest = await openPhone(browser);
  await guest.goto(path.slice(0, -2));
  await expect(guest.getByRole("alert")).toContainText("Room not found");
  await guest.getByLabel("Room code").fill(path.split("/").at(-1)!);
  await guest.getByLabel("Your nickname").fill("Amy");
  await guest.getByRole("button", { name: "Try again" }).click();
  await expect(guest).toHaveURL(path);
  await expect(button(host, "Amy")).toBeVisible();
});

test("the address of the host leads others to the way in", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);
  const guest = await openPhone(browser);
  await guest.goto("/host");
  await expect(guest.getByRole("alert")).toContainText("No room is open");

  await guest.goto(new URL(host.url()).pathname);
  await expect(guest.getByRole("alert")).toContainText("for the host");
  await guest.getByRole("button", { name: "Join as a player" }).click();
  await expect(guest).toHaveURL(path);
  await enterNickname(guest, "Amy");

  // Nobody can join a room that has closed.
  const address = host.url();
  await host.getByRole("button", { name: "Close the room" }).click();
  await host.getByRole("button", { name: "Yes, close it" }).click();
  await expect(host.getByLabel("Room code")).toBeVisible();
  await host.goto(address);
  await expect(host.getByRole("alert")).toContainText("No room is open");
  await host.getByRole("button", { name: "Open a new room" }).click();
  await expect(host).toHaveURL("/new/fishbowl");
});

test("the keyboard covers neither the nickname nor the button", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const guest = await openPhone(browser);
  await guest.goto(await roomPath(host));
  const nickname = guest.getByLabel("Your nickname");
  await nickname.fill("Amy");

  // Like a phone, this hides the lower part without making the page smaller.
  const VISIBLE = 400;
  const resize = (height: number | null) =>
    guest.evaluate(`
      if (${height}) Object.defineProperty(visualViewport, "height", {
        configurable: true, value: ${height},
      });
      else delete visualViewport.height;
      visualViewport.dispatchEvent(new Event("resize"));
    `);
  await resize(VISIBLE);
  const bottomOf = async (name: string) => {
    const box = await guest.getByRole("button", { name }).boundingBox();
    return box!.y + box!.height;
  };
  await expect.poll(() => bottomOf("Join")).toBeLessThan(VISIBLE);
  expect((await nickname.boundingBox())!.y).toBeGreaterThan(0);

  await resize(null);
  await enterNickname(guest, "Amy");
});

test("a room that closes meanwhile does not cost the nickname", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const guest = await openPhone(browser);
  const checked = guest.waitForResponse("**/api/rooms/find");
  await guest.goto(await roomPath(host));
  await checked;
  await guest.getByLabel("Your nickname").fill("Amy");

  await host.getByRole("button", { name: "Close the room" }).click();
  await host.getByRole("button", { name: "Yes, close it" }).click();
  await expect(host.getByLabel("Room code")).toBeVisible();

  await guest.getByRole("button", { name: "Join" }).click();
  await expect(guest.getByRole("alert")).toContainText("Room not found");
  await expect(guest.getByLabel("Your nickname")).toHaveValue("Amy");
});

test("unknown paths lead back home with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/missing");
  await expect(
    page.getByRole("heading", { name: "Page not found" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page.getByLabel("Room code")).toBeVisible();
});

test("a short network loss covers nothing, and a long one loses nothing", async ({
  page: host,
}) => {
  await openRoom(host);
  const room = host.getByRole("heading", { name: "Join the game!" });
  const picture = host.getByRole("heading", { name: "Connection lost" });
  await host.getByRole("button", { name: "Game settings" }).click();
  await host.getByLabel("Names per person").fill("3");

  await host.context().setOffline(true);
  const badge = host.getByText("Connection lost. Reconnecting…");
  await expect(badge).toBeVisible();
  const home = host.getByRole("link", { name: "Back to home" });
  const [icon, label] = [await home.boundingBox(), await badge.boundingBox()];
  expect(label!.x).toBeGreaterThanOrEqual(icon!.x + icon!.width);
  await expect(room).toBeVisible();
  await expect(picture).toBeVisible();
  await expect(room).toBeHidden();

  await host.context().setOffline(false);
  await expect(room).toBeVisible({ timeout: 15_000 });
  await expect(picture).toBeHidden();
  await expect(host.getByLabel("Names per person")).toHaveValue("3");
});

test("someone can leave a room that never connects", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);
  const guest = await openPhone(browser);
  await guest.clock.install();
  let silent = false;
  await guest.routeWebSocket(/socket\.io/, (socket) => {
    if (!silent) socket.connectToServer();
  });
  await guest.goto(path);
  await enterNickname(guest, "小明");
  const home = guest.getByRole("button", { name: "Back to home" });
  await guest.getByRole("link", { name: "Back to home" }).click();
  silent = true;

  // First behind the curtain, then on the page of a link.
  for (const enter of [
    () => guest.getByRole("button", { name: "Return to room" }).click(),
    () => guest.goto(path),
  ]) {
    await enter();
    await expect(guest.getByText("Connecting…")).toBeVisible();
    await expect(home).toBeHidden();
    await guest.clock.fastForward(10_000);
    await home.click();
    await expect(guest.getByLabel("Room code")).toBeVisible();
    await expect(guest).toHaveURL("/");
  }
});

test("one browser hosts several rooms, each at its own address", async ({
  page: host,
  context,
  browser,
}) => {
  await openRoom(host);
  const first = new URL(host.url()).pathname;
  expect(first).toBe((await roomPath(host)).replace("/r/", "/host/"));

  // A room that fails to open must not cost the host the one they have.
  const other = await context.newPage();
  await other.goto("/new/fishbowl");
  await other.route("**/api/rooms", (route) => route.abort(), { times: 1 });
  await other.getByRole("button", { name: "Open room" }).click();
  await expect(other.getByRole("alert")).toContainText(
    "Could not reach the server"
  );
  await other.goto("/host");
  await expect(other).toHaveURL(first);

  await openRoom(other);
  const second = new URL(other.url()).pathname;
  expect(second).not.toBe(first);
  for (const [page, path] of [
    [host, first],
    [other, second],
  ] as const) {
    await page.reload();
    await expect(
      page.getByText(path.replace("/host/", ""), { exact: true })
    ).toBeVisible();
  }
  await host.goto("/host");
  await expect(host).toHaveURL(second);

  // The PIN is on the TV for everyone, so it must not be enough to take over.
  const guest = await openPhone(browser);
  await guest.goto(second);
  await expect(guest.getByRole("alert")).toContainText(
    "Only the browser that opened"
  );
});

test("host and guest can go home and return, until the host closes the room", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);
  const pin = path.split("/").at(-1)!;
  const guest = await openPhone(browser);
  await guest.goto(path);
  await enterNickname(guest, "小明");

  for (const page of [host, guest]) {
    await page.getByRole("link", { name: "Back to home" }).click();
    await page.getByRole("button", { name: `Return to room ${pin}` }).click();
  }
  await expect(host.getByText("1 joined")).toBeVisible();
  await expect(guest.getByText("you are in")).toBeVisible();

  await host.getByRole("button", { name: "Close the room" }).click();
  await host.getByRole("button", { name: "Keep it open" }).click();
  await expect(guest.getByText("you are in")).toBeVisible();
  // The room is open in another tab as well, which did not close it.
  const tab = await host.context().newPage();
  await tab.goto(host.url());
  await expect(tab.getByText("1 joined")).toBeVisible();
  await host.getByRole("button", { name: "Close the room" }).click();
  await host.getByRole("button", { name: "Yes, close it" }).click();

  await expect(tab.getByRole("alert")).toContainText("The room is closed");
  await tab.getByRole("button", { name: "Open a new room" }).click();
  await expect(tab).toHaveURL(/new\/fishbowl$/);
  await expect(guest.getByRole("alert")).toContainText("The room is closed");
  await guest.getByRole("button", { name: "Back to home" }).click();
  for (const page of [host, guest]) {
    await expect(page.getByLabel("Room code")).toBeVisible();
    await expect(page.getByText("Last room")).toBeHidden();
  }
});

test("closing the game preview keeps the room code and Fishbowl opens setup", async ({
  page,
}) => {
  await page.goto("/");
  const code = page.getByLabel("Room code");
  await code.fill("123456");
  await page.getByRole("button", { name: "Picture Quiz" }).click();
  const preview = page.getByRole("dialog");
  await expect(preview).toHaveAccessibleName("Picture Quiz");
  await expect(preview).toContainText("zooms out");
  await expect(
    preview.getByRole("button", { name: "Open a room" })
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(code).toHaveValue("123456");
  await page.getByRole("button", { name: "Fishbowl" }).click();
  await preview.getByRole("button", { name: "Open a room" }).click();
  await expect(page).toHaveURL(/new\/fishbowl$/);
  await expect(page.getByLabel("Seconds per turn")).toBeVisible();
});

test("the page can be found under both of its names", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Heureuse Heure.*Fishbowl.*痾呵痾呵/);
  // The Chinese name is for search engines only.
  await expect(page.getByText("痾呵痾呵")).toBeHidden();
  for (const [path, type] of [
    ["/robots.txt", "text/plain"],
    ["/sitemap.xml", "xml"],
    ["/preview.jpg", "image/jpeg"],
  ] as const) {
    const response = await request.get(path);
    expect(response.headers()["content-type"]).toContain(type);
  }
});

test("the last room banner returns the host to the same room", async ({
  page,
}) => {
  await openRoom(page);
  const room = page.url();
  const pin = room.split("/").at(-1)!;
  await page.getByRole("link", { name: "Back to home" }).click();
  await page.getByRole("button", { name: "Open a room" }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  const banner = page.getByRole("button", { name: `Return to room ${pin}` });
  await expect(banner).toContainText(`Last room Return to ${pin}`);
  await banner.click();
  await expect(page).toHaveURL(room);
  await expect(
    page.getByRole("heading", { name: "Join the game!" })
  ).toBeVisible();
});

test("a warning about localhost does not push the start button away", async ({
  page: host,
  baseURL,
}) => {
  await host.goto(baseURL!.replace("play.", ""));
  await host.getByRole("button", { name: "Open a room" }).click();
  await host.getByRole("button", { name: "Open room" }).click();
  await expect(host.getByRole("alert")).toContainText("cannot open localhost");
  await expect(
    host.getByRole("button", { name: "Start", exact: true })
  ).toBeInViewport({ ratio: 1 });
});

import { expect, test } from "@playwright/test";

import { button, expectToFit, openPhone } from "./helpers.ts";

test("a room opened in Chinese takes its guests to Chinese pages", async ({
  page: host,
  browser,
}) => {
  await host.goto("/zh");
  await expect(host).toHaveTitle(/痾呵痾呵.*誰啦 bro/);
  await expect(host.getByRole("img", { name: "痾呵痾呵" })).toBeVisible();
  await expectToFit(host);
  await button(host, "開一局").click();
  await expect(host).toHaveURL(/\/zh\/new\/fishbowl$/);
  await host.getByRole("link", { name: "回首頁" }).click();
  await expect(host).toHaveURL(/\/zh$/);
  await button(host, "開一局").click();
  await host.getByRole("button", { name: "開一局" }).click();
  await expect(host).toHaveURL(/\/zh\/host\/\d{6}$/);
  await expect(host.getByText(/^play\.localhost:\d+\/zh$/)).toBeVisible();
  const pin = (await host.getByText(/^\d{6}$/).textContent())!;

  const phone = await openPhone(browser);
  await phone.goto("/zh");
  await phone.getByLabel("房號").fill(pin);
  await button(phone, "加入").click();
  await expect(phone).toHaveURL(new RegExp(`/zh/r/${pin}$`));
  await phone.getByLabel("你的暱稱").fill("安");
  await button(phone, "加入").click();
  await expect(phone.getByText("進來了！")).toBeVisible();
  // The same room, for a guest who prefers English.
  await phone.goto(`/r/${pin}`);
  await expect(phone.getByText("You are in!")).toBeVisible();

  await host.reload();
  await expect(host.getByText("掃我加入")).toBeVisible();
  await expect(button(host, "安")).toBeVisible();
});

test("search engines find a page for each language", async ({ request }) => {
  for (const [path, language, picture] of [
    ["/", "en", "preview.jpg"],
    ["/zh", "zh-Hant-TW", "preview-zh.jpg"],
    ["/zh/r/123456", "zh-Hant-TW", "preview-zh.jpg"],
  ] as const) {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<html lang="${language}">`);
    expect(html).toContain(`https://uhoh.donkeylee.com/${picture}`);
    expect(html).toContain('hreflang="zh-Hant"');
    const response = await request.get(`/${picture}`);
    expect(response.headers()["content-type"]).toBe("image/jpeg");
  }
});

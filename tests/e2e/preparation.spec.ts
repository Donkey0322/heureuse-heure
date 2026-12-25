import { type Browser, expect, type Page, test } from "@playwright/test";
import { enterNickname, openPhone, openRoom } from "./helpers.ts";

const roomPath = async (host: Page) => {
  const link = await host.getByText(/\/r\/\d{6}$/).textContent();
  return new URL(link!).pathname;
};

async function joinAll(browser: Browser, path: string, nicknames: string[]) {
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

const promptForm = (phone: Page, number: number) =>
  phone.getByRole("region", { name: `第 ${number} 題` });

async function submit(phone: Page, number: number, place: string, action: string) {
  const form = promptForm(phone, number);
  await form.getByLabel("地點").fill(place);
  await form.getByLabel("動作").fill(action);
  await form.getByRole("button", { name: /送出|更新/ }).click();
}

const team = (host: Page, name: string) =>
  host.getByRole("region", { name }).getByRole("listitem");

test("four guests form teams, write prompts and get ready", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  const path = await roomPath(host);
  const phones = await joinAll(browser, path, ["安", "寶", "彩", "丁"]);
  const [an, bao, cai, ding] = phones as [Page, Page, Page, Page];

  // The default number of turns is too high for four guests with one pair.
  await expect(host.getByText("需要 6 題，每人都交滿也只有 4 題")).toBeVisible();

  await expect(team(host, "A 隊")).toHaveText(["安", "彩"]);
  await host.getByRole("button", { name: "彩" }).click();
  const start = host.getByRole("button", { name: "確定分隊，開始出題" });
  await expect(start).toBeDisabled();
  await host.getByRole("button", { name: "寶" }).click();
  await host.reload();
  await expect(team(host, "A 隊")).toHaveText(["安", "寶"]);
  await expect(team(host, "B 隊")).toHaveText(["丁", "彩"]);
  await start.click();

  await expect(an.getByRole("heading", { name: "你在 A 隊" })).toBeVisible();
  await expect(an.getByText("隊友：寶")).toBeVisible();
  await expect(cai.getByRole("heading", { name: "你在 B 隊" })).toBeVisible();

  const late = await openPhone(browser);
  await late.goto(path);
  await late.getByLabel("你的暱稱").fill("戊");
  await late.getByRole("button", { name: "加入" }).click();
  await expect(late.getByRole("heading", { name: "這場先觀戰" })).toBeVisible();

  await submit(an, 1, "夜市", "練瑜伽");
  await expect(an.getByText("已送出")).toBeVisible();
  await submit(bao, 1, "夜市", "吃火鍋");
  await expect(bao.getByRole("alert")).toHaveText(
    "這個地點已經有人出過了，換一個吧。"
  );
  await submit(bao, 1, "圖書館", "吃火鍋");
  await expect(host.getByText("丁：還沒交")).toBeVisible();
  await expect(host.getByText("寶：已交 1 題")).toBeVisible();
  await submit(cai, 1, "捷運車廂", "打太極拳");
  await submit(ding, 1, "游泳池", "包水餃");

  // Editing keeps the same slot, and survives a reload.
  await submit(an, 1, "夜市", "跳芭蕾");
  await expect(an.getByRole("button", { name: "更新" })).toBeDisabled();
  await an.reload();
  await expect(an.getByLabel("動作")).toHaveValue("跳芭蕾");

  await expect(host.getByText("可用題目 4 / 6")).toBeVisible();
  await expect(host.getByText("現在的題目夠每隊玩 1 回合")).toBeVisible();
  const lock = host.getByRole("button", { name: "鎖定題目" });
  await expect(lock).toBeDisabled();
  await host.getByLabel("每隊玩幾回合").fill("1");
  await expect(host.getByText("改了但還沒儲存")).toBeVisible();
  await host.getByRole("button", { name: "儲存設定" }).click();
  await expect(host.getByText("可用題目 4 / 4")).toBeVisible();
  await lock.click();

  await expect(host.getByText("共 2 回合")).toBeVisible();
  for (const phone of phones) {
    await expect(phone.getByText("題目都準備好了")).toBeVisible();
  }
});

test("a higher maximum opens more slots without losing a draft", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { 每人最多出幾題: "2" });
  const phones = await joinAll(browser, await roomPath(host), [
    "安",
    "寶",
    "彩",
    "丁",
  ]);
  const an = phones[0]!;
  await host.getByRole("button", { name: "確定分隊，開始出題" }).click();

  // Only the next empty slot is offered.
  await expect(promptForm(an, 1)).toBeVisible();
  await expect(promptForm(an, 2)).toBeHidden();
  await submit(an, 1, "夜市", "練瑜伽");
  await promptForm(an, 2).getByLabel("地點").fill("機場");

  await host.getByLabel("每人最多出幾題").fill("3");
  await host.getByRole("button", { name: "儲存設定" }).click();
  await expect(an.getByText("最多 3 題")).toBeVisible();
  await expect(promptForm(an, 2).getByLabel("地點")).toHaveValue("機場");
  await submit(an, 2, "機場", "跳繩");
  await expect(promptForm(an, 3)).toBeVisible();

  await host.getByLabel("每人最多出幾題").fill("1");
  await host.getByRole("button", { name: "儲存設定" }).click();
  await expect(host.getByRole("alert")).toHaveText(
    "已經有人交了 2 題，每人題數不能低於 2。"
  );
  await host.getByLabel("每人最多出幾題").fill("2");
  await host.getByRole("button", { name: "儲存設定" }).click();
  await expect(promptForm(an, 3)).toBeHidden();

  await promptForm(an, 1).getByLabel("地點").fill("字".repeat(41));
  await expect(an.getByRole("alert")).toContainText("最多 40 個字");
  await expect(
    promptForm(an, 1).getByRole("button", { name: "更新" })
  ).toBeDisabled();
});

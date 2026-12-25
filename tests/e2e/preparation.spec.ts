import { expect, type Page, test } from "@playwright/test";
import {
  joinAll,
  openPhone,
  openRoom,
  promptForm,
  roomPath,
  submitPrompt as submit,
} from "./helpers.ts";

const team = (host: Page, name: string) =>
  host.getByRole("region", { name }).getByRole("listitem");

test("four guests form teams, write prompts and get ready", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { "Prompts per person": "1" });
  const path = await roomPath(host);
  const phones = await joinAll(browser, path, ["安", "寶", "彩", "丁"]);
  const [an, bao, cai, ding] = phones as [Page, Page, Page, Page];

  // The default number of turns is too high for four guests with one pair.
  await expect(host.getByText("6 needed, but at most 4 possible")).toBeVisible();

  await expect(team(host, "Team A")).toHaveText(["安", "彩"]);
  await host.getByRole("button", { name: "彩" }).click();
  const start = host.getByRole("button", { name: "Lock teams and collect prompts" });
  await expect(start).toBeDisabled();
  await host.getByRole("button", { name: "寶" }).click();
  await host.reload();
  await expect(team(host, "Team A")).toHaveText(["安", "寶"]);
  await expect(team(host, "Team B")).toHaveText(["丁", "彩"]);
  await start.click();

  await expect(an.getByRole("heading", { name: "You are in Team A" })).toBeVisible();
  await expect(an.getByText("With 寶")).toBeVisible();
  await expect(cai.getByRole("heading", { name: "You are in Team B" })).toBeVisible();

  const late = await openPhone(browser);
  await late.goto(path);
  await late.getByLabel("Your nickname").fill("戊");
  await late.getByRole("button", { name: "Join" }).click();
  await expect(late.getByText("You are watching this game")).toBeVisible();

  await submit(an, 1, "夜市", "練瑜伽");
  await expect(an.getByText("Sent. You can change it")).toBeVisible();
  await submit(bao, 1, "夜市", "吃火鍋");
  await expect(bao.getByRole("alert")).toHaveText(
    "Someone already used this place. Try another one."
  );
  await submit(bao, 1, "圖書館", "吃火鍋");
  await expect(host.getByText("丁: nothing yet")).toBeVisible();
  await expect(host.getByText("寶: 1 sent")).toBeVisible();
  await submit(cai, 1, "捷運車廂", "打太極拳");
  await submit(ding, 1, "游泳池", "包水餃");

  // Editing keeps the same slot, and survives a reload.
  await submit(an, 1, "夜市", "跳芭蕾");
  await expect(an.getByRole("button", { name: "Update" })).toBeDisabled();
  await an.reload();
  await expect(an.getByLabel("Action")).toHaveValue("跳芭蕾");

  await expect(host.getByText("Usable prompts: 4 of 6")).toBeVisible();
  await expect(host.getByText("There is enough for 1 turn per team")).toBeVisible();
  const lock = host.getByRole("button", { name: "Lock prompts" });
  await expect(lock).toBeDisabled();
  await host.getByLabel("Turns per team").fill("1");
  await expect(host.getByText("have not saved them")).toBeVisible();
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(host.getByText("Usable prompts: 4 of 4")).toBeVisible();
  await lock.click();

  await expect(host.getByText("2 turns. Prompts are locked")).toBeVisible();
  for (const phone of phones) {
    await expect(phone.getByText("Prompts are ready")).toBeVisible();
  }
});

test("a higher maximum opens more slots without losing a draft", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { "Prompts per person": "2" });
  const phones = await joinAll(browser, await roomPath(host), [
    "安",
    "寶",
    "彩",
    "丁",
  ]);
  const an = phones[0]!;
  await host.getByRole("button", { name: "Lock teams and collect prompts" }).click();

  // Only the next empty slot is offered.
  await expect(promptForm(an, 1)).toBeVisible();
  await expect(promptForm(an, 2)).toBeHidden();
  await submit(an, 1, "夜市", "練瑜伽");
  await promptForm(an, 2).getByLabel("Place").fill("機場");

  await host.getByLabel("Prompts per person").fill("3");
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(an.getByText("at most 3")).toBeVisible();
  await expect(promptForm(an, 2).getByLabel("Place")).toHaveValue("機場");
  await submit(an, 2, "機場", "跳繩");
  await expect(promptForm(an, 3)).toBeVisible();

  await host.getByLabel("Prompts per person").fill("1");
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(host.getByRole("alert")).toHaveText(
    "Someone already sent 2 prompts, so the maximum cannot be lower than that."
  );
  await host.getByLabel("Prompts per person").fill("2");
  await host.getByRole("button", { name: "Save settings" }).click();
  await expect(promptForm(an, 3)).toBeHidden();

  await promptForm(an, 1).getByLabel("Place").fill("字".repeat(41));
  await expect(an.getByRole("alert")).toContainText("at most 40 characters");
  await expect(
    promptForm(an, 1).getByRole("button", { name: "Update" })
  ).toBeDisabled();
});

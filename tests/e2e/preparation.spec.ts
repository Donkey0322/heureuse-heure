import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

import {
  button,
  joinAll,
  lockTeams,
  openPhone,
  openRoom,
  roomPath,
  submitName as submit,
} from "./helpers.ts";

const team = (host: Page, name: string) =>
  host.getByRole("region", { name }).getByRole("listitem");
const names = ["安", "寶", "彩", "丁"];

test("four guests form teams and write names", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { "Names per person": "2" });
  const path = await roomPath(host);
  const phones = await joinAll(browser, path, names);
  const [an, bao, cai, ding] = phones as [Page, Page, Page, Page];

  await expect(team(host, "Team A")).toHaveText(["安", "彩"]);
  await button(host, "彩").click();
  const start = button(host, "Start");
  await expect(start).toBeDisabled();
  await button(host, "寶").click();
  await host.reload();
  await expect(team(host, "Team A")).toHaveText(["安", "寶"]);
  await expect(team(host, "Team B")).toHaveText(["丁", "彩"]);
  // Starting asks first, and those who are late can still get in.
  await start.click();
  await button(host, "Wait for more").click();
  await expect(start).toHaveText("Start with 4 players");
  await lockTeams(host);

  await expect(an.getByText("Team A · with 寶")).toBeVisible();
  await expect(cai.getByText("Team B · with 丁")).toBeVisible();

  const late = await openPhone(browser);
  await late.goto(path);
  await late.getByLabel("Your nickname").fill("戊");
  await button(late, "Join").click();
  await expect(late.getByText("You are watching this game")).toBeVisible();

  await submit(an, 1, "哆啦A夢");
  await expect(an.getByText("1 sent · up to 2")).toBeVisible();
  await submit(bao, 1, "哆啦a夢");
  await expect(bao.getByRole("alert")).toHaveText(
    "Someone already wrote this name. Try another one."
  );
  await submit(bao, 1, "皮卡丘");
  await expect(host.getByText("丁: nothing yet")).toBeVisible();
  await expect(host.getByText("寶: 1 sent")).toBeVisible();
  await submit(cai, 1, "哈利波特");

  // Changing a name keeps its slot, and survives a reload.
  await submit(an, 1, "大雄");
  await expect(button(an, "Update")).toBeHidden();
  await an.reload();
  await expect(an.getByLabel("Name 1")).toHaveValue("大雄");

  const begin = button(host, "Start the game");
  await expect(host.getByText("You need at least 4 names")).toBeVisible();
  await expect(begin).toBeDisabled();
  await submit(ding, 1, "安");
  await expect(host.getByText("4 names in the bowl")).toBeVisible();
  for (const name of ["大雄", "皮卡丘", "哈利波特"]) {
    await expect(host.getByText(name)).toBeHidden();
  }
  await begin.click();
  for (const phone of [...phones, late]) {
    await expect(phone.getByText("Round 1 of 3")).toBeVisible();
  }
  await expect(button(an, "Start the clock")).toBeVisible();
  await expect(bao.getByText("Team A is next")).toBeVisible();
});

test("a higher maximum opens more slots without losing a draft", async ({
  page: host,
  browser,
}) => {
  await openRoom(host, { "Names per person": "2" });
  const phones = await joinAll(browser, await roomPath(host), names);
  const an = phones[0]!;
  await lockTeams(host);

  // Only the next empty slot is offered.
  await expect(an.getByLabel("Name 1")).toBeVisible();
  await expect(an.getByLabel("Name 2")).toBeHidden();
  await submit(an, 1, "大雄");
  await an.getByLabel("Name 2").fill("胖虎");

  await button(host, "Game settings").click();
  await host.getByLabel("Names per person").fill("3");
  await button(host, "Save settings").click();
  await expect(an.getByText("up to 3")).toBeVisible();
  await expect(an.getByLabel("Name 2")).toHaveValue("胖虎");
  await submit(an, 2, "胖虎");
  await expect(an.getByLabel("Name 3")).toBeVisible();

  await host.getByLabel("Names per person").fill("1");
  await button(host, "Save settings").click();
  await expect(host.getByRole("alert")).toHaveText(
    "Someone already sent 2 names, so the maximum cannot be lower than that."
  );
  await host.getByLabel("Names per person").fill("2");
  await button(host, "Save settings").click();
  await expect(an.getByLabel("Name 3")).toBeHidden();

  await an.getByLabel("Name 1").fill("字".repeat(41));
  await expect(an.getByRole("alert")).toContainText("at most 40 characters");
  await expect(button(an, "Update")).toBeDisabled();
});

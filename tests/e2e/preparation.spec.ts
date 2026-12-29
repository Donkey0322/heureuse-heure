import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

import {
  button,
  changeName,
  expectToFit,
  joinAll,
  lockTeams,
  openPhone,
  openRoom,
  roomPath,
  startGame,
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
  await expect(host.getByRole("dialog").getByRole("listitem")).toHaveText([
    "安",
    "寶",
    "丁",
    "彩",
  ]);
  await button(host, "Wait for more").click();
  await expect(start).toHaveText("Start with 4 players");
  await lockTeams(host);

  await expect(an.getByText("Team A · with 寶")).toBeVisible();
  await expect(cai.getByText("Team B · with 丁")).toBeVisible();

  const late = await openPhone(browser);
  await late.goto(path);
  await late.getByLabel("Your nickname").fill("戊");
  await button(late, "Join").click();
  await expect(
    late.getByRole("heading", { name: "You are watching" })
  ).toBeVisible();
  await expect(
    late.getByText("0 of 4 players have written names")
  ).toBeVisible();
  await expectToFit(late);

  await submit(an, 1, "哆啦A夢");
  await expect(an.getByRole("heading", { name: "Another one?" })).toBeVisible();
  await expect(an.getByText("2 of 2")).toBeVisible();
  await expect(an.getByLabel("Name 2")).toHaveValue("");
  await expectToFit(an);
  await submit(bao, 1, "哆啦a夢");
  await expect(bao.getByRole("alert")).toHaveText(
    "Someone already wrote this Try another name"
  );
  await bao.getByLabel("Name 1").fill("皮卡丘");
  await expect(bao.getByRole("alert")).toBeHidden();
  await submit(bao, 1, "皮卡丘");
  const progress = (name: string) =>
    host.getByRole("listitem").filter({ hasText: name }).getByRole("img");
  await expect(progress("丁")).toHaveAccessibleName("0 of 2 sent");
  await expect(progress("寶")).toHaveAccessibleName("1 of 2 sent");
  await submit(cai, 1, "哈利波特");

  // Changing a name keeps its slot, and survives a reload.
  await changeName(an, "哆啦A夢", "大雄");
  await expect(an.getByRole("dialog")).toBeHidden();
  await an.reload();
  await expect(button(an, "大雄")).toBeVisible();
  await expect(button(an, "哆啦A夢")).toBeHidden();

  await expect(host.getByText("1 more name to start")).toBeVisible();
  await expect(start).toBeDisabled();
  await expect(
    late.getByText("3 of 4 players have written names")
  ).toBeVisible();
  await submit(ding, 1, "安");
  await expect(host.getByText("4 names in the bowl")).toBeVisible();
  for (const name of ["大雄", "皮卡丘", "哈利波特"]) {
    await expect(host.getByText(name)).toBeHidden();
  }
  // Starting asks first, and shows who has yet to send something.
  await start.click();
  await expect(host.getByText("Nothing in the bowl yet from")).toBeHidden();
  await button(host, "Wait for more").click();
  await submit(ding, 2, "小叮噹");
  await expect(ding.getByRole("heading", { name: "All done!" })).toBeVisible();
  await expect(start).toHaveText("Start with 5 names");
  await startGame(host);
  for (const phone of [...phones, late]) {
    await expect(
      phone.getByRole("heading", { name: "Describe it" })
    ).toBeVisible();
  }
  await expect(button(an, "Start the clock")).toBeVisible();
  await expect(bao.getByText("Get ready to guess!")).toBeVisible();
  await expect(cai.getByText("Team A is next")).toBeVisible();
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
  await expect(an.getByText("2 of 3")).toBeVisible();
  await expect(an.getByLabel("Name 2")).toHaveValue("胖虎");
  // A pasted line break is only a space, and never ends up in the name.
  await an.getByLabel("Name 2").fill("胖虎\n技安");
  await expect(an.getByLabel("Name 2")).toHaveValue("胖虎 技安");
  await submit(an, 2, "胖虎");
  await expect(an.getByLabel("Name 3")).toBeVisible();

  await host.getByLabel("Names per person").fill("1");
  await button(host, "Save settings").click();
  await expect(host.getByRole("alert")).toHaveText(
    "Someone already sent 2 names Choose 2 or more"
  );
  // Closing the settings without saving keeps the game from starting.
  await host.keyboard.press("Escape");
  await expect(host.getByText("not saved yet")).toBeVisible();
  await expect(button(host, "Start")).toBeInViewport({ ratio: 1 });
  await button(host, "Game settings").click();
  await host.getByLabel("Names per person").fill("2");
  await button(host, "Save settings").click();
  await expect(an.getByLabel("Name 3")).toBeHidden();

  await button(an, "大雄").click();
  await an.getByLabel("Name 1").fill("字".repeat(41));
  await expect(an.getByRole("alert")).toContainText("At most 40 characters");
  await expect(button(an, "Change it")).toBeDisabled();
  // Closing the dialog leaves the name as it was.
  await button(an, "Close").click();
  await button(an, "大雄").click();
  await expect(an.getByLabel("Name 1")).toHaveValue("大雄");
});

test("the host removes a player, who can scan the code to return", async ({
  page: host,
  browser,
}) => {
  await openRoom(host);
  await expect(button(host, "Remove a player")).toBeHidden();
  const path = await roomPath(host);
  const [mia, leo] = (await joinAll(browser, path, ["Mia", "Leo"])) as [
    Page,
    Page,
  ];
  const dialog = host.getByRole("dialog");
  await button(host, "Remove a player").click();
  await dialog.getByRole("button", { name: "Mia" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Remove Mia?" })
  ).toBeVisible();
  // A slip of the finger removes nobody.
  await dialog.getByRole("button", { name: "Keep them" }).click();
  await expect(dialog.getByRole("listitem")).toHaveText(["Mia", "Leo"]);
  await dialog.getByRole("button", { name: "Mia" }).click();
  await dialog.getByRole("button", { name: "Yes, remove" }).click();
  // Ready for the next one.
  await expect(dialog.getByRole("listitem")).toHaveText(["Leo"]);

  await expect(
    mia.getByRole("heading", { name: "The host removed you" })
  ).toBeVisible();
  // Longer than the pause before a lost connection returns.
  await mia.waitForTimeout(2_500);
  await expect(
    mia.getByRole("heading", { name: "The host removed you" })
  ).toBeVisible();
  await expect(leo.getByText("you are in")).toBeVisible();

  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(team(host, "Team A")).toHaveText(["Leo"]);
  await button(mia, "Back to home").click();
  await expect(button(mia, "Open a room")).toBeVisible();
  await mia.goto(path);
  await mia.getByLabel("Your nickname").fill("Mia");
  await button(mia, "Join").click();
  await expect(mia.getByText("you are in")).toBeVisible();
  await expect(team(host, "Team B")).toHaveText(["Mia"]);
});

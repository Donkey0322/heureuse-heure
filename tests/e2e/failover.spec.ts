import { expect, test } from "@playwright/test";

import { CONTROL_PORT } from "../../playwright.config.ts";

import { guess, prepare, score, secret, start } from "./helpers.ts";

const killReplica = () =>
  fetch(`http://localhost:${CONTROL_PORT}`, { method: "POST" });

test("a turn survives losing each server in turn", async ({
  page: host,
  browser,
}) => {
  const { an, bao, cai } = await prepare(host, browser, "60");
  const name = await start(an);
  const everyone = [host, an, bao, cai];

  await killReplica();
  await expect(secret(an)).toHaveText(name);
  await guess(an);
  for (const page of everyone.filter((page) => page !== an)) {
    await expect(score(page, "A")).toHaveText("1");
  }

  // By now every device is on the other server. Lose that one as well.
  await killReplica();
  await guess(an);
  for (const page of everyone.filter((page) => page !== an)) {
    await expect(score(page, "A")).toHaveText("2");
    await expect(page.getByText("Connection lost")).toBeHidden();
  }
  await expect(an.getByText("2 guessed so far")).toBeVisible();
  await host.reload();
  await expect(score(host, "A")).toHaveText("2");
});

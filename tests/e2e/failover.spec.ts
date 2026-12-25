import { expect, type Page, test } from "@playwright/test";
import { startFirstTurn } from "./helpers.ts";
import { CONTROL_PORT } from "../../playwright.config.ts";

const scene = (page: Page) => page.getByRole("region", { name: "Scene" });
const killReplica = () =>
  fetch(`http://localhost:${CONTROL_PORT}`, { method: "POST" });

test("a turn survives losing each server in turn", async ({
  page: host,
  browser,
}) => {
  const { an, bao, cai } = await startFirstTurn(host, browser);

  // The projector opens on another computer, from the host's link.
  await host.getByRole("button", { name: "Create a projector link" }).click();
  const link = host.getByRole("link", { name: "Open the projector view" });
  const projector = await (await browser.newContext()).newPage();
  await projector.goto((await link.getAttribute("href"))!);
  await expect(projector.getByRole("timer")).toBeVisible();
  expect(projector.url()).not.toContain("#");
  await expect(scene(projector)).not.toContainText(/地點|動作/);

  const secrets = await scene(an).getByRole("definition").allTextContents();
  const everyone = [host, an, bao, cai, projector];

  await killReplica();
  await host.getByRole("button", { name: "Place guessed" }).click();
  for (const page of everyone) {
    await expect(scene(page)).toContainText(`✓ Guessed${secrets[0]}`);
  }
  await expect(scene(an).getByRole("definition")).toHaveText(secrets);
  await expect(scene(projector)).not.toContainText("動作");

  // By now every device is on the other server. Lose that one as well.
  await killReplica();
  await host.getByRole("button", { name: "Action guessed" }).click();
  for (const page of everyone) {
    await expect(page.getByText("Team A: 3 points")).toBeVisible();
    await expect(page.getByText("Connection lost")).toBeHidden();
  }
  await projector.reload();
  await expect(projector.getByText("Team A: 3 points")).toBeVisible();
});

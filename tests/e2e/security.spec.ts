import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

import {
  enterNickname,
  expectToFit,
  openPhone,
  openRoom,
  roomPath,
} from "./helpers.ts";

/** Collects what the browser refuses because of the website's own policy. */
function watchPolicy(page: Page) {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/content security policy/i.test(message.text())) {
      violations.push(message.text());
    }
  });
  return violations;
}

test("the content security policy allows all that the website needs", async ({
  page: host,
  browser,
}) => {
  const phone = await openPhone(browser);
  const violations = [host, phone].map(watchPolicy);

  const response = await host.goto("/");
  expect(response!.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'"
  );
  await openRoom(host);
  await phone.goto(await roomPath(host));
  await enterNickname(phone, "Mia");
  await expect(host.getByText("Mia").first()).toBeVisible();
  await expectToFit(host);
  expect(violations.flat()).toEqual([]);

  // Proves that the policy is in force, and that this test would notice.
  await host.evaluate("fetch('https://example.com').catch(() => undefined)");
  await expect.poll(() => violations[0]!.length).toBeGreaterThan(0);
});

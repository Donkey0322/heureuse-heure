import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import App from "../../src/app/App";
import { text } from "../../src/app/text";
import { catalog } from "../../src/constants/catalog";

it("lists every game and marks unfinished ones", () => {
  const html = renderToStaticMarkup(<App />);
  for (const game of catalog) expect(html).toContain(game.title);
  const unfinished = catalog.filter((game) => !game.available).length;
  expect(html.split(text.home.comingSoon).length - 1).toBe(unfinished);
});

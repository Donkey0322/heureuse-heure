import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { catalog } from "@/constants/catalog";

import App from "@/app/App";
import { text } from "@/app/text";

it("lists every game and marks unfinished ones", () => {
  const html = renderToStaticMarkup(<App />);
  for (const game of catalog) expect(html).toContain(text.games[game.id].title);
  const unfinished = catalog.filter((game) => !game.available).length;
  // On the card and in its preview.
  expect(html.split(text.home.comingSoon).length - 1).toBe(unfinished * 2);
});

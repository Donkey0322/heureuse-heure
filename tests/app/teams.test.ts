import { expect, it } from "vitest";

import { placeGuests, switchTeam } from "../../src/app/games/fishbowl/teams";

it("adds each newcomer to the smaller team", () => {
  expect(placeGuests([], ["1", "2", "3", "4", "5"])).toEqual([
    ["1", "3", "5"],
    ["2", "4"],
  ]);
});

it("keeps the host's arrangement when more guests join", () => {
  const arranged = switchTeam(placeGuests([], ["1", "2", "3", "4"]), "1");
  expect(arranged).toEqual([["3"], ["2", "4", "1"]]);
  expect(placeGuests(arranged, ["1", "2", "3", "4", "5", "6"])).toEqual([
    ["3", "5", "6"],
    ["2", "4", "1"],
  ]);
});

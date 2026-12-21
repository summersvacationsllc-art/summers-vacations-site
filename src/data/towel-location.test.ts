import assert from "node:assert/strict";
import test from "node:test";
import {
  TOWEL_LOCATION_SLEEPS_SIX,
  TOWEL_LOCATION_SUITE,
  TOWEL_LOCATIONS,
  publishedTowelLocation,
  towelLocationCardHtml,
} from "./towel-location";

const SLEEPS_SIX = [
  "woodland-retreat",
  "the-penthouse",
  "rustic-ozark-retreat",
  "remodeled-condo",
  "the-whistle-stop",
];

test("sleeps-six units publish the shared towel card", () => {
  for (const id of SLEEPS_SIX) {
    assert.deepEqual(publishedTowelLocation(id), {
      ...TOWEL_LOCATION_SLEEPS_SIX,
      show: true,
    });
  }
});

test("Silver Dollar Suite publishes the four-set exception", () => {
  assert.deepEqual(publishedTowelLocation("silver-dollar-suite"), {
    ...TOWEL_LOCATION_SUITE,
    show: true,
  });
  assert.notEqual(TOWEL_LOCATION_SUITE.body, TOWEL_LOCATION_SLEEPS_SIX.body);
  assert.notEqual(TOWEL_LOCATION_SUITE.checkout, TOWEL_LOCATION_SLEEPS_SIX.checkout);
});

test("Klein house, Haven, and Double Condo have no towel card", () => {
  for (const id of [
    "silver-dollar-city-adventure-escape",
    "branson-family-haven",
    "double-condo",
  ]) {
    assert.equal(TOWEL_LOCATIONS[id], undefined);
    assert.equal(publishedTowelLocation(id), undefined);
  }
});

test("card html bolds only the At checkout label", () => {
  const html = towelLocationCardHtml(TOWEL_LOCATION_SLEEPS_SIX);
  assert.match(html, /<strong>At checkout:<\/strong> Leave your used towels on the hallway bathroom shower floor\./);
  assert.match(html, /six sets in all\.<br><br>/);
});

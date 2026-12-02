import {
  dropIndex,
  edgeSpeed,
  itemTop,
  listHeight,
  moveItem,
  settleOffset,
} from "./drop-index";

// Tops at 0, 110 and 320; centres at 50, 210 and 345
const HEIGHTS = [100, 200, 50];
const GAP = 10;

describe("dropIndex", () => {
  it.each([
    ["stays put without a drag", 0, 0, 0],
    ["stays put before passing a centre", 0, 110, 0],
    ["swaps once past the next centre", 0, 111, 1],
    ["moves down past several items", 0, 246, 2],
    ["moves up past several items", 2, -271, 0],
    ["moves up past one item", 2, -111, 1],
    ["lets a tall item reach the top of the list", 1, -110, 0],
    ["lets a tall item reach the bottom of the list", 1, 60, 2],
    ["stops at the top", 1, -5000, 0],
    ["stops at the bottom", 1, 5000, 2],
  ])("%s", (_label, from, translation, expected) => {
    expect(dropIndex(HEIGHTS, GAP, from, translation)).toBe(expected);
  });
});

describe("settleOffset", () => {
  it.each([
    [0, 0, 0],
    [0, 2, 270],
    [2, 0, -320],
    [1, 2, 60],
    [1, 0, -110],
  ])("from %i to %i is %i", (from, to, expected) => {
    expect(settleOffset(HEIGHTS, GAP, from, to)).toBe(expected);
  });
});

describe("itemTop and listHeight", () => {
  it("stacks items with the gap between them", () => {
    expect([0, 1, 2].map((index) => itemTop(HEIGHTS, GAP, index))).toEqual([
      0, 110, 320,
    ]);
    expect(listHeight(HEIGHTS, GAP)).toBe(370);
    expect(listHeight([], GAP)).toBe(0);
  });
});

describe("edgeSpeed", () => {
  // A visible list from 100 to 900, with 80-point edge zones
  it.each([
    ["doesn't scroll away from the edges", 500, 0],
    ["doesn't scroll at the zone's inner boundary", 180, 0],
    ["scrolls up slowly just inside the top zone", 160, -3.5],
    ["scrolls up fastest at the top edge", 100, -14],
    ["scrolls up fastest past the top edge", 40, -14],
    ["scrolls down slowly just inside the bottom zone", 840, 3.5],
    ["scrolls down fastest at the bottom edge", 900, 14],
  ])("%s", (_label, fingerY, expected) => {
    expect(edgeSpeed(fingerY, 100, 900)).toBeCloseTo(expected);
  });

  it("shrinks the zones on a short list so they never overlap", () => {
    // 200 tall: 50-point zones
    expect(edgeSpeed(160, 100, 300)).toBe(0);
    expect(edgeSpeed(125, 100, 300)).toBeCloseTo(-7);
  });
});

describe("moveItem", () => {
  it("moves an item down or up without changing the original", () => {
    const items = ["a", "b", "c"];

    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(items, 2, 0)).toEqual(["c", "a", "b"]);
    expect(items).toEqual(["a", "b", "c"]);
  });
});

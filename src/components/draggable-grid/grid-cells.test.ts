import { cellOffset, gridDropIndex, gridHeight } from "./grid-cells";

// Two columns of 100×150 cells with a 10-point gap: columns at x 0 and 110,
// rows at y 0, 160 and 320
const CELL = { width: 100, height: 150 };
const GAP = 10;
const COLUMNS = 2;

describe("cellOffset", () => {
  it.each([
    [0, 0, 0],
    [1, 110, 0],
    [2, 0, 160],
    [5, 110, 320],
  ])("places cell %i at x %i, y %i", (index, x, y) => {
    expect(cellOffset(index, COLUMNS, CELL, GAP)).toEqual({ x, y });
  });
});

describe("gridDropIndex", () => {
  // Five tiles: two full rows and one tile alone on the last row
  const COUNT = 5;

  it.each([
    ["stays put without a drag", 0, 0, 0, 0],
    ["stays put until its centre passes the middle of the gap", 0, 54, 0, 0],
    ["moves right once its centre crosses the gap", 0, 56, 0, 1],
    ["moves down once its centre crosses the gap", 0, 0, 86, 2],
    ["stays in its row short of the gap", 0, 0, 79, 0],
    ["moves diagonally", 0, 110, 160, 3],
    ["moves up and left", 3, -110, -160, 0],
    ["lands on the last tile past the end of the grid", 0, 5000, 5000, 4],
    ["lands on the last tile over the empty cell beside it", 4, 110, 0, 4],
    ["stops at the first tile", 4, -5000, -5000, 0],
  ])("%s", (_label, from, x, y, expected) => {
    expect(gridDropIndex(from, { x, y }, COUNT, COLUMNS, CELL, GAP)).toBe(
      expected,
    );
  });
});

describe("gridHeight", () => {
  it.each([
    ["is zero when empty", 0, 0],
    ["is one cell for a single tile", 1, 150],
    ["is one row for a full row", 2, 150],
    ["counts a part-filled last row", 5, 470],
  ])("%s", (_label, count, expected) => {
    expect(gridHeight(count, COLUMNS, CELL.height, GAP)).toBe(expected);
  });
});

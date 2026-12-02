/** The size every cell in a grid shares. */
export type CellSize = { width: number; height: number };

/** The top-left corner of the cell at `index`, filling rows left to right. */
export function cellOffset(
  index: number,
  columns: number,
  cell: CellSize,
  gap: number,
): { x: number; y: number } {
  "worklet";
  return {
    x: (index % columns) * (cell.width + gap),
    y: Math.floor(index / columns) * (cell.height + gap),
  };
}

/** `value`, kept between `min` and `max`. */
export function clamp(value: number, min: number, max: number): number {
  "worklet";
  return Math.min(Math.max(value, min), max);
}

/**
 * Where a dragged tile would land: the cell under its centre, with the
 * boundary between cells halfway across the gap. Past the last tile it lands
 * last, as there's nothing to swap with there.
 */
export function gridDropIndex(
  from: number,
  translation: { x: number; y: number },
  count: number,
  columns: number,
  cell: CellSize,
  gap: number,
): number {
  "worklet";
  const start = cellOffset(from, columns, cell, gap);
  const centreX = start.x + cell.width / 2 + translation.x;
  const centreY = start.y + cell.height / 2 + translation.y;
  const rows = Math.ceil(count / columns);

  const column = clamp(
    Math.floor((centreX + gap / 2) / (cell.width + gap)),
    0,
    columns - 1,
  );
  const row = clamp(
    Math.floor((centreY + gap / 2) / (cell.height + gap)),
    0,
    rows - 1,
  );
  return clamp(row * columns + column, 0, count - 1);
}

/** The height of `count` cells laid out in rows with `gap` between them. */
export function gridHeight(
  count: number,
  columns: number,
  cellHeight: number,
  gap: number,
): number {
  "worklet";
  const rows = Math.ceil(count / columns);
  return rows === 0 ? 0 : rows * cellHeight + (rows - 1) * gap;
}

/**
 * Where a dragged item would land. Items swap once the dragged item's leading
 * edge passes their centre. Comparing centres instead would stop a tall item
 * reaching either end, as it can't be dragged outside the list.
 */
export function dropIndex(
  heights: readonly number[],
  gap: number,
  from: number,
  translation: number,
): number {
  "worklet";
  let top = 0;
  const centres: number[] = [];
  for (const height of heights) {
    centres.push(top + height / 2);
    top += height + gap;
  }

  const draggedTop = centres[from] - heights[from] / 2 + translation;
  const draggedBottom = draggedTop + heights[from];
  let to = from;
  for (let index = 0; index < centres.length; index += 1) {
    if (index < from && draggedTop < centres[index]) {
      to -= 1;
    } else if (index > from && draggedBottom > centres[index]) {
      to += 1;
    }
  }
  return to;
}

/** How far an item at `from` travels to sit at `to`, the items between closing up. */
export function settleOffset(
  heights: readonly number[],
  gap: number,
  from: number,
  to: number,
): number {
  "worklet";
  let offset = 0;
  for (let index = from + 1; index <= to; index += 1) {
    offset += heights[index] + gap;
  }
  for (let index = to; index < from; index += 1) {
    offset -= heights[index] + gap;
  }
  return offset;
}

/** A copy of `items` with the item at `from` moved to `to`. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  "worklet";
  const moved = [...items];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);
  return moved;
}

/** The top of the item at `index`, laid out in order with `gap` between items. */
export function itemTop(
  heights: readonly number[],
  gap: number,
  index: number,
): number {
  "worklet";
  let top = 0;
  for (let i = 0; i < index; i += 1) {
    top += heights[i] + gap;
  }
  return top;
}

/** The height of a list of items with `gap` between them. */
export function listHeight(heights: readonly number[], gap: number): number {
  "worklet";
  return heights.length === 0
    ? 0
    : itemTop(heights, gap, heights.length - 1) + heights[heights.length - 1];
}

/** How close to the edge of the visible list a dragged card starts it scrolling. */
export const EDGE_ZONE = 80;
const MAX_SPEED = 14;

/**
 * Points per frame to scroll while a dragged card's finger is at `fingerY`:
 * negative scrolls up. Faster the deeper the finger is into an edge zone.
 */
export function edgeSpeed(fingerY: number, top: number, bottom: number): number {
  "worklet";
  const zone = Math.min(EDGE_ZONE, (bottom - top) / 4);
  if (fingerY < top + zone) {
    return -MAX_SPEED * Math.min(1, (top + zone - fingerY) / zone);
  }
  if (fingerY > bottom - zone) {
    return MAX_SPEED * Math.min(1, (fingerY - (bottom - zone)) / zone);
  }
  return 0;
}

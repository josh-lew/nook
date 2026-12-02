import type { HobbyType } from "./types";

/**
 * How a list is ordered. `my_order` is the maker's ranking; `completed` (most
 * recently completed first) is only for the Completed Stage.
 */
export type ListSort = "my_order" | "newest" | "oldest" | "title" | "completed";

/** The sorts every list offers. */
export type IdeaSort = Exclude<ListSort, "completed">;

/** How a list is filtered and sorted. No hobby means every hobby; no sort means my order. */
export type ListQuery<Sort extends ListSort = ListSort> = {
  hobby?: HobbyType | null;
  sort?: Sort;
};

type SortableRow = {
  id: string;
  title: string;
  created_at: string;
  completed_at?: string | null;
};

type Compare<T> = (a: T, b: T) => number;

function time(value: string | null | undefined): number {
  return value ? new Date(value).getTime() : Number.NEGATIVE_INFINITY;
}

const newestFirst: Compare<SortableRow> = (a, b) =>
  time(b.created_at) - time(a.created_at);

const COMPARE: Record<Exclude<ListSort, "my_order">, Compare<SortableRow>> = {
  newest: newestFirst,
  oldest: (a, b) => time(a.created_at) - time(b.created_at),
  title: (a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) ||
    newestFirst(a, b),
  // Rows without a completion date sink to the bottom
  completed: (a, b) =>
    time(b.completed_at) - time(a.completed_at) || newestFirst(a, b),
};

/** Sorts a copy of `rows`; `myOrder` is the list's own ranking. */
export function sortRows<T extends SortableRow>(
  rows: readonly T[],
  sort: ListSort,
  myOrder: Compare<T>,
): T[] {
  return [...rows].sort(sort === "my_order" ? myOrder : COMPARE[sort]);
}

import { supabase } from "../supabase";
import type {
  DataResult,
  ProjectStatus,
  ProjectsSupabaseClient,
} from "./types";

type RankedRow = {
  id: string;
  status: ProjectStatus;
  paused_at: string | null;
  plan_order: number | null;
};

const CHANGED_ELSEWHERE =
  "This list changed elsewhere. Reload and try again.";

/**
 * Rewrites the ranks of one list: Ideas, Planning, Active, Paused or
 * Completed. Every id
 * must be in the same list. Ranked items missing from `orderedIds` (added
 * elsewhere since it was loaded) stay below it, in their own order.
 */
export async function reorderList(
  orderedIds: readonly string[],
  client: ProjectsSupabaseClient = supabase as unknown as ProjectsSupabaseClient,
): Promise<DataResult<null>> {
  if (orderedIds.length === 0) {
    return { data: null, error: null };
  }

  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError) {
    return { data: null, error: userError.message };
  }

  if (!user) {
    return { data: null, error: "You must be signed in to reorder a list." };
  }

  const { data, error: readError } = await client
    .from("projects")
    .select("id, status, paused_at, plan_order")
    .eq("user_id", user.id)
    .in("status", ["idea", "planning", "in_progress", "completed"])
    .is("deleted_at", null);

  if (readError) {
    return { data: null, error: readError.message };
  }

  const rows = (data ?? []) as RankedRow[];
  const first = rows.find((row) => row.id === orderedIds[0]);

  if (!first) {
    return { data: null, error: CHANGED_ELSEWHERE };
  }

  const paused = first.paused_at !== null;
  const list = new Map(
    rows
      .filter(
        (row) =>
          row.status === first.status && (row.paused_at !== null) === paused,
      )
      .map((row) => [row.id, row]),
  );
  const ids = new Set(orderedIds);

  if (ids.size !== orderedIds.length || orderedIds.some((id) => !list.has(id))) {
    return { data: null, error: CHANGED_ELSEWHERE };
  }

  const rest = [...list.values()]
    .filter((row) => !ids.has(row.id) && row.plan_order !== null)
    .sort((a, b) => a.plan_order! - b.plan_order!)
    .map((row) => row.id);

  const writes = [...orderedIds, ...rest]
    .map((id, rank) => ({ id, rank }))
    .filter(({ id, rank }) => list.get(id)?.plan_order !== rank);

  const results = await Promise.all(
    writes.map(({ id, rank }) => {
      const update = client
        .from("projects")
        .update({ plan_order: rank })
        .eq("id", id)
        .eq("user_id", user.id)
        // Guards against the item leaving the list in between the read and the write
        .eq("status", first.status);

      return (
        paused
          ? update.not("paused_at", "is", null)
          : update.is("paused_at", null)
      )
        .select("id")
        .maybeSingle();
    }),
  );

  const failed = results.find((result) => result.error);
  if (failed?.error) {
    return { data: null, error: failed.error.message };
  }

  if (results.some((result) => !result.data)) {
    return { data: null, error: CHANGED_ELSEWHERE };
  }

  return { data: null, error: null };
}

import { nextRank } from "./next-rank";
import type { DataResult, ProjectsSupabaseClient, Stage } from "./types";

/**
 * The rank that places a Project at the top or bottom of a Stage's list.
 * In progress has two lists, Active and Paused, ranked separately.
 */
export async function rankAt(
  end: "top" | "bottom",
  userId: string,
  stage: Stage,
  paused: boolean,
  client: ProjectsSupabaseClient,
): Promise<DataResult<number>> {
  const query = client
    .from("projects")
    .select("plan_order")
    .eq("user_id", userId)
    .eq("status", stage);

  const { data: rankRows, error } = await (paused
    ? query.not("paused_at", "is", null)
    : query.is("paused_at", null)
  ).is("deleted_at", null);

  if (error) {
    return { data: null, error: error.message };
  }

  if (end === "bottom") {
    return { data: nextRank(rankRows), error: null };
  }

  const ranks = ((rankRows ?? []) as { plan_order: number | null }[])
    .map((row) => row.plan_order)
    .filter((rank): rank is number => rank !== null);
  return {
    data: ranks.length > 0 ? Math.min(...ranks) - 1 : 0,
    error: null,
  };
}

/**
 * The rank for a Project entering a Stage, by a Stage change or by being
 * created there. It lands Active, at the bottom of the ranking, except in
 * Completed, which shows the latest work first, so it lands at the top.
 */
export function rankOnEntering(
  userId: string,
  stage: Stage,
  client: ProjectsSupabaseClient,
): Promise<DataResult<number>> {
  return rankAt(
    stage === "completed" ? "top" : "bottom",
    userId,
    stage,
    false,
    client,
  );
}

import { supabase } from "../supabase";
import { rankAt } from "./rank-at";
import type {
  DataResult,
  InsertProjectInput,
  ProjectsSupabaseClient,
} from "./types";

/**
 * Creates a Project directly, without an Idea. Only the title, hobby and Stage
 * are asked for; everything else is added on the Project's screen.
 */
export async function insertProject(
  input: InsertProjectInput,
  client: ProjectsSupabaseClient = supabase as unknown as ProjectsSupabaseClient,
): Promise<DataResult<{ id: string }>> {
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError) {
    return { data: null, error: userError.message };
  }

  if (!user) {
    return { data: null, error: "You must be signed in to create a project." };
  }

  // Like a Stage change: a new Project joins the bottom of its Stage's Active
  // ranking, except Completed, which shows the latest work first.
  // completed_at is stamped by a trigger (12_completed_at.sql) on insert.
  const { data: planOrder, error: rankError } = await rankAt(
    input.stage === "completed" ? "top" : "bottom",
    user.id,
    input.stage,
    false,
    client,
  );

  if (planOrder === null) {
    return { data: null, error: rankError };
  }

  const { data, error } = await client
    .from("projects")
    .insert({
      user_id: user.id,
      title: input.title,
      hobby_type: input.hobby_type,
      status: input.stage,
      plan_order: planOrder,
    })
    .select("id")
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  if (!data?.id) {
    return { data: null, error: "Project was created but no id was returned." };
  }

  return { data: { id: data.id }, error: null };
}

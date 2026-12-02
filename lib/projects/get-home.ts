import { supabase } from "../supabase";
import {
  compareProjectRank,
  mapProjectListRow,
  type ProjectListItem,
  type ProjectListRow,
} from "./get-projects-by-status";
import {
  compareIdeaRank,
  mapIdeaListRow,
  type IdeaListItem,
} from "./get-ideas";
import { sortRows } from "./list-query";
import type {
  DataResult,
  ListSort,
  ProjectStatus,
  ProjectsSupabaseClient,
} from "./types";

/** Ideas and Projects come back together; an Idea's row has no Stage. */
type HomeRow = Omit<ProjectListRow, "status"> & { status: ProjectStatus };

function isProjectRow(row: HomeRow): row is ProjectListRow {
  return row.status !== "idea";
}

/** How many items each Home carousel shows; "See all" has the rest. */
export const HOME_CAROUSEL_LIMIT = 10;

/** The carousels on Home. */
export type Home = {
  inProgress: ProjectListItem[];
  upNext: ProjectListItem[];
  ideas: IdeaListItem[];
  recentlyCompleted: ProjectListItem[];
};

export async function getHome(
  client: ProjectsSupabaseClient = supabase as unknown as ProjectsSupabaseClient,
): Promise<DataResult<Home>> {
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError) {
    return { data: null, error: userError.message };
  }

  if (!user) {
    return { data: null, error: "You must be signed in to view projects." };
  }

  const { data, error } = await client
    .from("projects")
    .select(
      `
      id,
      title,
      hobby_type,
      status,
      created_at,
      plan_order,
      paused_at,
      completed_at,
      project_photos ( id, image_url, created_at, is_primary ),
      project_materials ( id, name, is_selected, created_at ),
      pattern_options ( id, is_selected ),
      pattern_files ( id )
    `,
    )
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (error) {
    return { data: null, error: error.message };
  }

  const rows = (data ?? []) as HomeRow[];
  const projectRows = rows.filter(isProjectRow);
  const projects = (
    keep: (row: ProjectListRow) => boolean,
    sort: ListSort = "my_order",
  ) =>
    sortRows(projectRows.filter(keep), sort, compareProjectRank)
      .slice(0, HOME_CAROUSEL_LIMIT)
      .map(mapProjectListRow);

  return {
    data: {
      inProgress: projects(
        (row) => row.status === "in_progress" && !row.paused_at,
      ),
      upNext: projects((row) => row.status === "planning"),
      ideas: sortRows(
        rows.filter((row) => row.status === "idea"),
        "my_order",
        compareIdeaRank,
      )
        .slice(0, HOME_CAROUSEL_LIMIT)
        .map(mapIdeaListRow),
      recentlyCompleted: projects(
        (row) => row.status === "completed",
        "completed",
      ),
    },
    error: null,
  };
}

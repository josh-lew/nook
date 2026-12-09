import { supabase } from "../supabase";
import {
  compareProjectRank,
  mapProjectListRow,
  PROJECT_LIST_COLUMNS,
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

/**
 * Ideas and Projects come back together in one query, and are split here so
 * no Project carousel ever shows an Idea (ADR-0001). An Idea's row has no Stage.
 */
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
    .select(PROJECT_LIST_COLUMNS)
    .eq("user_id", user.id)
    .is("deleted_at", null);

  if (error) {
    return { data: null, error: error.message };
  }

  const rows = (data ?? []) as HomeRow[];
  const projectRows = rows.filter(isProjectRow);
  const topProjects = (
    keep: (row: ProjectListRow) => boolean,
    sort: ListSort,
  ) =>
    sortRows(projectRows.filter(keep), sort, compareProjectRank)
      .slice(0, HOME_CAROUSEL_LIMIT)
      .map(mapProjectListRow);

  return {
    data: {
      inProgress: topProjects(
        (row) => row.status === "in_progress" && !row.paused_at,
        "my_order",
      ),
      upNext: topProjects((row) => row.status === "planning", "my_order"),
      ideas: sortRows(
        rows.filter((row) => row.status === "idea"),
        "my_order",
        compareIdeaRank,
      )
        .slice(0, HOME_CAROUSEL_LIMIT)
        .map(mapIdeaListRow),
      recentlyCompleted: topProjects(
        (row) => row.status === "completed",
        "completed",
      ),
    },
    error: null,
  };
}

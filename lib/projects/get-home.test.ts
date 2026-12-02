import { getHome } from "./get-home";
import { createMockProjectsClient } from "./test-utils";

jest.mock("../supabase", () => ({
  supabase: {},
}));

type Row = {
  id: string;
  status: "idea" | "planning" | "in_progress" | "completed";
  plan_order?: number | null;
  paused_at?: string | null;
  completed_at?: string | null;
  created_at?: string;
};

function row({
  id,
  status,
  plan_order = null,
  paused_at = null,
  completed_at = null,
  created_at = "2026-01-01T00:00:00Z",
}: Row) {
  return {
    id,
    title: id,
    hobby_type: "knit",
    status,
    created_at,
    plan_order,
    paused_at,
    completed_at,
    project_photos: [],
    project_materials: [],
    pattern_options: [],
    pattern_files: [],
  };
}

function ids(items: { id: string }[] | undefined) {
  return items?.map((item) => item.id);
}

describe("getHome", () => {
  it("shows only Active Projects In progress, in my order", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          row({ id: "second", status: "in_progress", plan_order: 2 }),
          row({
            id: "paused",
            status: "in_progress",
            plan_order: 0,
            paused_at: "2026-02-01T00:00:00Z",
          }),
          row({ id: "first", status: "in_progress", plan_order: 1 }),
        ],
        error: null,
      },
    });

    const result = await getHome(client);

    expect(result.error).toBeNull();
    expect(ids(result.data?.inProgress)).toEqual(["first", "second"]);
  });

  it("shows the top-ranked Planning Projects as Up next, up to the cap", async () => {
    const planning = Array.from({ length: 12 }, (_, i) =>
      row({ id: `plan-${i}`, status: "planning", plan_order: i }),
    ).reverse();
    const client = createMockProjectsClient({
      queryResult: {
        data: [...planning, row({ id: "made", status: "completed" })],
        error: null,
      },
    });

    const result = await getHome(client);

    expect(ids(result.data?.upNext)).toEqual(
      Array.from({ length: 10 }, (_, i) => `plan-${i}`),
    );
  });

  it("shows Ideas in my order, unranked ones last and oldest first", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          row({ id: "newer-unranked", status: "idea", created_at: "2026-03-01T00:00:00Z" }),
          row({ id: "older-unranked", status: "idea", created_at: "2026-02-01T00:00:00Z" }),
          row({ id: "ranked", status: "idea", plan_order: 5 }),
          row({ id: "a-project", status: "planning", plan_order: 0 }),
        ],
        error: null,
      },
    });

    const result = await getHome(client);

    expect(ids(result.data?.ideas)).toEqual([
      "ranked",
      "older-unranked",
      "newer-unranked",
    ]);
  });

  it("shows Completed Projects most recently completed first", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          row({ id: "last-year", status: "completed", plan_order: 0, completed_at: "2025-06-01T00:00:00Z" }),
          row({ id: "last-week", status: "completed", plan_order: 1, completed_at: "2026-11-25T00:00:00Z" }),
          row({ id: "spring", status: "completed", plan_order: 2, completed_at: "2026-04-01T00:00:00Z" }),
        ],
        error: null,
      },
    });

    const result = await getHome(client);

    expect(ids(result.data?.recentlyCompleted)).toEqual([
      "last-week",
      "spring",
      "last-year",
    ]);
  });

  it("returns the error when the query fails", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: null, error: { message: "network down" } },
    });

    expect(await getHome(client)).toEqual({ data: null, error: "network down" });
  });

  it("returns an error when signed out", async () => {
    const client = createMockProjectsClient({ user: null });

    const result = await getHome(client);

    expect(result.data).toBeNull();
    expect(result.error).toBe("You must be signed in to view projects.");
  });

  it("returns the auth error", async () => {
    const client = createMockProjectsClient({
      userError: { message: "session expired" },
    });

    expect(await getHome(client)).toEqual({
      data: null,
      error: "session expired",
    });
  });

  it("puts unranked Projects after ranked ones, newest first", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          row({ id: "older", status: "planning", created_at: "2026-01-01T00:00:00Z" }),
          row({ id: "newer", status: "planning", created_at: "2026-03-01T00:00:00Z" }),
          row({ id: "ranked", status: "planning", plan_order: 0 }),
        ],
        error: null,
      },
    });

    const result = await getHome(client);

    expect(ids(result.data?.upNext)).toEqual(["ranked", "newer", "older"]);
  });
});

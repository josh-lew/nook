import { insertProject } from "./insert-project";
import { createMockProjectsClient } from "./test-utils";

jest.mock("../supabase", () => ({
  supabase: {},
}));

describe("insertProject", () => {
  it("creates a Planning Project at the bottom of the Planning ranking", async () => {
    const client = createMockProjectsClient({
      insertResult: { data: { id: "project-1" }, error: null },
      queryResult: {
        data: [{ plan_order: 2 }, { plan_order: null }, { plan_order: 5 }],
        error: null,
      },
    });

    const result = await insertProject(
      { title: "Scarf", hobby_type: "knit", stage: "planning" },
      client,
    );

    expect(result).toEqual({ data: { id: "project-1" }, error: null });
    expect(client.calls[0]).toMatchObject({
      kind: "select",
      filters: expect.arrayContaining([
        { method: "eq", column: "user_id", value: "user-1" },
        { method: "eq", column: "status", value: "planning" },
        { method: "is", column: "paused_at", value: null },
      ]),
    });
    expect(client.calls[1]).toEqual({
      table: "projects",
      kind: "insert",
      values: {
        user_id: "user-1",
        title: "Scarf",
        hobby_type: "knit",
        status: "planning",
        plan_order: 6,
      },
    });
  });

  it("creates a Completed Project at the top of the Completed ranking", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [{ plan_order: 3 }, { plan_order: 1 }],
        error: null,
      },
    });

    await insertProject(
      { title: "Tote", hobby_type: "sewing", stage: "completed" },
      client,
    );

    expect(client.calls[0]).toMatchObject({
      kind: "select",
      filters: expect.arrayContaining([
        { method: "eq", column: "status", value: "completed" },
      ]),
    });
    // completed_at is stamped by the database trigger, not sent
    expect(client.calls[1]).toMatchObject({
      kind: "insert",
      values: { status: "completed", plan_order: 0 },
    });
  });

  it("starts the ranking at 0 when the Stage is empty", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: [], error: null },
    });

    await insertProject(
      { title: "Hat", hobby_type: "crochet", stage: "in_progress" },
      client,
    );

    expect(client.calls[1]).toMatchObject({
      kind: "insert",
      values: { status: "in_progress", plan_order: 0 },
    });
  });

  it("returns the error and creates nothing when the ranking can't be read", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: null, error: { message: "rank failed" } },
    });

    const result = await insertProject(
      { title: "Hat", hobby_type: "crochet", stage: "planning" },
      client,
    );

    expect(result).toEqual({ data: null, error: "rank failed" });
    expect(client.calls.some((call) => call.kind === "insert")).toBe(false);
  });

  it("returns an error when the user is not signed in", async () => {
    const client = createMockProjectsClient({ user: null });

    const result = await insertProject(
      { title: "Hat", hobby_type: "sewing", stage: "planning" },
      client,
    );

    expect(result.data).toBeNull();
    expect(result.error).toMatch(/signed in/i);
  });

  it("returns an error when getUser fails", async () => {
    const client = createMockProjectsClient({
      user: null,
      userError: { message: "auth failed" },
    });

    const result = await insertProject(
      { title: "Hat", hobby_type: "sewing", stage: "planning" },
      client,
    );

    expect(result).toEqual({ data: null, error: "auth failed" });
  });

  it("returns a Supabase error message on insert failure", async () => {
    const client = createMockProjectsClient({
      insertResult: { data: null, error: { message: "duplicate key" } },
    });

    const result = await insertProject(
      { title: "Hat", hobby_type: "crochet", stage: "planning" },
      client,
    );

    expect(result).toEqual({ data: null, error: "duplicate key" });
  });
});

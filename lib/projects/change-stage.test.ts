import { changeStage } from "./change-stage";
import { createMockProjectsClient, findUpdateCall } from "./test-utils";

jest.mock("../supabase", () => ({
  supabase: {},
}));

describe("changeStage", () => {
  it("starts a Planning Project at the bottom of the In progress ranking", async () => {
    const client = createMockProjectsClient({
      queryResults: [
        { data: { status: "planning" }, error: null },
        { data: [{ plan_order: 2 }, { plan_order: null }, { plan_order: 7 }], error: null },
      ],
    });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result).toEqual({ data: null, error: null });
    // Paused Projects have their own ranking, so only Active ones count
    expect(client.calls[1]).toMatchObject({
      kind: "select",
      filters: expect.arrayContaining([
        { method: "eq", column: "status", value: "in_progress" },
        { method: "is", column: "paused_at", value: null },
      ]),
    });
    expect(findUpdateCall(client)).toEqual({
      table: "projects",
      kind: "update",
      values: { status: "in_progress", plan_order: 8, paused_at: null },
      filters: [
        { method: "eq", column: "id", value: "project-1" },
        { method: "eq", column: "user_id", value: "user-1" },
        { method: "eq", column: "status", value: "planning" },
      ],
    });
  });

  it("reopens a Completed Project at the bottom of In progress", async () => {
    const client = createMockProjectsClient({
      queryResults: [
        { data: { status: "completed" }, error: null },
        { data: [], error: null },
      ],
    });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result).toEqual({ data: null, error: null });
    expect(findUpdateCall(client)?.values).toEqual({
      status: "in_progress",
      plan_order: 0,
      paused_at: null,
    });
    expect(findUpdateCall(client)?.filters).toContainEqual({
      method: "eq",
      column: "status",
      value: "completed",
    });
  });

  it.each([
    ["planning", "planning"],
    ["planning", "completed"],
    ["in_progress", "planning"],
    ["in_progress", "in_progress"],
    ["completed", "planning"],
    ["completed", "completed"],
    ["idea", "planning"],
    ["idea", "in_progress"],
    ["idea", "completed"],
  ])("rejects %s → %s without writing anything", async (from, to) => {
    const client = createMockProjectsClient({
      queryResult: { data: { status: from }, error: null },
    });

    const result = await changeStage("project-1", to as "planning", client);

    expect(result.data).toBeNull();
    expect(result.error).toMatch(/can't move/i);
    expect(findUpdateCall(client)).toBeUndefined();
  });

  it("rejects a move to Idea", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: { status: "planning" }, error: null },
    });

    // An untyped caller could still ask for it
    const result = await changeStage("project-1", "idea" as "planning", client);

    expect(result.error).toMatch(/can't move/i);
    expect(findUpdateCall(client)).toBeUndefined();
  });

  it("rejects a Project that doesn't exist or isn't the user's", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: null, error: null },
    });

    const result = await changeStage("missing", "in_progress", client);

    expect(result).toEqual({ data: null, error: "Project not found." });
    expect(findUpdateCall(client)).toBeUndefined();
  });

  it("reports a Project moved elsewhere between the read and the write", async () => {
    const client = createMockProjectsClient({
      queryResults: [
        { data: { status: "planning" }, error: null },
        { data: [], error: null },
      ],
      // The status guard matched no row
      insertResult: { data: null, error: null },
    });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result.data).toBeNull();
    expect(result.error).toMatch(/changed/i);
  });

  it("returns an error when the user is not signed in", async () => {
    const client = createMockProjectsClient({ user: null });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result.error).toMatch(/signed in/i);
    expect(client.calls).toEqual([]);
  });

  it("returns a Supabase error message when reading the Project fails", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: null, error: { message: "read failed" } },
    });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result).toEqual({ data: null, error: "read failed" });
  });

  it("returns a Supabase error message when reading the ranking fails", async () => {
    const client = createMockProjectsClient({
      queryResults: [
        { data: { status: "planning" }, error: null },
        { data: null, error: { message: "rank failed" } },
      ],
    });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result).toEqual({ data: null, error: "rank failed" });
    expect(findUpdateCall(client)).toBeUndefined();
  });

  it("returns a Supabase error message on update failure", async () => {
    const client = createMockProjectsClient({
      queryResults: [
        { data: { status: "planning" }, error: null },
        { data: [], error: null },
      ],
      updateResult: { data: null, error: { message: "denied" } },
    });

    const result = await changeStage("project-1", "in_progress", client);

    expect(result).toEqual({ data: null, error: "denied" });
  });

  describe("completing", () => {
    it("moves an In progress Project to the top of Completed, leaving the completion date to the database", async () => {
      const client = createMockProjectsClient({
        queryResults: [
          { data: { status: "in_progress" }, error: null },
          {
            data: [{ plan_order: 2 }, { plan_order: null }, { plan_order: 0 }],
            error: null,
          },
        ],
      });

      const result = await changeStage("project-1", "completed", client);

      expect(result).toEqual({ data: null, error: null });
      expect(findUpdateCall(client)).toEqual({
        table: "projects",
        kind: "update",
        // The date comes from the database clock, so it is never sent from the device
        values: { status: "completed", plan_order: -1, paused_at: null },
        filters: [
          { method: "eq", column: "id", value: "project-1" },
          { method: "eq", column: "user_id", value: "user-1" },
          { method: "eq", column: "status", value: "in_progress" },
        ],
      });
    });

    it("clears Paused when a Paused Project is completed", async () => {
      const client = createMockProjectsClient({
        queryResults: [
          {
            data: { status: "in_progress", paused_at: "2026-10-01T00:00:00Z" },
            error: null,
          },
          { data: [], error: null },
        ],
      });

      const result = await changeStage("project-1", "completed", client);

      expect(result).toEqual({ data: null, error: null });
      expect(findUpdateCall(client)?.values).toEqual({
        status: "completed",
        plan_order: 0,
        paused_at: null,
      });
    });
  });
});

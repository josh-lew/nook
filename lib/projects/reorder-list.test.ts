import { reorderList } from "./reorder-list";
import { createMockProjectsClient, type MockProjectsClient } from "./test-utils";

jest.mock("../supabase", () => ({
  supabase: {},
}));

const row = (
  id: string,
  planOrder: number | null,
  status = "planning",
  pausedAt: string | null = null,
) => ({ id, status, paused_at: pausedAt, plan_order: planOrder });

const PAUSED_AT = "2026-10-01T00:00:00Z";

function clientWith(rows: unknown[]) {
  return createMockProjectsClient({ queryResult: { data: rows, error: null } });
}

/** The rank written to each id. */
function writtenRanks(client: MockProjectsClient) {
  return Object.fromEntries(
    client.calls.flatMap((call) => {
      if (call.kind !== "update") return [];
      const id = call.filters.find(
        (filter) => filter.method === "eq" && filter.column === "id",
      );
      return id?.method === "eq"
        ? [[id.value, (call.values as { plan_order: number }).plan_order]]
        : [];
    }),
  );
}

describe("reorderList", () => {
  it("writes each item's new rank", async () => {
    const client = clientWith([row("a", 0), row("b", 1), row("c", 2)]);

    const result = await reorderList(["c", "a", "b"], client);

    expect(result).toEqual({ data: null, error: null });
    expect(writtenRanks(client)).toEqual({ c: 0, a: 1, b: 2 });
  });

  it("only writes ranks that changed, and ranks unranked items", async () => {
    const client = clientWith([row("a", 0), row("b", 1), row("c", null)]);

    await reorderList(["a", "c", "b"], client);

    expect(writtenRanks(client)).toEqual({ c: 1, b: 2 });
  });

  it.each([
    ["Ideas", "idea", null],
    ["Planning", "planning", null],
    ["Active", "in_progress", null],
    ["Paused", "in_progress", PAUSED_AT],
    ["Completed", "completed", null],
  ])("reorders %s without touching any other list", async (_l, status, paused) => {
    const client = clientWith([
      row("x", 0, status, paused),
      row("y", 1, status, paused),
      ...[
        row("idea", 0, "idea"),
        row("planning", 0, "planning"),
        row("active", 0, "in_progress"),
        row("paused", 0, "in_progress", PAUSED_AT),
        row("completed", 0, "completed"),
      ].filter((r) => r.status !== status || r.paused_at !== paused),
    ]);

    await reorderList(["y", "x"], client);

    expect(writtenRanks(client)).toEqual({ y: 0, x: 1 });
  });

  it("keeps ranked items missing from the order below it, in their own order", async () => {
    const client = clientWith([
      row("a", 0),
      row("late", 3),
      row("b", 1),
      row("early", 2),
      row("unranked", null),
    ]);

    await reorderList(["b", "a"], client);

    expect(writtenRanks(client)).toEqual({ b: 0, a: 1 });
  });

  it("guards each write on the item still being in the list", async () => {
    const client = clientWith([
      row("a", 0, "in_progress", PAUSED_AT),
      row("b", 1, "in_progress", PAUSED_AT),
    ]);

    await reorderList(["b", "a"], client);

    expect(client.calls[1]).toMatchObject({
      kind: "update",
      values: { plan_order: 0 },
      filters: [
        { method: "eq", column: "id", value: "b" },
        { method: "eq", column: "user_id", value: "user-1" },
        { method: "eq", column: "status", value: "in_progress" },
        { method: "not", column: "paused_at", operator: "is", value: null },
      ],
    });
  });

  it.each([
    ["items from two lists", ["a", "idea"]],
    ["an Active and a Paused Project", ["active", "paused"]],
    ["an item that is deleted or not the user's", ["a", "missing"]],
    ["a repeated item", ["a", "a"]],
  ])("rejects %s without writing anything", async (_label, ids) => {
    const client = clientWith([
      row("a", 0),
      row("idea", 0, "idea"),
      row("active", 0, "in_progress"),
      row("paused", 0, "in_progress", PAUSED_AT),
    ]);

    const result = await reorderList(ids, client);

    expect(result.error).toMatch(/changed elsewhere/i);
    expect(writtenRanks(client)).toEqual({});
  });

  it("reads only the user's non-deleted Ideas and Projects", async () => {
    const client = clientWith([row("a", 0)]);

    await reorderList(["a"], client);

    expect(client.calls[0]).toMatchObject({
      filters: expect.arrayContaining([
        { method: "eq", column: "user_id", value: "user-1" },
        {
          method: "in",
          column: "status",
          values: ["idea", "planning", "in_progress", "completed"],
        },
        { method: "is", column: "deleted_at", value: null },
      ]),
    });
  });

  it("does nothing for an empty order", async () => {
    const client = clientWith([]);

    expect(await reorderList([], client)).toEqual({ data: null, error: null });
    expect(client.calls).toEqual([]);
  });

  it("reports an item that left the list between the read and the write", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: [row("a", 0), row("b", 1)], error: null },
      updateSelectResult: { data: null, error: null },
    });

    const result = await reorderList(["b", "a"], client);

    expect(result.error).toMatch(/changed elsewhere/i);
  });

  it("returns Supabase error messages", async () => {
    const readFails = createMockProjectsClient({
      queryResult: { data: null, error: { message: "read failed" } },
    });
    const writeFails = createMockProjectsClient({
      queryResult: { data: [row("a", 0), row("b", 1)], error: null },
      updateSelectResult: { data: null, error: { message: "write failed" } },
    });

    expect((await reorderList(["a"], readFails)).error).toBe("read failed");
    expect((await reorderList(["b", "a"], writeFails)).error).toBe(
      "write failed",
    );
  });

  it("returns an error when the user is not signed in", async () => {
    const client = createMockProjectsClient({ user: null });

    const result = await reorderList(["a"], client);

    expect(result.error).toMatch(/signed in/i);
    expect(client.calls).toEqual([]);
  });
});

import { getIdeas, type IdeaListRow } from "./get-ideas";
import { createMockProjectsClient } from "./test-utils";

jest.mock("../supabase", () => ({
  supabase: {},
}));

const rows: IdeaListRow[] = [
  {
    id: "unranked",
    title: "Unranked",
    created_at: "2026-01-01T00:00:00Z",
    plan_order: null,
    project_photos: [],
  },
  {
    id: "second",
    title: "Second",
    created_at: "2026-01-02T00:00:00Z",
    plan_order: 4,
    project_photos: [
      {
        id: "ph2",
        image_url: "https://example.com/later.jpg",
        created_at: "2026-01-05T00:00:00Z",
      },
      {
        id: "ph1",
        image_url: "https://example.com/first.jpg",
        created_at: "2026-01-03T00:00:00Z",
      },
    ],
  },
  {
    id: "first",
    title: "First",
    created_at: "2026-01-03T00:00:00Z",
    plan_order: 1,
    project_photos: null,
  },
];

describe("getIdeas", () => {
  it("returns Ideas in rank order with their first photo", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: rows, error: null },
    });

    const result = await getIdeas({}, client);

    expect(result).toEqual({
      data: [
        {
          id: "first",
          title: "First",
          photoUrl: null,
          createdAt: "2026-01-03T00:00:00Z",
        },
        {
          id: "second",
          title: "Second",
          photoUrl: "https://example.com/first.jpg",
          createdAt: "2026-01-02T00:00:00Z",
        },
        {
          id: "unranked",
          title: "Unranked",
          photoUrl: null,
          createdAt: "2026-01-01T00:00:00Z",
        },
      ],
      error: null,
    });
  });

  it.each([
    ["my_order", ["first", "second", "unranked"]],
    ["newest", ["second", "unranked", "first"]],
    ["oldest", ["first", "unranked", "second"]],
  ] as const)("sorts by %s", async (sort, expected) => {
    const created: Record<string, string> = {
      first: "2026-01-01T00:00:00Z",
      unranked: "2026-01-02T00:00:00Z",
      second: "2026-01-03T00:00:00Z",
    };
    const client = createMockProjectsClient({
      queryResult: {
        data: rows.map((row) => ({ ...row, created_at: created[row.id] })),
        error: null,
      },
    });

    const result = await getIdeas({ sort }, client);

    expect(result.data?.map((idea) => idea.id)).toEqual(expected);
  });

  it("sorts A–Z ignoring case, then newest first for equal titles", async () => {
    const idea = (id: string, title: string, createdAt: string) => ({
      id,
      title,
      created_at: createdAt,
      plan_order: null,
      project_photos: null,
    });
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          idea("zebra", "zebra hat", "2026-01-01T00:00:00Z"),
          idea("apple-old", "Apple cosy", "2026-01-01T00:00:00Z"),
          idea("beret", "beret", "2026-01-01T00:00:00Z"),
          idea("apple-new", "apple cosy", "2026-02-01T00:00:00Z"),
        ],
        error: null,
      },
    });

    const result = await getIdeas({ sort: "title" }, client);

    expect(result.data?.map((i) => i.id)).toEqual([
      "apple-new",
      "apple-old",
      "beret",
      "zebra",
    ]);
  });

  it("only asks for the user's Ideas that are not deleted", async () => {
    const client = createMockProjectsClient({});

    await getIdeas({}, client);

    expect(client.calls).toEqual([
      expect.objectContaining({
        table: "projects",
        kind: "select",
        filters: expect.arrayContaining([
          { method: "eq", column: "user_id", value: "user-1" },
          { method: "eq", column: "status", value: "idea" },
          { method: "is", column: "deleted_at", value: null },
        ]),
      }),
    ]);
  });

  it("only asks for Ideas of the chosen hobby", async () => {
    const client = createMockProjectsClient({});

    await getIdeas({ hobby: "knit" }, client);

    expect(client.calls[0]).toMatchObject({
      filters: expect.arrayContaining([
        { method: "eq", column: "hobby_type", value: "knit" },
      ]),
    });
  });

  it("asks for every hobby when no filter is applied", async () => {
    const client = createMockProjectsClient({});

    await getIdeas({}, client);

    expect(client.calls[0]).not.toMatchObject({
      filters: expect.arrayContaining([
        expect.objectContaining({ column: "hobby_type" }),
      ]),
    });
  });

  it("returns an error when the user is not signed in", async () => {
    const client = createMockProjectsClient({ user: null });

    const result = await getIdeas({}, client);

    expect(result.data).toBeNull();
    expect(result.error).toMatch(/signed in/i);
  });

  it("returns a Supabase error message", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: null, error: { message: "permission denied" } },
    });

    const result = await getIdeas({}, client);

    expect(result).toEqual({ data: null, error: "permission denied" });
  });
});

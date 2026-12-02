import {
  getProjectsByStatus,
  mapProjectListRow,
  pickLatestPhotoUrl,
  pickMaterialName,
  pickProjectPhotoUrl,
  type ProjectListRow,
} from "./get-projects-by-status";
import { createMockProjectsClient } from "./test-utils";

jest.mock("../supabase", () => ({
  supabase: {},
}));

const sampleRow: ProjectListRow = {
  id: "p1",
  title: "Scarf",
  hobby_type: "knit",
  status: "planning",
  created_at: "2026-01-02T00:00:00Z",
  plan_order: null,
  paused_at: null,
  completed_at: null,
  pattern_files: [{ id: "f1" }],
  project_photos: [
    {
      id: "ph1",
      image_url: "https://example.com/old.jpg",
      created_at: "2026-01-01T00:00:00Z",
      is_primary: false,
    },
    {
      id: "ph2",
      image_url: "https://example.com/new.jpg",
      created_at: "2026-01-03T00:00:00Z",
      is_primary: false,
    },
  ],
  project_materials: [
    {
      id: "m1",
      name: "First yarn",
      is_selected: false,
      created_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "m2",
      name: "Chosen yarn",
      is_selected: true,
      created_at: "2026-01-02T00:00:00Z",
    },
  ],
  pattern_options: [
    { id: "po1", is_selected: false },
    { id: "po2", is_selected: true },
  ],
};

describe("pickLatestPhotoUrl", () => {
  it("returns the most recent photo url", () => {
    expect(pickLatestPhotoUrl(sampleRow.project_photos)).toBe(
      "https://example.com/new.jpg",
    );
  });

  it("returns null when there are no photos", () => {
    expect(pickLatestPhotoUrl([])).toBeNull();
  });
});

describe("pickProjectPhotoUrl", () => {
  it("prefers the primary photo over a newer non-primary", () => {
    expect(
      pickProjectPhotoUrl([
        {
          id: "ph1",
          image_url: "https://example.com/primary.jpg",
          created_at: "2026-01-01T00:00:00Z",
          is_primary: true,
        },
        {
          id: "ph2",
          image_url: "https://example.com/newer.jpg",
          created_at: "2026-01-03T00:00:00Z",
          is_primary: false,
        },
      ]),
    ).toBe("https://example.com/primary.jpg");
  });

  it("falls back to the latest photo when none is primary", () => {
    expect(pickProjectPhotoUrl(sampleRow.project_photos)).toBe(
      "https://example.com/new.jpg",
    );
  });

  it("returns null when there are no photos", () => {
    expect(pickProjectPhotoUrl([])).toBeNull();
  });
});

describe("pickMaterialName", () => {
  it("prefers the selected material", () => {
    expect(pickMaterialName(sampleRow.project_materials)).toBe("Chosen yarn");
  });

  it("falls back to the earliest named material", () => {
    expect(
      pickMaterialName([
        {
          id: "m2",
          name: "Later",
          is_selected: false,
          created_at: "2026-01-02T00:00:00Z",
        },
        {
          id: "m1",
          name: "Earlier",
          is_selected: false,
          created_at: "2026-01-01T00:00:00Z",
        },
      ]),
    ).toBe("Earlier");
  });
});

describe("mapProjectListRow", () => {
  it("maps nested relations into list card fields", () => {
    expect(mapProjectListRow(sampleRow)).toEqual({
      id: "p1",
      title: "Scarf",
      hobbyType: "knit",
      stage: "planning",
      photoUrl: "https://example.com/new.jpg",
      hasPattern: true,
      hasMaterial: true,
      materialName: "Chosen yarn",
      createdAt: "2026-01-02T00:00:00Z",
    });
  });

  it("has a Pattern once an option is chosen or a Pattern File is added", () => {
    expect(mapProjectListRow(sampleRow).hasPattern).toBe(true);
    expect(
      mapProjectListRow({ ...sampleRow, pattern_files: [] }).hasPattern,
    ).toBe(true);
    expect(
      mapProjectListRow({
        ...sampleRow,
        pattern_options: [{ id: "po1", is_selected: false }],
      }).hasPattern,
    ).toBe(true);
  });

  it("has no Pattern while Pattern Options are only being weighed up", () => {
    expect(
      mapProjectListRow({
        ...sampleRow,
        pattern_options: [{ id: "po1", is_selected: false }],
        pattern_files: [],
      }).hasPattern,
    ).toBe(false);
    expect(
      mapProjectListRow({
        ...sampleRow,
        pattern_options: null,
        pattern_files: null,
      }).hasPattern,
    ).toBe(false);
  });

  it("uses the primary photo when present", () => {
    expect(
      mapProjectListRow({
        ...sampleRow,
        project_photos: [
          {
            id: "ph1",
            image_url: "https://example.com/primary.jpg",
            created_at: "2026-01-01T00:00:00Z",
            is_primary: true,
          },
          {
            id: "ph2",
            image_url: "https://example.com/newer.jpg",
            created_at: "2026-01-03T00:00:00Z",
            is_primary: false,
          },
        ],
      }).photoUrl,
    ).toBe("https://example.com/primary.jpg");
  });
});

describe("getProjectsByStatus", () => {
  it("returns mapped projects for the current user", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: [sampleRow], error: null },
    });

    const result = await getProjectsByStatus("planning", {}, client);

    expect(result.error).toBeNull();
    expect(result.data?.paused).toEqual([]);
    expect(result.data?.active).toEqual([
      {
        id: "p1",
        title: "Scarf",
        hobbyType: "knit",
        stage: "planning",
        photoUrl: "https://example.com/new.jpg",
        hasPattern: true,
        hasMaterial: true,
        materialName: "Chosen yarn",
        createdAt: "2026-01-02T00:00:00Z",
      },
    ]);
  });

  it("groups In progress into Active and Paused, each in rank order", async () => {
    const row = (
      id: string,
      planOrder: number | null,
      pausedAt: string | null,
    ) => ({
      ...sampleRow,
      id,
      status: "in_progress" as const,
      plan_order: planOrder,
      paused_at: pausedAt,
    });
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          row("unranked", null, null),
          row("paused-second", 3, "2026-10-02T00:00:00Z"),
          row("active-second", 5, null),
          row("paused-first", 1, "2026-10-01T00:00:00Z"),
          row("active-first", 2, null),
        ],
        error: null,
      },
    });

    const result = await getProjectsByStatus("in_progress", {}, client);

    expect(result.data?.active.map((project) => project.id)).toEqual([
      "active-first",
      "active-second",
      "unranked",
    ]);
    expect(result.data?.paused.map((project) => project.id)).toEqual([
      "paused-first",
      "paused-second",
    ]);
  });

  it("puts Planning in rank order, unranked last", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          { ...sampleRow, id: "unranked", plan_order: null },
          { ...sampleRow, id: "second", plan_order: 1 },
          { ...sampleRow, id: "first", plan_order: 0 },
        ],
        error: null,
      },
    });

    const result = await getProjectsByStatus("planning", {}, client);

    expect(result.data?.active.map((project) => project.id)).toEqual([
      "first",
      "second",
      "unranked",
    ]);
  });

  it("puts Completed in rank order, unranked last and newest first", async () => {
    const client = createMockProjectsClient({
      queryResult: {
        data: [
          { ...sampleRow, id: "unranked-newer", status: "completed" },
          { ...sampleRow, id: "second", status: "completed", plan_order: 7 },
          { ...sampleRow, id: "unranked-older", status: "completed" },
          { ...sampleRow, id: "first", status: "completed", plan_order: -1 },
        ],
        error: null,
      },
    });

    const result = await getProjectsByStatus("completed", {}, client);

    expect(result.data?.active.map((project) => project.id)).toEqual([
      "first",
      "second",
      "unranked-newer",
      "unranked-older",
    ]);
  });

  it("only asks for Projects in the Stage, so Ideas never appear", async () => {
    const client = createMockProjectsClient({});

    await getProjectsByStatus("planning", {}, client);

    expect(client.calls).toEqual([
      expect.objectContaining({
        table: "projects",
        kind: "select",
        filters: expect.arrayContaining([
          { method: "eq", column: "status", value: "planning" },
        ]),
      }),
    ]);
    expect(client.calls[0]).not.toMatchObject({
      filters: expect.arrayContaining([
        { method: "eq", column: "status", value: "idea" },
      ]),
    });
  });

  it("only asks for Projects of the chosen hobby", async () => {
    const client = createMockProjectsClient({});

    await getProjectsByStatus("planning", { hobby: "sewing" }, client);

    expect(client.calls[0]).toMatchObject({
      filters: expect.arrayContaining([
        { method: "eq", column: "hobby_type", value: "sewing" },
      ]),
    });
  });

  it("asks for every hobby when no filter is applied", async () => {
    const client = createMockProjectsClient({});

    await getProjectsByStatus("planning", { hobby: null }, client);

    expect(client.calls[0]).not.toMatchObject({
      filters: expect.arrayContaining([
        expect.objectContaining({ column: "hobby_type" }),
      ]),
    });
  });

  describe("sorts", () => {
    const row = (
      id: string,
      title: string,
      createdAt: string,
      planOrder: number | null,
      completedAt: string | null = null,
    ): ProjectListRow => ({
      ...sampleRow,
      id,
      title,
      status: "completed",
      created_at: createdAt,
      plan_order: planOrder,
      completed_at: completedAt,
    });
    const rows = [
      row("b", "Beanie", "2026-02-01T00:00:00Z", 2, "2026-03-01T00:00:00Z"),
      row("a", "amigurumi", "2026-01-01T00:00:00Z", 0, "2026-05-01T00:00:00Z"),
      row("c", "Cardigan", "2026-03-01T00:00:00Z", 1, null),
    ];

    it.each([
      ["my_order", ["a", "c", "b"]],
      ["newest", ["c", "b", "a"]],
      ["oldest", ["a", "b", "c"]],
      ["title", ["a", "b", "c"]],
      ["completed", ["a", "b", "c"]],
    ] as const)("Completed by %s", async (sort, expected) => {
      const client = createMockProjectsClient({
        queryResult: { data: rows, error: null },
      });

      const result = await getProjectsByStatus("completed", { sort }, client);

      expect(result.data?.active.map((project) => project.id)).toEqual(
        expected,
      );
    });

    it("sorts Active and Paused separately", async () => {
      const client = createMockProjectsClient({
        queryResult: {
          data: [
            {
              ...rows[0],
              status: "in_progress",
              paused_at: "2026-04-01T00:00:00Z",
            },
            { ...rows[1], status: "in_progress" },
            {
              ...rows[2],
              status: "in_progress",
              paused_at: "2026-04-01T00:00:00Z",
            },
          ],
          error: null,
        },
      });

      const result = await getProjectsByStatus(
        "in_progress",
        { sort: "newest" },
        client,
      );

      expect(result.data?.active.map((project) => project.id)).toEqual(["a"]);
      expect(result.data?.paused.map((project) => project.id)).toEqual([
        "c",
        "b",
      ]);
    });

    it("only sorts Completed by completion date", async () => {
      const client = createMockProjectsClient({});

      const result = await getProjectsByStatus(
        "planning",
        { sort: "completed" },
        client,
      );

      expect(result.data).toBeNull();
      expect(result.error).toMatch(/completed/i);
      expect(client.calls).toEqual([]);
    });
  });

  it("returns an error when the user is not signed in", async () => {
    const client = createMockProjectsClient({ user: null });

    const result = await getProjectsByStatus("planning", {}, client);

    expect(result.data).toBeNull();
    expect(result.error).toMatch(/signed in/i);
  });

  it("returns a Supabase error message", async () => {
    const client = createMockProjectsClient({
      queryResult: { data: null, error: { message: "permission denied" } },
    });

    const result = await getProjectsByStatus("in_progress", {}, client);

    expect(result).toEqual({ data: null, error: "permission denied" });
  });
});

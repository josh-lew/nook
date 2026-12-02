import {
  render,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import NewProjectScreen from "@/app/(app)/add-project";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockInsertProject = jest.fn();
let mockParams: { status?: string } = {};

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock("../../lib/projects", () => ({
  insertProject: (...args: unknown[]) => mockInsertProject(...args),
}));

async function renderNewProject() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <NewProjectScreen />
    </SafeAreaProvider>,
  );
}

describe("New Project form", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockInsertProject.mockResolvedValue({
      data: { id: "project-1" },
      error: null,
    });
  });

  it("creates a Project from a title, hobby and Stage, then opens it", async () => {
    const user = userEvent.setup();
    await renderNewProject();

    await user.type(screen.getByLabelText("Title"), "  Winter scarf ");
    await user.press(screen.getByRole("radio", { name: "Knit" }));
    await user.press(screen.getByRole("radio", { name: "In Progress" }));
    await user.press(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() => {
      expect(mockInsertProject).toHaveBeenCalledWith({
        title: "Winter scarf",
        hobby_type: "knit",
        stage: "in_progress",
      });
    });
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: "/project/[id]",
        params: { id: "project-1", created: "1" },
      });
    });
  });

  it("starts on the Stage it was opened from", async () => {
    mockParams = { status: "completed" };
    const user = userEvent.setup();
    await renderNewProject();

    expect(screen.getByRole("radio", { name: "Completed" })).toBeChecked();

    await user.type(screen.getByLabelText("Title"), "Tote");
    await user.press(screen.getByRole("radio", { name: "Sewing" }));
    await user.press(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() => {
      expect(mockInsertProject).toHaveBeenCalledWith(
        expect.objectContaining({ stage: "completed" }),
      );
    });
  });

  it("defaults to Planning", async () => {
    await renderNewProject();

    expect(screen.getByRole("radio", { name: "Planning" })).toBeChecked();
  });

  it("can't create without a title", async () => {
    const user = userEvent.setup();
    await renderNewProject();

    await user.press(screen.getByRole("radio", { name: "Crochet" }));
    await user.press(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("Title is required")).toBeOnTheScreen();
    expect(mockInsertProject).not.toHaveBeenCalled();
  });

  it("can't create without a hobby", async () => {
    const user = userEvent.setup();
    await renderNewProject();

    await user.type(screen.getByLabelText("Title"), "Hat");
    await user.press(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("Hobby is required")).toBeOnTheScreen();
    expect(mockInsertProject).not.toHaveBeenCalled();
  });

  it("shows a save error and stays open", async () => {
    mockInsertProject.mockResolvedValueOnce({
      data: null,
      error: "Network down",
    });
    const user = userEvent.setup();
    await renderNewProject();

    await user.type(screen.getByLabelText("Title"), "Hat");
    await user.press(screen.getByRole("radio", { name: "Crochet" }));
    await user.press(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("Network down")).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

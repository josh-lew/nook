import {
  render,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import ProjectDetailScreen from "@/app/(app)/project/[id]";
import type { ProjectDetail } from "../../lib/projects";

const mockGetProjectById = jest.fn();
const mockUploadProjectPhoto = jest.fn();
const mockInsertProjectPhoto = jest.fn();
const mockDeleteProject = jest.fn();
const mockBack = jest.fn();
let mockParams: { id?: string; created?: string } = {};

jest.mock("expo-router", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  // The native header menu, rendered as plain buttons so its actions can be pressed
  const Passthrough = ({ children }: { children?: unknown }) => children;
  const Toolbar = Object.assign(Passthrough, {
    Menu: Passthrough,
    Icon: () => null,
    MenuAction: ({
      children,
      onPress,
    }: {
      children: string;
      onPress: () => void;
    }) => (
      <Pressable accessibilityRole="menuitem" onPress={onPress}>
        <Text>{children}</Text>
      </Pressable>
    ),
  });

  return {
    Stack: { Toolbar },
    useRouter: () => ({ back: mockBack, replace: jest.fn() }),
    useNavigation: () => ({ setOptions: jest.fn() }),
    useLocalSearchParams: () => mockParams,
    // Runs the callback once on mount, standing in for screen focus
    useFocusEffect: (callback: () => void) =>
      jest.requireActual("react").useEffect(callback, [callback]),
  };
});

jest.mock("@/components/confirm-delete", () => ({
  confirmDelete: jest.fn(async () => true),
}));

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [
      {
        uri: "file:///scarf.jpg",
        fileName: "scarf.jpg",
        mimeType: "image/jpeg",
      },
    ],
  })),
}));

jest.mock("../../lib/supabase");

jest.mock("../../lib/projects", () => ({
  ...jest.requireActual("../../lib/projects"),
  getProjectById: (...args: unknown[]) => mockGetProjectById(...args),
  uploadProjectPhoto: (...args: unknown[]) => mockUploadProjectPhoto(...args),
  insertProjectPhoto: (...args: unknown[]) => mockInsertProjectPhoto(...args),
  deleteProject: (...args: unknown[]) => mockDeleteProject(...args),
}));

function makeProject(overrides: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: "project-1",
    title: "Winter scarf",
    hobbyType: "knit",
    status: "planning",
    description: null,
    seed: null,
    pattern: null,
    patternOptions: [],
    primaryPhotoUrl: null,
    photos: [],
    materials: [],
    notes: [],
    completedAt: null,
    paused: false,
    ...overrides,
  };
}

async function renderProject() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ProjectDetailScreen />
    </SafeAreaProvider>,
  );
}

describe("Project screen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = { id: "project-1" };
    mockGetProjectById.mockResolvedValue({ data: makeProject(), error: null });
    mockUploadProjectPhoto.mockResolvedValue({
      data: { url: "https://x/scarf.jpg" },
      error: null,
    });
    mockInsertProjectPhoto.mockResolvedValue({
      data: { id: "photo-1" },
      error: null,
    });
  });

  it("adds a cover photo by tapping the empty cover", async () => {
    const user = userEvent.setup();
    await renderProject();

    await user.press(
      await screen.findByRole("button", { name: "Add cover photo" }),
    );

    await waitFor(() => {
      expect(mockInsertProjectPhoto).toHaveBeenCalledWith("project-1", {
        image_url: "https://x/scarf.jpg",
        stage: "planning",
        photo_type: "inspiration",
        is_primary: true,
      });
    });
    expect(mockUploadProjectPhoto).toHaveBeenCalledWith(
      "project-1",
      expect.objectContaining({ uri: "file:///scarf.jpg" }),
    );
    // Reloads so the new cover shows
    await waitFor(() => expect(mockGetProjectById).toHaveBeenCalledTimes(2));
  });

  it("welcomes the maker and shows the Stage and its move", async () => {
    await renderProject();

    expect(
      await screen.findByText("Welcome to the Winter scarf dashboard"),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Add or edit the project details here."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Status: Planning")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Start Project" }),
    ).toBeOnTheScreen();
  });

  it("says the Project is saved when it was just created", async () => {
    mockParams = { id: "project-1", created: "1" };
    await renderProject();

    expect(await screen.findByText(/^Saved/)).toBeOnTheScreen();
  });

  it("doesn't say saved when opening an existing Project", async () => {
    await renderProject();

    await screen.findByText("Status: Planning");
    expect(screen.queryByText(/^Saved/)).not.toBeOnTheScreen();
  });

  it("deletes the Project from the header menu", async () => {
    mockDeleteProject.mockResolvedValue({ data: null, error: null });
    const user = userEvent.setup();
    await renderProject();

    await user.press(
      await screen.findByRole("menuitem", { name: "Delete project" }),
    );

    await waitFor(() =>
      expect(mockDeleteProject).toHaveBeenCalledWith("project-1"),
    );
    expect(mockBack).toHaveBeenCalled();
    // The menu replaces the button at the bottom of the screen
    expect(
      screen.queryByRole("button", { name: "Delete project" }),
    ).not.toBeOnTheScreen();
  });
});

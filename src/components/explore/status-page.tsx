import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import Animated from "react-native-reanimated";

import {
  AddProjectModal,
  type MovableProject,
  type ProjectCategory,
} from "@/components/explore/add-project-modal";
import { DraggableGrid } from "@/components/draggable-grid";
import {
  DraggableList,
  useDragScroll,
  type DragProps,
} from "@/components/draggable-list";
import { GalleryTile } from "@/components/explore/gallery-tile";
import { ProjectCard } from "@/components/explore/project-card";
import {
  LIST_SORTS,
  ListControls,
  useListQuery,
} from "@/components/list-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, Spacing } from "@/constants/theme";
import { useReorderList } from "@/hooks/use-reorder-list";
import { useTheme } from "@/hooks/use-theme";
import {
  changeStage,
  getProjectsByStatus,
  type ListSort,
  type ProjectListItem,
  type Stage,
  type StageList,
} from "../../../lib/projects";

type StatusPageProps = {
  title: string;
  subtitle: string;
  category: ProjectCategory;
  contentContainerStyle?: ViewStyle;
  /** Bumped by Explore when any page mutates projects so all mounted pages refetch. */
  listVersion?: number;
  onProjectsChanged?: () => void;
};

const CATEGORY_TO_STAGE: Record<ProjectCategory, Stage> = {
  planning: "planning",
  inProgress: "in_progress",
  completed: "completed",
};

/** Stage to pull candidates from when promoting into this category. */
const PREVIOUS_STAGE: Partial<Record<ProjectCategory, Stage>> = {
  inProgress: "planning",
  completed: "in_progress",
};

/** Completed can also be sorted by completion date. */
const COMPLETED_SORTS: readonly ListSort[] = [...LIST_SORTS, "completed"];

/** Completed is shown as the Gallery: a grid of tiles rather than a column of cards. */
const GALLERY_COLUMNS = 2;

const EMPTY_LIST: StageList = { active: [], paused: [] };

const EMPTY_COPY: Record<ProjectCategory, string> = {
  planning: "No planning projects yet — tap + to add one",
  inProgress: "No in-progress projects yet — tap + to add one",
  completed: "No completed projects yet — tap + to add one",
};

export function StatusPage({
  title,
  subtitle,
  category,
  contentContainerStyle,
  listVersion = 0,
  onProjectsChanged,
}: StatusPageProps) {
  const { width } = useWindowDimensions();
  const theme = useTheme();
  const router = useRouter();
  const [modalVisible, setModalVisible] = useState(false);
  const [projects, setProjects] = useState<StageList>(EMPTY_LIST);
  const [movableProjects, setMovableProjects] = useState<MovableProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);

  const { hobby, sort, setHobby, setSort, canReorder } = useListQuery();
  const saveOrder = useReorderList(setError);
  const { scroll, scrollViewProps } = useDragScroll(BottomTabInset);

  const stage = CATEGORY_TO_STAGE[category];
  const previousStage = PREVIOUS_STAGE[category];

  /** Only the latest load may update the list, so a quick filter change can't be overwritten by a slower earlier one. */
  const latestLoad = useRef(0);

  const loadProjects = useCallback(async () => {
    const load = ++latestLoad.current;
    setLoading(true);
    setError(null);

    const result = await getProjectsByStatus(stage, { hobby, sort });
    if (load !== latestLoad.current) {
      return;
    }

    if (result.error) {
      setProjects(EMPTY_LIST);
      setError(result.error);
      setLoading(false);
      return;
    }

    setProjects(result.data ?? EMPTY_LIST);
    setLoading(false);
  }, [stage, hobby, sort]);

  useFocusEffect(
    useCallback(() => {
      void loadProjects();
    }, [loadProjects]),
  );

  useEffect(() => {
    if (listVersion === 0) {
      return;
    }
    void loadProjects();
  }, [listVersion, loadProjects]);

  useEffect(() => {
    if (!modalVisible || !previousStage) {
      setMovableProjects([]);
      return;
    }

    let active = true;

    async function loadMovable() {
      const result = await getProjectsByStatus(previousStage!);
      if (!active) {
        return;
      }

      if (result.error || !result.data) {
        setMovableProjects([]);
        return;
      }

      // A Paused Project can be completed too
      setMovableProjects(
        [...result.data.active, ...result.data.paused].map((project) => ({
          id: project.id,
          title: project.title,
        })),
      );
    }

    void loadMovable();

    return () => {
      active = false;
    };
  }, [modalVisible, previousStage]);

  const openAddProject = () => {
    setModalVisible(false);
    router.push({
      pathname: "/add-project",
      params: { status: stage },
    });
  };

  const openProject = (project: ProjectListItem) => {
    router.push({
      pathname: "/project/[id]",
      params: { id: project.id },
    });
  };

  const moveProject = async (project: MovableProject) => {
    if (moving) {
      return;
    }

    setMoving(true);
    const result = await changeStage(project.id, stage);
    setMoving(false);

    if (result.error) {
      setError(result.error);
      setModalVisible(false);
      return;
    }

    setModalVisible(false);
    onProjectsChanged?.();
  };

  const reorder = (list: keyof StageList, reordered: ProjectListItem[]) => {
    setProjects((current) => ({ ...current, [list]: reordered }));
    saveOrder(reordered);
  };

  const renderCard = (project: ProjectListItem, dragProps?: DragProps) => (
    <ProjectCard
      key={project.id}
      project={project}
      dragProps={dragProps}
      onPress={() => openProject(project)}
    />
  );

  const renderTile = (project: ProjectListItem, dragProps?: DragProps) => (
    <GalleryTile
      key={project.id}
      project={project}
      dragProps={dragProps}
      onPress={() => openProject(project)}
    />
  );

  const renderGallery = (list: keyof StageList) => (
    <DraggableGrid
      items={projects[list]}
      columns={GALLERY_COLUMNS}
      gap={Spacing.three}
      scroll={scroll}
      renderItem={renderTile}
      onReorder={
        canReorder ? (reordered) => reorder(list, reordered) : undefined
      }
    />
  );

  const renderList = (list: keyof StageList) =>
    category === "completed" ? (
      renderGallery(list)
    ) : canReorder ? (
      <DraggableList
        items={projects[list]}
        gap={Spacing.two}
        scroll={scroll}
        renderItem={renderCard}
        onReorder={(reordered) => reorder(list, reordered)}
      />
    ) : (
      projects[list].map((project) => renderCard(project))
    );

  const loaded = !loading && !error;

  return (
    <ThemedView style={[styles.page, { width }]}>
      <Animated.ScrollView
        {...scrollViewProps}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BottomTabInset + Spacing.four },
          contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <ThemedText type="subtitle" style={styles.title}>
            {title}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add project"
            hitSlop={Spacing.two}
            onPress={() => setModalVisible(true)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <SymbolView
              name={{
                ios: "plus.circle.fill",
                android: "add_circle",
                web: "add_circle",
              }}
              size={28}
              tintColor={theme.textPrimary}
            />
          </Pressable>
        </View>
        {subtitle ? (
          <ThemedText themeColor="textSecondary" style={styles.subtitle}>
            {subtitle}
          </ThemedText>
        ) : null}

        <ListControls
          hobby={hobby}
          onHobbyChange={setHobby}
          sort={sort}
          sorts={category === "completed" ? COMPLETED_SORTS : LIST_SORTS}
          onSortChange={setSort}
          canReorder={canReorder}
        />

        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={theme.textPrimary} />
          </View>
        ) : null}

        {!loading && error ? (
          <View style={styles.state}>
            <ThemedText themeColor="textSecondary" style={styles.stateText}>
              {error}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading projects"
              onPress={() => {
                void loadProjects();
              }}
              style={({ pressed }) => [
                styles.retryButton,
                { backgroundColor: theme.border },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText type="smallBold">Retry</ThemedText>
            </Pressable>
          </View>
        ) : null}

        {loaded &&
        projects.active.length === 0 &&
        projects.paused.length === 0 ? (
          <View style={styles.state}>
            <ThemedText themeColor="textSecondary" style={styles.stateText}>
              {hobby ? "No projects for this hobby yet" : EMPTY_COPY[category]}
            </ThemedText>
          </View>
        ) : null}

        {loaded && projects.active.length > 0 ? (
          <View style={styles.list}>
            {renderList("active")}
          </View>
        ) : null}

        {loaded && projects.paused.length > 0 ? (
          <View style={styles.list}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              Paused
            </ThemedText>
            {renderList("paused")}
          </View>
        ) : null}
      </Animated.ScrollView>

      <AddProjectModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        category={category}
        projects={movableProjects}
        onSelectNew={openAddProject}
        onSelectProject={(project) => {
          void moveProject(project);
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: "stretch",
    justifyContent: "flex-start",
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  header: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    flex: 1,
    textAlign: "left",
    marginRight: Spacing.two,
  },
  subtitle: {
    textAlign: "left",
  },
  list: {
    width: "100%",
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  state: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.five,
    gap: Spacing.three,
  },
  stateText: {
    textAlign: "center",
  },
  retryButton: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});

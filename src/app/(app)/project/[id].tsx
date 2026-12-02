import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { confirmDelete } from "@/components/confirm-delete";
import { CoverPhoto } from "@/components/project/cover-photo";
import { HobbyPicker } from "@/components/ideas/hobby-picker";
import { MaterialOptions } from "@/components/project/material-options";
import { PatternOptions } from "@/components/project/pattern-options";
import { ProjectNotes } from "@/components/project/project-notes";
import {
  OpenPatternButton,
  ProjectPattern,
} from "@/components/project/project-pattern";
import { ProjectPhotos } from "@/components/project/project-photos";
import { PauseSheet } from "@/components/project/pause-sheet";
import { ProjectSeed } from "@/components/project/project-seed";
import {
  StagePrompt,
  type StagePromptKind,
} from "@/components/project/stage-prompt";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { STAGE_LABELS } from "@/constants/stages";
import { Spacing } from "@/constants/theme";
import { usePauseProject } from "@/hooks/use-pause-project";
import { useTheme } from "@/hooks/use-theme";
import {
  changeStage,
  deleteProject,
  getProjectById,
  updateProject,
  type HobbyType,
  type ProjectDetail,
  type Stage,
} from "../../../../lib/projects";

type Section = "pattern" | "materials" | "photos" | "notes";

/** Every Stage shows the same sections, led by what matters at that Stage. */
const SECTION_ORDER: Record<Stage, Section[]> = {
  planning: ["pattern", "materials", "photos", "notes"],
  in_progress: ["pattern", "photos", "notes", "materials"],
  completed: ["photos", "notes", "pattern", "materials"],
};

/** The one move each Stage offers, and the skippable prompt shown after it. */
const STAGE_ACTIONS: Record<
  Stage,
  { label: string; to: Stage; prompt: StagePromptKind | null }
> = {
  planning: { label: "Start Project", to: "in_progress", prompt: "start" },
  in_progress: {
    label: "Complete Project",
    to: "completed",
    prompt: "complete",
  },
  completed: { label: "Reopen Project", to: "in_progress", prompt: null },
};

export default function ProjectDetailScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{
    id?: string | string[];
    created?: string;
  }>();
  const projectId = Array.isArray(params.id) ? params.id[0] : params.id;
  /** Opened straight from the New Project form. */
  const justCreated = params.created === "1";

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [hobbyType, setHobbyType] = useState<HobbyType | null>(null);
  const [description, setDescription] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sectionBusy, setSectionBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [moving, setMoving] = useState(false);
  const [stagePrompt, setStagePrompt] = useState<StagePromptKind | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);
  /** Where the Photos section sits in the scroll content, for the cover to jump to. */
  const photosY = useRef(0);

  /** Reloads the Project. With `resetFields`, the form takes the saved values too. */
  const load = useCallback(
    async (resetFields: boolean) => {
      if (!projectId) {
        setProject(null);
        setLoadError("Project not found.");
        setLoading(false);
        return;
      }

      const result = await getProjectById(projectId);
      // Ideas share the projects table, so an Idea id must not open here
      if (result.error || !result.data || result.data.status === "idea") {
        setProject(null);
        setLoadError(result.error ?? "Project not found.");
        setLoading(false);
        return;
      }

      setProject(result.data);
      setLoadError(null);
      if (resetFields) {
        setTitle(result.data.title);
        setHobbyType(result.data.hobbyType);
        setDescription(result.data.description ?? "");
      }
      setLoading(false);
    },
    [projectId],
  );

  useFocusEffect(
    useCallback(() => {
      void load(true);
    }, [load]),
  );

  const reload = useCallback(() => load(false), [load]);
  const pauseActions = usePauseProject({
    project,
    reload,
    onResumeError: setActionError,
  });

  const busy =
    saving ||
    sectionBusy ||
    deleting ||
    moving ||
    pauseActions.pausing ||
    pauseActions.resuming;

  useEffect(() => {
    navigation.setOptions({ title: project?.title ?? "Project" });
  }, [navigation, project?.title]);

  const dirty =
    project !== null &&
    (title.trim() !== project.title ||
      hobbyType !== project.hobbyType ||
      (description.trim() || null) !== project.description);

  const handleSave = async () => {
    if (!project || !hobbyType) {
      return;
    }

    if (!title.trim()) {
      setTitleError("Title is required");
      return;
    }

    setActionError(null);
    setSaving(true);
    const result = await updateProject(project.id, {
      title,
      hobby_type: hobbyType,
      description,
    });
    if (result.error) {
      setActionError(result.error);
    } else {
      await load(true);
    }
    setSaving(false);
  };

  const handleStageChange = async () => {
    if (!project || project.status === "idea") {
      return;
    }

    const action = STAGE_ACTIONS[project.status];
    setActionError(null);
    setMoving(true);
    const result = await changeStage(project.id, action.to);
    if (result.error) {
      setActionError(result.error);
    } else {
      await reload();
      // The move is already saved, so the prompt only ever adds to it
      setStagePrompt(action.prompt);
    }
    setMoving(false);
  };

  const handleDelete = async () => {
    if (!project) {
      return;
    }

    const confirmed = await confirmDelete(
      "Delete this Project?",
      `“${project.title}” will be removed from your Projects.`,
    );
    if (!confirmed) {
      return;
    }

    setActionError(null);
    setDeleting(true);
    const result = await deleteProject(project.id);
    if (result.error) {
      setActionError(result.error);
      setDeleting(false);
      return;
    }

    router.back();
  };

  if (loading) {
    return (
      <ThemedView style={[styles.root, styles.state]}>
        <ActivityIndicator size="large" color={theme.textPrimary} />
      </ThemedView>
    );
  }

  if (loadError || !project || project.status === "idea") {
    return (
      <ThemedView style={[styles.root, styles.state]}>
        <ThemedText themeColor="textSecondary" style={styles.stateText}>
          {loadError ?? "Project not found."}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setLoading(true);
            void load(true);
          }}
          style={({ pressed }) => [
            styles.retry,
            { backgroundColor: theme.surface },
            pressed && styles.pressed,
          ]}
        >
          <ThemedText type="smallBold">Retry</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  const stage = project.status;
  const stageAction = STAGE_ACTIONS[stage];

  const sections: Record<Section, ReactNode> = {
    pattern: (
      <View key="pattern" style={styles.section}>
        <ProjectPattern
          project={project}
          disabled={busy}
          onBusyChange={setSectionBusy}
          onError={setActionError}
          onChanged={reload}
        />
        <PatternOptions
          project={project}
          disabled={busy}
          onBusyChange={setSectionBusy}
          onError={setActionError}
          onChanged={reload}
        />
      </View>
    ),
    materials: (
      <MaterialOptions
        key="materials"
        project={project}
        disabled={busy}
        onBusyChange={setSectionBusy}
        onError={setActionError}
        onChanged={reload}
      />
    ),
    photos: (
      <View
        // Remount on a Stage change so the photo type picks up the new default
        key={`photos-${stage}`}
        onLayout={(event) => {
          photosY.current = event.nativeEvent.layout.y;
        }}
      >
        <ProjectPhotos
          project={project}
          stage={stage}
          disabled={busy}
          onBusyChange={setSectionBusy}
          onError={setActionError}
          onChanged={reload}
        />
      </View>
    ),
    notes: (
      <ProjectNotes
        key="notes"
        project={project}
        stage={stage}
        disabled={busy}
        onBusyChange={setSectionBusy}
        onError={setActionError}
        onChanged={reload}
      />
    ),
  };

  return (
    <ThemedView style={styles.root}>
      {/* The native header menu; Stack.Toolbar renders nothing on web */}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu
          accessibilityLabel="More options"
          // Vertical dots: no plain SF Symbol for it, and Android needs an image anyway
          icon={require("@/assets/images/icons/more.png")}
          tintColor={theme.textPrimary}
          disabled={busy}
        >
          <Stack.Toolbar.MenuAction
            // Android only shows image icons on menu items
            icon={
              Platform.OS === "ios"
                ? "trash"
                : require("@/assets/images/icons/trash.png")
            }
            destructive
            onPress={() => {
              void handleDelete();
            }}
          >
            Delete project
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, Spacing.four) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.intro}>
          {justCreated ? (
            <ThemedText type="smallBold" style={{ color: theme.primary }}>
              Saved. Everything below is optional.
            </ThemedText>
          ) : null}
          <ThemedText type="subtitle">
            Welcome to the {project.title} dashboard
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Add or edit the project details here.
          </ThemedText>
        </View>

        <CoverPhoto
          project={project}
          stage={stage}
          disabled={busy}
          onBusyChange={setSectionBusy}
          onError={setActionError}
          onChanged={reload}
          onPressCover={() => {
            scrollRef.current?.scrollTo({ y: photosY.current, animated: true });
          }}
        />

        <View style={styles.stageRow}>
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.stageLabel}
          >
            {`Status: ${STAGE_LABELS[stage]}${project.paused ? " · Paused" : ""}`}
          </ThemedText>
          {stage === "in_progress" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                project.paused ? "Resume project" : "Pause project"
              }
              disabled={busy}
              onPress={() => {
                if (project.paused) {
                  void pauseActions.resume();
                } else {
                  pauseActions.openSheet();
                }
              }}
              style={({ pressed }) => [
                styles.stageBtn,
                styles.pauseBtn,
                { borderColor: theme.border },
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              {pauseActions.resuming ? (
                <ActivityIndicator color={theme.textPrimary} />
              ) : (
                <ThemedText type="smallBold">
                  {project.paused ? "Resume" : "Pause"}
                </ThemedText>
              )}
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={stageAction.label}
            disabled={busy}
            onPress={() => {
              void handleStageChange();
            }}
            style={({ pressed }) => [
              styles.stageBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}
          >
            {moving ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <ThemedText type="smallBold" style={{ color: theme.onPrimary }}>
                {stageAction.label}
              </ThemedText>
            )}
          </Pressable>
        </View>

        {stage === "in_progress" && project.pattern ? (
          <OpenPatternButton pattern={project.pattern} />
        ) : null}

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Title
          </ThemedText>
          <TextInput
            accessibilityLabel="Title"
            editable={!busy}
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (titleError && value.trim()) {
                setTitleError(null);
              }
            }}
            placeholderTextColor={theme.textSecondary}
            style={[
              styles.input,
              {
                color: theme.textPrimary,
                backgroundColor: theme.surface,
                borderColor: titleError ? theme.error : theme.border,
              },
            ]}
          />
          {titleError ? (
            <ThemedText type="small" style={{ color: theme.error }}>
              {titleError}
            </ThemedText>
          ) : null}
        </View>

        <HobbyPicker value={hobbyType} disabled={busy} onChange={setHobbyType} />

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Description
          </ThemedText>
          <TextInput
            accessibilityLabel="Description"
            editable={!busy}
            value={description}
            onChangeText={setDescription}
            placeholder="What are you making?"
            placeholderTextColor={theme.textSecondary}
            multiline
            style={[
              styles.input,
              styles.multiline,
              {
                color: theme.textPrimary,
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          />
        </View>

        {dirty ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save changes"
            disabled={busy}
            onPress={() => {
              void handleSave();
            }}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}
          >
            {saving ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <ThemedText style={{ color: theme.onPrimary }}>
                Save changes
              </ThemedText>
            )}
          </Pressable>
        ) : null}

        {actionError ? (
          <ThemedText type="small" style={{ color: theme.error }}>
            {actionError}
          </ThemedText>
        ) : null}

        {SECTION_ORDER[stage].map((section) => sections[section])}

        {/* Tucked below the current work: it's for looking back */}
        {project.seed ? <ProjectSeed seed={project.seed} /> : null}

        {Platform.OS === "web" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete project"
            disabled={busy}
            onPress={() => {
              void handleDelete();
            }}
            style={({ pressed }) => [
              styles.deleteBtn,
              { borderColor: theme.error },
              pressed && styles.pressed,
            ]}
          >
            {deleting ? (
              <ActivityIndicator color={theme.error} />
            ) : (
              <ThemedText style={{ color: theme.error }}>
                Delete project
              </ThemedText>
            )}
          </Pressable>
        ) : null}
      </ScrollView>

      <StagePrompt
        kind={stagePrompt}
        project={project}
        onClose={() => setStagePrompt(null)}
        onChanged={reload}
      />

      <PauseSheet
        visible={pauseActions.sheetVisible}
        pausing={pauseActions.pausing}
        error={pauseActions.pauseError}
        onCancel={pauseActions.closeSheet}
        onPause={pauseActions.pause}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.four,
  },
  state: {
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
    padding: Spacing.four,
  },
  stateText: {
    textAlign: "center",
  },
  retry: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  intro: {
    gap: Spacing.one,
  },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stageLabel: {
    flex: 1,
  },
  stageBtn: {
    minWidth: 88,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
  pauseBtn: {
    marginRight: Spacing.two,
    borderWidth: 1,
  },
  field: {
    gap: Spacing.one,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  primaryBtn: {
    alignSelf: "flex-end",
    minWidth: 88,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
  deleteBtn: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.four,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.6,
  },
});

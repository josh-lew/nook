import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HobbyPicker } from "@/components/ideas/hobby-picker";
import { StagePicker } from "@/components/project/stage-picker";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { isStage } from "@/constants/stages";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  insertProject,
  type HobbyType,
  type Stage,
} from "../../../lib/projects";

function parseStage(value: string | string[] | undefined): Stage {
  const raw = Array.isArray(value) ? value[0] : value;
  return isStage(raw) ? raw : "planning";
}

/**
 * Creates a Project without an Idea. Only the title, hobby and Stage are asked
 * for; the new Project's screen opens next, where everything else is added.
 */
export default function NewProjectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const params = useLocalSearchParams<{ status?: string }>();

  const [title, setTitle] = useState("");
  const [hobbyType, setHobbyType] = useState<HobbyType | null>(null);
  const [stage, setStage] = useState<Stage>(() => parseStage(params.status));
  const [titleError, setTitleError] = useState<string | null>(null);
  const [hobbyError, setHobbyError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const missingTitle = !title.trim();
    setTitleError(missingTitle ? "Title is required" : null);
    setHobbyError(hobbyType ? null : "Hobby is required");
    if (missingTitle || !hobbyType) {
      return;
    }

    setSubmitError(null);
    setSaving(true);

    const result = await insertProject({
      title: title.trim(),
      hobby_type: hobbyType,
      stage,
    });

    if (result.error || !result.data) {
      setSubmitError(result.error ?? "Could not create the Project.");
      setSaving(false);
      return;
    }

    // Replace the form, so going back from the Project skips it
    router.replace({
      pathname: "/project/[id]",
      params: { id: result.data.id, created: "1" },
    });
  };

  return (
    <ThemedView
      style={[
        styles.root,
        {
          paddingTop: insets.top + Spacing.three,
          paddingBottom: Math.max(insets.bottom, Spacing.three),
        },
      ]}
    >
      <View style={styles.header}>
        <ThemedText type="smallBold">New Project</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Photos, pattern, materials and notes are added on the Project.
        </ThemedText>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Title
          </ThemedText>
          <TextInput
            accessibilityLabel="Title"
            autoFocus
            editable={!saving}
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (titleError && value.trim()) {
                setTitleError(null);
              }
            }}
            placeholder="e.g. Cosy winter scarf"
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

        <HobbyPicker
          value={hobbyType}
          disabled={saving}
          error={hobbyError}
          onChange={(hobby) => {
            setHobbyType(hobby);
            setHobbyError(null);
          }}
        />

        <StagePicker value={stage} disabled={saving} onChange={setStage} />

        {submitError ? (
          <ThemedText type="small" style={{ color: theme.error }}>
            {submitError}
          </ThemedText>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
        >
          <ThemedText themeColor="textSecondary">Cancel</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create project"
          disabled={saving}
          onPress={() => {
            void handleSave();
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary },
            pressed && styles.pressed,
            saving && styles.disabled,
          ]}
        >
          {saving ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <ThemedText style={{ color: theme.onPrimary }}>Create</ThemedText>
          )}
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: Spacing.four,
  },
  header: {
    gap: Spacing.one,
    paddingBottom: Spacing.three,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: Spacing.three,
    paddingBottom: Spacing.four,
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
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  secondaryBtn: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
  },
  primaryBtn: {
    minWidth: 88,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.6,
  },
});

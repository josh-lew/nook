import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  DraggableList,
  useDragScroll,
  type DragProps,
} from "@/components/draggable-list";
import {
  CAPTURE_IDEA_FAB_SIZE,
  CaptureIdeaFab,
} from "@/components/ideas/capture-idea-fab";
import { IdeaCard } from "@/components/ideas/idea-card";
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
  getIdeas,
  type IdeaListItem,
  type IdeaSort,
} from "../../../../lib/projects";

const IDEA_SORTS = LIST_SORTS as readonly IdeaSort[];

export default function IdeasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [ideas, setIdeas] = useState<IdeaListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { hobby, sort, setHobby, setSort, canReorder } =
    useListQuery<IdeaSort>();
  const saveOrder = useReorderList(setError);
  const { scroll, scrollViewProps } = useDragScroll(BottomTabInset);

  /** Only the latest load may update the list, so a quick filter change can't be overwritten by a slower earlier one. */
  const latestLoad = useRef(0);

  const loadIdeas = useCallback(async () => {
    const load = ++latestLoad.current;
    setLoading(true);
    setError(null);

    const result = await getIdeas({ hobby, sort });
    if (load !== latestLoad.current) {
      return;
    }

    if (result.error) {
      setIdeas([]);
      setError(result.error);
      setLoading(false);
      return;
    }

    setIdeas(result.data ?? []);
    setLoading(false);
  }, [hobby, sort]);

  const renderIdea = (idea: IdeaListItem, dragProps?: DragProps) => (
    <IdeaCard
      key={idea.id}
      idea={idea}
      dragProps={dragProps}
      onPress={() => {
        router.push({ pathname: "/idea/[id]", params: { id: idea.id } });
      }}
    />
  );

  useFocusEffect(
    useCallback(() => {
      void loadIdeas();
    }, [loadIdeas]),
  );

  return (
    <ThemedView style={[styles.root, { paddingTop: insets.top }]}>
      <Animated.ScrollView
        {...scrollViewProps}
        contentContainerStyle={[
          styles.content,
          // Leave room so the last card can scroll clear of the button
          {
            paddingBottom:
              BottomTabInset + CAPTURE_IDEA_FAB_SIZE + Spacing.five,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText type="subtitle">Ideas</ThemedText>
        <ThemedText themeColor="textSecondary">
          Things you might make one day.
        </ThemedText>

        <ListControls
          hobby={hobby}
          onHobbyChange={setHobby}
          sort={sort}
          sorts={IDEA_SORTS}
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
              accessibilityLabel="Retry loading ideas"
              onPress={() => {
                void loadIdeas();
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

        {!loading && !error && ideas.length === 0 ? (
          <View style={styles.state}>
            <ThemedText themeColor="textSecondary" style={styles.stateText}>
              {hobby
                ? "No ideas for this hobby yet"
                : "No ideas yet — tap + to capture one"}
            </ThemedText>
          </View>
        ) : null}

        {!loading && !error && ideas.length > 0 ? (
          <View style={styles.list}>
            {canReorder ? (
              <DraggableList
                items={ideas}
                gap={Spacing.two}
                scroll={scroll}
                renderItem={renderIdea}
                onReorder={(reordered) => {
                  setIdeas(reordered);
                  saveOrder(reordered);
                }}
              />
            ) : (
              ideas.map((idea) => renderIdea(idea))
            )}
          </View>
        ) : null}
      </Animated.ScrollView>

      <CaptureIdeaFab />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  state: {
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

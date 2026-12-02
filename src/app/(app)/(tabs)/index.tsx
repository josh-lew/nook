import { useFocusEffect, useRouter, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CarouselCard } from "@/components/home/carousel-card";
import { HomeCarousel } from "@/components/home/home-carousel";
import {
  CAPTURE_IDEA_FAB_SIZE,
  CaptureIdeaFab,
} from "@/components/ideas/capture-idea-fab";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { HOBBY_ICONS, HOBBY_LABELS } from "@/constants/hobbies";
import { BottomTabInset, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  getHome,
  type Home,
  type ProjectListItem,
  type Stage,
} from "../../../../lib/projects";

const EMPTY_HOME: Home = {
  inProgress: [],
  upNext: [],
  ideas: [],
  recentlyCompleted: [],
};

/** The Projects tab, opened at one Stage's page. */
function stagePage(stage: Stage): Href {
  return { pathname: "/explore", params: { stage } };
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [home, setHome] = useState<Home>(EMPTY_HOME);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Only the latest load may update Home, so a slow earlier one can't overwrite it. */
  const latestLoad = useRef(0);

  const loadHome = useCallback(async () => {
    const load = ++latestLoad.current;
    setError(null);

    const result = await getHome();
    if (load !== latestLoad.current) {
      return;
    }

    if (result.error !== null) {
      setError(result.error);
    } else {
      setHome(result.data);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHome();
    }, [loadHome]),
  );

  const openProject = (id: string) =>
    router.push({ pathname: "/project/[id]", params: { id } });

  const projectCard = (project: ProjectListItem) => (
    <CarouselCard
      key={project.id}
      title={project.title}
      photoUrl={project.photoUrl}
      fallbackIcon={HOBBY_ICONS[project.hobbyType]}
      accessibilitySuffix={`${HOBBY_LABELS[project.hobbyType]} project`}
      onPress={() => openProject(project.id)}
    />
  );

  return (
    <ThemedView style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <ThemedText
          type="subtitle"
          style={[styles.logo, { color: theme.primary }]}
          accessibilityRole="header"
          accessibilityLabel="Nook"
        >
          Nook
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={Spacing.two}
          onPress={() => router.push("/settings")}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <SymbolView
            name={{ ios: "gearshape", android: "settings", web: "settings" }}
            size={26}
            tintColor={theme.textPrimary}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          // Leave room so the last carousel can scroll clear of the button
          {
            paddingBottom: BottomTabInset + CAPTURE_IDEA_FAB_SIZE + Spacing.five,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={theme.textPrimary} />
          </View>
        ) : null}

        {error ? (
          <View style={styles.state}>
            <ThemedText themeColor="textSecondary" style={styles.stateText}>
              {error}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading Home"
              onPress={() => {
                void loadHome();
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

        {!loading && !error ? (
          <>
            <HomeCarousel
              title="In progress"
              emptyText="Nothing on the go. Start one from Up next."
              onSeeAll={() => router.navigate(stagePage("in_progress"))}
            >
              {home.inProgress.map(projectCard)}
            </HomeCarousel>

            <HomeCarousel
              title="Up next"
              emptyText="No Projects planned yet. Promote an Idea to plan it."
              onSeeAll={() => router.navigate(stagePage("planning"))}
            >
              {home.upNext.map(projectCard)}
            </HomeCarousel>

            <HomeCarousel
              title="Ideas"
              emptyText="No ideas yet. Tap + to capture one."
              onSeeAll={() => router.navigate("/ideas")}
            >
              {home.ideas.map((idea) => (
                <CarouselCard
                  key={idea.id}
                  title={idea.title}
                  photoUrl={idea.photoUrl}
                  accessibilitySuffix="idea"
                  onPress={() =>
                    router.push({
                      pathname: "/idea/[id]",
                      params: { id: idea.id },
                    })
                  }
                />
              ))}
            </HomeCarousel>

            <HomeCarousel
              title="Recently completed"
              emptyText="Your finished makes will show up here."
              onSeeAll={() => router.navigate(stagePage("completed"))}
            >
              {home.recentlyCompleted.map(projectCard)}
            </HomeCarousel>
          </>
        ) : null}
      </ScrollView>

      <CaptureIdeaFab />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  logo: {
    fontWeight: 800,
    letterSpacing: -0.5,
  },
  content: {
    flexGrow: 1,
    paddingTop: Spacing.two,
    gap: Spacing.four,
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

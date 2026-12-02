import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProjectCategory } from "@/components/explore/add-project-modal";
import { PageDots } from "@/components/explore/page-dots";
import { StatusPage } from "@/components/explore/status-page";
import { ThemedView } from "@/components/themed-view";
import { Spacing } from "@/constants/theme";
import { isStage } from "@/constants/stages";
import type { Stage } from "../../../../lib/projects";

const PAGES: {
  title: string;
  subtitle: string;
  category: ProjectCategory;
  stage: Stage;
}[] = [
  {
    title: "Planning",
    subtitle: "Projects you’re planning will show up here.",
    category: "planning",
    stage: "planning",
  },
  {
    title: "In Progress",
    subtitle: "Projects you’re working on will show up here.",
    category: "inProgress",
    stage: "in_progress",
  },
  {
    title: "Gallery",
    subtitle: "Your finished projects, in your order.",
    category: "completed",
    stage: "completed",
  },
];

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const [listVersion, setListVersion] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const router = useRouter();

  // "See all" on Home opens this tab at a Stage's page
  const { stage } = useLocalSearchParams<{ stage?: string }>();
  /** The page asked for, kept until the pager has laid out and can scroll to it. */
  const pendingPage = useRef<number | null>(null);

  const scrollToPendingPage = useCallback(() => {
    if (pendingPage.current === null) {
      return;
    }
    // The scroll event that follows moves the page dots
    pager.current?.scrollTo({ x: pendingPage.current * width, animated: false });
  }, [width]);

  useEffect(() => {
    if (!isStage(stage)) {
      return;
    }
    pendingPage.current = PAGES.findIndex((page) => page.stage === stage);
    scrollToPendingPage();
    // Clear it so the same "See all" works again after swiping away
    router.setParams({ stage: undefined });
  }, [stage, router, scrollToPendingPage]);

  const syncActiveIndex = (offsetX: number) => {
    const nextIndex = Math.round(offsetX / width);
    const clamped = Math.max(0, Math.min(nextIndex, PAGES.length - 1));
    setActiveIndex((current) => (current === clamped ? current : clamped));
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    // Reached the page "See all" asked for, so later layouts leave the pager alone
    if (Math.round(offsetX / width) === pendingPage.current) {
      pendingPage.current = null;
    }
    syncActiveIndex(offsetX);
  };

  return (
    <ThemedView style={[styles.root, { paddingTop: insets.top }]}>
      <PageDots count={PAGES.length} activeIndex={activeIndex} />

      <ScrollView
        ref={pager}
        onLayout={scrollToPendingPage}
        onScrollBeginDrag={() => {
          // Swiping by hand overrides the page "See all" asked for
          pendingPage.current = null;
        }}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.pager}
        accessibilityLabel="Project status pages"
      >
        {PAGES.map((page) => (
          <StatusPage
            key={page.title}
            title={page.title}
            subtitle={page.subtitle}
            category={page.category}
            listVersion={listVersion}
            onProjectsChanged={() => setListVersion((version) => version + 1)}
          />
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pager: {
    flex: 1,
    marginTop: Spacing.one,
  },
});

import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type HomeCarouselProps = {
  title: string;
  /** Shown in place of the cards when there are none. */
  emptyText: string;
  onSeeAll: () => void;
  children: ReactNode[];
};

/** A titled, horizontally scrolling row of cards on Home, with "See all". */
export function HomeCarousel({
  title,
  emptyText,
  onSeeAll,
  children,
}: HomeCarouselProps) {
  const theme = useTheme();

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <ThemedText type="default" style={styles.title} accessibilityRole="header">
          {title}
        </ThemedText>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`See all ${title}`}
          hitSlop={Spacing.two}
          onPress={onSeeAll}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <ThemedText type="smallBold" themeColor="primary">
            See all
          </ThemedText>
        </Pressable>
      </View>

      {children.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.empty, { backgroundColor: theme.surface }]}>
          <ThemedText type="small" themeColor="textSecondary">
            {emptyText}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.four,
  },
  title: {
    fontWeight: 700,
  },
  row: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  empty: {
    marginHorizontal: Spacing.four,
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
});

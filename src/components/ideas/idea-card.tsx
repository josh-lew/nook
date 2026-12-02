import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";

import type { DragProps } from "@/components/draggable-list";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { IdeaListItem } from "../../../lib/projects";

type IdeaCardProps = {
  idea: IdeaListItem;
  onPress: () => void;
  /** From DraggableList, when the card can be reordered. */
  dragProps?: DragProps;
};

export function IdeaCard({ idea, onPress, dragProps }: IdeaCardProps) {
  const theme = useTheme();

  return (
    <Pressable
      {...dragProps}
      accessibilityRole="button"
      accessibilityLabel={`${idea.title} idea`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.surface },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.imageWrap, { backgroundColor: theme.border }]}>
        {idea.photoUrl ? (
          <Image
            source={{ uri: idea.photoUrl }}
            style={styles.image}
            contentFit="cover"
            accessibilityLabel={`${idea.title} photo`}
          />
        ) : (
          <SymbolView
            name={{ ios: "lightbulb", android: "lightbulb", web: "lightbulb" }}
            size={24}
            tintColor={theme.textSecondary}
          />
        )}
      </View>

      <ThemedText type="smallBold" numberOfLines={2} style={styles.title}>
        {idea.title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
    borderRadius: Spacing.two,
    padding: Spacing.two,
  },
  imageWrap: {
    width: 64,
    height: 64,
    borderRadius: Spacing.two,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  title: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";

import type { DragProps } from "@/components/draggable-list";
import { ThemedText } from "@/components/themed-text";
import { HOBBY_ICONS, HOBBY_LABELS } from "@/constants/hobbies";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { ProjectListItem } from "../../../lib/projects";

type GalleryTileProps = {
  project: ProjectListItem;
  onPress: () => void;
  /** From DraggableGrid, when the tile can be reordered. */
  dragProps?: DragProps;
};

/** A Completed Project in the Gallery: its cover photo, or its hobby's icon without one. */
export function GalleryTile({ project, onPress, dragProps }: GalleryTileProps) {
  const theme = useTheme();
  const hobby = HOBBY_LABELS[project.hobbyType];

  return (
    <Pressable
      {...dragProps}
      accessibilityRole="button"
      accessibilityLabel={`${project.title}, ${hobby} project`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.cover, { backgroundColor: theme.surface }]}>
        {project.photoUrl ? (
          <Image
            source={{ uri: project.photoUrl }}
            style={styles.photo}
            contentFit="cover"
            accessibilityLabel={`${project.title} cover photo`}
          />
        ) : (
          <Image
            source={HOBBY_ICONS[project.hobbyType]}
            style={styles.icon}
            contentFit="contain"
            accessibilityLabel={`${hobby} icon`}
          />
        )}
      </View>

      <View style={styles.caption}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {project.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {hobby}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    gap: Spacing.one,
  },
  cover: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: Spacing.two,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  icon: {
    width: "40%",
    height: "40%",
  },
  caption: {
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/** Width of a card, so a carousel can show a peek of the next one. */
export const CAROUSEL_CARD_WIDTH = 140;

type CarouselCardProps = {
  title: string;
  photoUrl: string | null;
  /** Shown in place of a missing photo: a hobby icon, or an Idea's lightbulb. */
  fallbackIcon?: number;
  /** Read out after the title, such as "Knit project" or "idea". */
  accessibilitySuffix: string;
  onPress: () => void;
};

/** An Idea or Project in a Home carousel: its photo and title. */
export function CarouselCard({
  title,
  photoUrl,
  fallbackIcon,
  accessibilitySuffix,
  onPress,
}: CarouselCardProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${accessibilitySuffix}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.cover, { backgroundColor: theme.surface }]}>
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.photo}
            contentFit="cover"
          />
        ) : fallbackIcon ? (
          <Image source={fallbackIcon} style={styles.icon} contentFit="contain" />
        ) : (
          <SymbolView
            name={{ ios: "lightbulb", android: "lightbulb", web: "lightbulb" }}
            size={32}
            tintColor={theme.textSecondary}
          />
        )}
      </View>

      <ThemedText type="smallBold" numberOfLines={2}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CAROUSEL_CARD_WIDTH,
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
  pressed: {
    opacity: 0.7,
  },
});

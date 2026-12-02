import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Spacing } from "@/constants/theme";
import {
  useThemePreference,
  type ThemePreference,
} from "@/contexts/theme-preference-context";
import { useTheme } from "@/hooks/use-theme";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const { preference, setPreference } = useThemePreference();

  return (
    <ThemedView style={styles.root}>
      <View style={styles.section}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          Appearance
        </ThemedText>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Theme"
          style={[
            styles.segments,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {THEME_OPTIONS.map((option) => {
            const selected = option.value === preference;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityState={{ selected }}
                onPress={() => setPreference(option.value)}
                style={({ pressed }) => [
                  styles.segment,
                  selected && { backgroundColor: theme.primary },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText
                  type="smallBold"
                  style={{
                    color: selected ? theme.onPrimary : theme.textPrimary,
                  }}
                >
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    padding: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  segments: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.half,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.two,
    borderRadius: Spacing.one + Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

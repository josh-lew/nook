import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { STAGE_LABELS } from "@/constants/stages";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { Stage } from "../../../lib/projects";

const STAGES: Stage[] = ["planning", "in_progress", "completed"];

type StagePickerProps = {
  value: Stage;
  onChange: (stage: Stage) => void;
  disabled?: boolean;
};

/** Single-choice Stage chips for a new Project. */
export function StagePicker({ value, onChange, disabled }: StagePickerProps) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <ThemedText type="small" themeColor="textSecondary">
        Stage
      </ThemedText>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {STAGES.map((stage) => {
          const selected = value === stage;
          return (
            <Pressable
              key={stage}
              accessibilityRole="radio"
              accessibilityLabel={STAGE_LABELS[stage]}
              accessibilityState={{ checked: selected }}
              disabled={disabled}
              onPress={() => onChange(stage)}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? theme.border : theme.surface,
                  borderColor: selected ? theme.primary : theme.border,
                },
              ]}
            >
              <ThemedText type="small">{STAGE_LABELS[stage]}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.one,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  chip: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
});

import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { HOBBY_OPTIONS } from "@/components/ideas/hobby-picker";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { HobbyType, ListSort } from "../../lib/projects";

const SORT_LABELS: Record<ListSort, string> = {
  my_order: "My order",
  newest: "Newest",
  oldest: "Oldest",
  title: "A–Z",
  completed: "Completion date",
};

/** The sorts every list offers; Completed adds `completed`. */
export const LIST_SORTS: readonly ListSort[] = [
  "my_order",
  "newest",
  "oldest",
  "title",
];

/**
 * A list's hobby filter and sort, starting at every hobby in my order.
 * `canReorder` is false while filtered or sorted any other way, because a
 * drag then can't say where an item sits in the whole ranking.
 */
export function useListQuery<Sort extends ListSort = ListSort>() {
  const [hobby, setHobby] = useState<HobbyType | null>(null);
  const [sort, setSort] = useState<Sort | "my_order">("my_order");

  return {
    hobby,
    sort,
    setHobby,
    setSort,
    canReorder: sort === "my_order" && hobby === null,
  };
}

type ListControlsProps<Sort extends ListSort> = {
  hobby: HobbyType | null;
  onHobbyChange: (hobby: HobbyType | null) => void;
  sort: Sort;
  sorts: readonly Sort[];
  onSortChange: (sort: Sort) => void;
  /** Whether a drag would save; explains why not otherwise. */
  canReorder: boolean;
};

/** Hobby filter and sort chips above a list. */
export function ListControls<Sort extends ListSort>({
  hobby,
  onHobbyChange,
  sort,
  sorts,
  onSortChange,
  canReorder,
}: ListControlsProps<Sort>) {
  const hobbies: { value: HobbyType | null; label: string }[] = [
    { value: null, label: "All" },
    ...HOBBY_OPTIONS,
  ];

  return (
    <View style={styles.controls}>
      <ChipRow
        label="Filter by hobby"
        options={hobbies.map((option) => ({
          key: option.value ?? "all",
          label: option.label,
          selected: hobby === option.value,
          onPress: () => onHobbyChange(option.value),
        }))}
      />
      <ChipRow
        label="Sort by"
        options={sorts.map((option) => ({
          key: option,
          label: SORT_LABELS[option],
          selected: sort === option,
          onPress: () => onSortChange(option),
        }))}
      />
      {canReorder ? null : (
        <ThemedText type="small" themeColor="textSecondary">
          Choose All and My order to drag cards into order.
        </ThemedText>
      )}
    </View>
  );
}

type ChipOption = {
  key: string;
  label: string;
  selected: boolean;
  onPress: () => void;
};

function ChipRow({ label, options }: { label: string; options: ChipOption[] }) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={styles.chips}
    >
      {options.map((option) => (
        <Pressable
          key={option.key}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          accessibilityState={{ checked: option.selected }}
          onPress={option.onPress}
          style={({ pressed }) => [
            styles.chip,
            {
              backgroundColor: option.selected ? theme.border : theme.surface,
              borderColor: option.selected ? theme.primary : theme.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <ThemedText type="small">{option.label}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.one,
  },
  chip: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});

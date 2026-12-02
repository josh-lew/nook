import type { HobbyType } from "../../lib/projects";

/** Every hobby, with its label, in the order they're offered. */
export const HOBBY_OPTIONS: { value: HobbyType; label: string }[] = [
  { value: "crochet", label: "Crochet" },
  { value: "knit", label: "Knit" },
  { value: "sewing", label: "Sewing" },
];

/** A hobby's label, as shown to the maker. */
export const HOBBY_LABELS = Object.fromEntries(
  HOBBY_OPTIONS.map((option) => [option.value, option.label]),
) as Record<HobbyType, string>;

/** A hobby's icon, also shown in place of a missing photo. */
export const HOBBY_ICONS: Record<HobbyType, number> = {
  crochet: require("@/assets/images/icons/crocheting.png"),
  knit: require("@/assets/images/icons/knitting.png"),
  sewing: require("@/assets/images/icons/sewing-machine.png"),
};

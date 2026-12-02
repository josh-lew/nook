import type { HobbyType } from "../../lib/projects";

/** Every hobby, with its label, in the order they're offered. */
export const HOBBY_OPTIONS: { value: HobbyType; label: string }[] = [
  { value: "crochet", label: "Crochet" },
  { value: "knit", label: "Knit" },
  { value: "sewing", label: "Sewing" },
];

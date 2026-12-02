import type { Stage } from "../../lib/projects";

export const STAGE_LABELS: Record<Stage, string> = {
  planning: "Planning",
  in_progress: "In Progress",
  completed: "Completed",
};

/** Every Stage, in the order a Project moves through them. */
export const STAGES: readonly Stage[] = ["planning", "in_progress", "completed"];

export function isStage(value: unknown): value is Stage {
  return STAGES.includes(value as Stage);
}

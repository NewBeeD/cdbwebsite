/** The seven project statuses, in the order a project usually moves through them. */
export const PROJECT_STATUSES = [
  "idea",
  "planning",
  "seeking-funds",
  "in-progress",
  "completed",
  "on-hold",
  "advocating",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  idea: "Idea",
  planning: "Planning",
  "seeking-funds": "Seeking funds",
  "in-progress": "In progress",
  completed: "Completed",
  "on-hold": "On hold",
  advocating: "Advocating",
};

/** One plain sentence per status, for help text and legends. */
export const STATUS_MEANINGS: Record<ProjectStatus, string> = {
  idea: "Suggested and written down. No work or money yet.",
  planning: "Costs, permissions and people are being worked out.",
  "seeking-funds": "Planned and costed. Raising the money to start.",
  "in-progress": "Work has started. The bar shows finished milestones.",
  completed: "Every milestone is done.",
  "on-hold": "Paused. The reason is always shown.",
  advocating: "Only government can deliver this. We show the actions taken.",
};

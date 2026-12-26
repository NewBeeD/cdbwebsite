// Who may do what in /admin. Pure data and functions, safe to import anywhere and unit-tested.
// The database enforces the money rules on its own (triggers); this decides what each
// role is shown and which pages and actions it may reach.

export const ROLES = [
  "admin",
  "treasurer",
  "editor",
  "project_lead",
  "reviewer",
  "board_member",
  "volunteer",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  treasurer: "Treasurer",
  editor: "Editor",
  project_lead: "Project lead",
  reviewer: "Reviewer",
  board_member: "Fund Board member",
  volunteer: "Volunteer",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "Everything, including staff logins and site settings.",
  treasurer: "Adds money entries and reconciles the bank.",
  editor: "Posts news and events, and keeps projects up to date.",
  project_lead: "Updates milestones and news for their own projects.",
  reviewer: "Approves money entries (the second sign-off).",
  board_member: "Approves Fund money and checks Fund reconciliations.",
  volunteer: 'Reads and answers "Check on someone" requests in an emergency.',
};

/**
 * Roles that must use two-factor login (an authenticator app code) on every sign-in.
 * Volunteers too: check requests hold where vulnerable people live.
 */
export const TWO_FACTOR_ROLES: readonly Role[] = [
  "admin",
  "treasurer",
  "reviewer",
  "board_member",
  "volunteer",
];

/** Roles the database lets add money entries, receipts and bank checks. */
export const MONEY_ENTRY_ROLES: readonly Role[] = ["admin", "treasurer"];

/** Roles the database lets approve a money entry (never their own). */
export const MONEY_APPROVER_ROLES: readonly Role[] = [
  "admin",
  "treasurer",
  "reviewer",
  "board_member",
];

export type Section =
  | "dashboard"
  | "money"
  | "reports"
  | "projects"
  | "content"
  | "promises"
  | "messages"
  | "subscribers"
  | "volunteers"
  | "ideas"
  | "issues"
  | "emergency"
  | "checks"
  | "settings"
  | "users"
  | "audit";

type SectionInfo = {
  href: string;
  label: string;
  description: string;
  roles: readonly Role[];
};

/** The admin menu, in order. A section is shown only to the roles listed. */
export const SECTIONS: Record<Section, SectionInfo> = {
  dashboard: {
    href: "/admin",
    label: "Dashboard",
    description: "What is waiting for you.",
    roles: ROLES,
  },
  money: {
    href: "/admin/money",
    label: "Money",
    description: "Money in and out, approvals and bank reconciliation.",
    roles: ["admin", "treasurer", "reviewer", "board_member"],
  },
  reports: {
    href: "/admin/reports",
    label: "Reports",
    description: "Monthly reports and the one-page notice-board summary.",
    roles: ["admin", "treasurer", "reviewer", "board_member"],
  },
  projects: {
    href: "/admin/projects",
    label: "Projects",
    description: "Projects, milestones and advocacy actions.",
    roles: ["admin", "editor", "project_lead"],
  },
  content: {
    href: "/admin/content",
    label: "News and events",
    description: "News posts, events and documents.",
    roles: ["admin", "editor", "project_lead"],
  },
  promises: {
    href: "/admin/promises",
    label: "Promises",
    description: "The promise tracker, and the record of past government promises.",
    roles: ["admin", "editor"],
  },
  messages: {
    href: "/admin/messages",
    label: "Messages",
    description: "Messages sent through the contact form (private).",
    roles: ["admin"],
  },
  subscribers: {
    href: "/admin/subscribers",
    label: "News sign-ups",
    description: "People who asked for news by email or WhatsApp (private).",
    roles: ["admin"],
  },
  volunteers: {
    href: "/admin/volunteers",
    label: "Volunteers",
    description: "People who signed up to volunteer, with their skills (private).",
    roles: ["admin"],
  },
  ideas: {
    href: "/admin/ideas",
    label: "Ideas box",
    description: "Ideas sent in: what should we fix next? (private).",
    roles: ["admin", "editor"],
  },
  issues: {
    href: "/admin/issues",
    label: "Problems reported",
    description: "Read reported problems, publish them on the Issues list and keep their status.",
    roles: ["admin", "editor"],
  },
  emergency: {
    href: "/admin/emergency",
    label: "Emergency page",
    description: "Shelters, emergency numbers, roads and supply points on /emergency.",
    roles: ["admin", "editor"],
  },
  checks: {
    href: "/admin/checks",
    label: "Check on someone",
    description: "Requests from families to check on a relative (private).",
    roles: ["admin", "volunteer"],
  },
  settings: {
    href: "/admin/settings",
    label: "Site settings",
    description: "Emergency mode and the WhatsApp link.",
    roles: ["admin"],
  },
  users: {
    href: "/admin/users",
    label: "Staff logins",
    description: "Invite people and choose their roles.",
    roles: ["admin"],
  },
  audit: {
    href: "/admin/audit",
    label: "Audit log",
    description: "Every change to the data: who, what and when. Read only.",
    roles: ["admin"],
  },
};

export const SECTION_ORDER: readonly Section[] = [
  "dashboard",
  "money",
  "reports",
  "projects",
  "content",
  "promises",
  "messages",
  "subscribers",
  "volunteers",
  "ideas",
  "issues",
  "checks",
  "emergency",
  "settings",
  "users",
  "audit",
];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function isSection(value: unknown): value is Section {
  return typeof value === "string" && Object.hasOwn(SECTIONS, value);
}

export function hasAnyRole(roles: readonly Role[], wanted: readonly Role[]): boolean {
  return roles.some((role) => wanted.includes(role));
}

export function canAccess(roles: readonly Role[], section: Section): boolean {
  // Every active staff login has a dashboard, even before a role is given.
  if (section === "dashboard") return true;
  return hasAnyRole(roles, SECTIONS[section].roles);
}

/** The menu for these roles, in order. */
export function sectionsFor(roles: readonly Role[]): Section[] {
  return SECTION_ORDER.filter((section) => canAccess(roles, section));
}

export function requiresTwoFactor(roles: readonly Role[]): boolean {
  return hasAnyRole(roles, TWO_FACTOR_ROLES);
}

/** Whether this person may approve a pending entry in this bucket (never their own). */
export function canApproveEntry(
  approver: { id: string; roles: readonly Role[] },
  entry: { createdById: string; bucket: "campaign" | "fund" | "restricted" },
): boolean {
  if (approver.id === entry.createdById) return false;
  if (entry.bucket === "fund") return approver.roles.includes("board_member");
  return hasAnyRole(approver.roles, MONEY_APPROVER_ROLES);
}

/** Whether this person may add money entries, corrections, receipts and bank checks. */
export function canEnterMoney(roles: readonly Role[]): boolean {
  return hasAnyRole(roles, MONEY_ENTRY_ROLES);
}

/**
 * Whether this person may check a bank check someone else prepared (never their own;
 * the Fund's books need a board member). Approving a redacted receipt follows the same rule.
 */
export function canCheckReconciliation(
  checker: { id: string; roles: readonly Role[] },
  draft: { preparedById: string; bucket: "campaign" | "fund" | "restricted" },
): boolean {
  return canApproveEntry(checker, { createdById: draft.preparedById, bucket: draft.bucket });
}

/**
 * Whether this person may save and publish a monthly report: an admin or treasurer, or a
 * Fund board member for the Fund's books. (The database checks the same.) Anyone in the
 * reports section may preview one.
 */
export function canPublishReport(roles: readonly Role[], books: string): boolean {
  return canEnterMoney(roles) || (books === "fund" && roles.includes("board_member"));
}

/** Roles the database lets change any project, advocacy action, event, post or document. */
export const CONTENT_EDITOR_ROLES: readonly Role[] = ["admin", "editor"];

/** Admin or editor: every project, advocacy action, event, news post and document. */
export function canManageContent(roles: readonly Role[]): boolean {
  return hasAnyRole(roles, CONTENT_EDITOR_ROLES);
}

/**
 * Whether this person may change a project's milestones, news posts and photos: content
 * editors for every project, a project lead only for a project they lead. (The database
 * checks the same: actor_may_edit_content().)
 */
export function canEditProjectWork(
  person: { id: string; roles: readonly Role[] },
  project: { leadId: string | null } | null,
): boolean {
  if (canManageContent(person.roles)) return true;
  return person.roles.includes("project_lead") && project !== null && project.leadId === person.id;
}

/** Roles in a fixed, readable order, without repeats. */
export function sortRoles(roles: readonly Role[]): Role[] {
  return ROLES.filter((role) => roles.includes(role));
}

export function describeRoles(roles: readonly Role[]): string {
  const sorted = sortRoles(roles);
  return sorted.length ? sorted.map((role) => ROLE_LABELS[role]).join(", ") : "No role yet";
}

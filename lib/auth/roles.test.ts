import { describe, expect, it } from "vitest";
import {
  canAccess,
  canApproveEntry,
  canEditProjectWork,
  canManageContent,
  canPublishReport,
  describeRoles,
  requiresTwoFactor,
  sectionsFor,
  type Role,
} from "./roles";
import {
  normaliseEmail,
  parseInviteForm,
  parseTotpCode,
  passwordProblem,
  safeAdminPath,
} from "./forms";

describe("sections by role", () => {
  it("keeps editors and project leads away from money", () => {
    for (const role of ["editor", "project_lead"] as Role[]) {
      expect(canAccess([role], "money")).toBe(false);
      expect(canAccess([role], "reports")).toBe(false);
      expect(canAccess([role], "users")).toBe(false);
      expect(canAccess([role], "content")).toBe(true);
    }
  });

  it("gives money roles the money section but not staff logins", () => {
    for (const role of ["treasurer", "reviewer", "board_member"] as Role[]) {
      expect(canAccess([role], "money")).toBe(true);
      expect(canAccess([role], "users")).toBe(false);
      expect(canAccess([role], "settings")).toBe(false);
    }
  });

  it("shows the admin every section, in menu order", () => {
    expect(sectionsFor(["admin"])).toEqual([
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
    ]);
  });

  it("keeps check requests for the admin and volunteers, and asks volunteers for two-factor", () => {
    expect(sectionsFor(["volunteer"])).toEqual(["dashboard", "checks"]);
    for (const role of [
      "treasurer",
      "editor",
      "project_lead",
      "reviewer",
      "board_member",
    ] as Role[]) {
      expect(canAccess([role], "checks")).toBe(false);
    }
    expect(requiresTwoFactor(["volunteer"])).toBe(true);
    expect(canAccess(["editor"], "emergency")).toBe(true);
    expect(canAccess(["volunteer"], "emergency")).toBe(false);
  });

  it("keeps the audit log for the admin only", () => {
    for (const role of [
      "treasurer",
      "editor",
      "project_lead",
      "reviewer",
      "board_member",
    ] as Role[]) {
      expect(canAccess([role], "audit")).toBe(false);
    }
    expect(canAccess(["admin"], "audit")).toBe(true);
  });

  it("combines several roles", () => {
    expect(sectionsFor(["editor", "reviewer"])).toEqual([
      "dashboard",
      "money",
      "reports",
      "projects",
      "content",
      "promises",
      "ideas",
      "issues",
      "emergency",
    ]);
  });

  it("keeps the volunteer list for the admin only", () => {
    for (const role of [
      "treasurer",
      "editor",
      "project_lead",
      "reviewer",
      "board_member",
      "volunteer",
    ] as Role[]) {
      expect(canAccess([role], "volunteers")).toBe(false);
    }
    expect(canAccess(["admin"], "volunteers")).toBe(true);
    expect(canAccess(["editor"], "issues")).toBe(true);
    expect(canAccess(["project_lead"], "issues")).toBe(false);
  });

  it("shows only the dashboard to someone with no role", () => {
    expect(sectionsFor([])).toEqual(["dashboard"]);
  });
});

describe("content permissions", () => {
  const lead = { id: "lead-1", roles: ["project_lead"] as Role[] };

  it("lets admins and editors change everything", () => {
    expect(canManageContent(["admin"])).toBe(true);
    expect(canManageContent(["editor"])).toBe(true);
    expect(canManageContent(["project_lead"])).toBe(false);
    expect(canManageContent(["treasurer"])).toBe(false);
    expect(canEditProjectWork({ id: "e", roles: ["editor"] }, { leadId: "someone" })).toBe(true);
    expect(canEditProjectWork({ id: "e", roles: ["editor"] }, null)).toBe(true);
  });

  it("lets a project lead change only the projects they lead", () => {
    expect(canEditProjectWork(lead, { leadId: "lead-1" })).toBe(true);
    expect(canEditProjectWork(lead, { leadId: "lead-2" })).toBe(false);
    expect(canEditProjectWork(lead, { leadId: null })).toBe(false);
    // A post that isn't about a project belongs to the editors.
    expect(canEditProjectWork(lead, null)).toBe(false);
  });

  it("gives other roles no project work", () => {
    expect(canEditProjectWork({ id: "t", roles: ["treasurer"] }, { leadId: "t" })).toBe(false);
  });
});

describe("two-factor", () => {
  it("is required for admin, treasurer, reviewer and board member", () => {
    for (const role of ["admin", "treasurer", "reviewer", "board_member"] as Role[]) {
      expect(requiresTwoFactor([role])).toBe(true);
    }
  });

  it("is optional for editors and project leads, unless they hold a money role too", () => {
    expect(requiresTwoFactor(["editor"])).toBe(false);
    expect(requiresTwoFactor(["project_lead"])).toBe(false);
    expect(requiresTwoFactor(["editor", "reviewer"])).toBe(true);
  });
});

describe("canApproveEntry", () => {
  const me = "user-1";
  it("never lets anyone approve their own entry, admin included", () => {
    expect(
      canApproveEntry(
        { id: me, roles: ["admin", "board_member"] },
        { createdById: me, bucket: "campaign" },
      ),
    ).toBe(false);
  });

  it("needs a board member for Fund entries", () => {
    const entry = { createdById: "user-2", bucket: "fund" as const };
    expect(canApproveEntry({ id: me, roles: ["reviewer"] }, entry)).toBe(false);
    expect(canApproveEntry({ id: me, roles: ["admin"] }, entry)).toBe(false);
    expect(canApproveEntry({ id: me, roles: ["board_member"] }, entry)).toBe(true);
  });

  it("lets money roles approve campaign and restricted entries, but not editors", () => {
    for (const bucket of ["campaign", "restricted"] as const) {
      const entry = { createdById: "user-2", bucket };
      expect(canApproveEntry({ id: me, roles: ["reviewer"] }, entry)).toBe(true);
      expect(canApproveEntry({ id: me, roles: ["editor"] }, entry)).toBe(false);
    }
  });
});

describe("describeRoles", () => {
  it("lists roles in a fixed order", () => {
    expect(describeRoles(["reviewer", "admin"])).toBe("Admin, Reviewer");
    expect(describeRoles([])).toBe("No role yet");
  });
});

describe("safeAdminPath", () => {
  it.each([
    ["/admin", "/admin"],
    ["/admin/money", "/admin/money"],
    ["/admin?denied=money", "/admin?denied=money"],
    ["/", "/admin"],
    ["/administrator", "/admin"],
    ["https://evil.example/admin", "/admin"],
    ["//evil.example/admin", "/admin"],
    ["/admin\\..\\x", "/admin"],
    [undefined, "/admin"],
  ])("%s -> %s", (input, expected) => {
    expect(safeAdminPath(input)).toBe(expected);
  });
});

describe("form parsing", () => {
  it("normalises email addresses", () => {
    expect(normaliseEmail("  Name@Example.COM ")).toBe("name@example.com");
    expect(normaliseEmail("not an email")).toBeNull();
  });

  it("accepts 6-digit codes with spaces", () => {
    expect(parseTotpCode("123 456")).toBe("123456");
    expect(parseTotpCode("12345")).toBeNull();
    expect(parseTotpCode("abcdef")).toBeNull();
  });

  it("checks passwords", () => {
    expect(passwordProblem("short", "short")).toMatch(/at least 12/);
    expect(passwordProblem("a long enough one", "a different one!")).toMatch(/match/);
    expect(passwordProblem("a long enough one", "a long enough one")).toBeNull();
  });

  it("parses the invite form and ignores unknown roles", () => {
    const form = new FormData();
    form.set("email", "Treasurer@Example.com");
    form.set("displayName", "  Sample   Treasurer ");
    form.append("roles", "reviewer");
    form.append("roles", "treasurer");
    form.append("roles", "superuser");
    expect(parseInviteForm(form)).toEqual({
      ok: true,
      value: {
        email: "treasurer@example.com",
        displayName: "Sample Treasurer",
        roles: ["treasurer", "reviewer"],
      },
    });
  });

  it("reports every problem with the invite form at once", () => {
    const result = parseInviteForm(new FormData());
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(Object.keys(result.errors).sort()).toEqual(["displayName", "email", "roles"]);
  });
});

describe("canPublishReport", () => {
  it("lets the money keepers publish, and a board member only the Fund's", () => {
    expect(canPublishReport(["treasurer"], "campaign")).toBe(true);
    expect(canPublishReport(["admin"], "fund")).toBe(true);
    expect(canPublishReport(["board_member"], "fund")).toBe(true);
    expect(canPublishReport(["board_member"], "campaign-and-gifts")).toBe(false);
    expect(canPublishReport(["reviewer"], "campaign")).toBe(false);
    expect(canPublishReport(["editor"], "campaign")).toBe(false);
  });
});

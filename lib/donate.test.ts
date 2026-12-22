import { describe, expect, it } from "vitest";
import {
  bucketFor,
  donateHref,
  parseDonateChoice,
  parseGiftAmount,
  transferReference,
  type GivingProject,
} from "./donate";

const court: GivingProject = { slug: "bioche-court", name: "SAMPLE court", status: "in_progress" };
const long: GivingProject = {
  slug: "electricity-for-syndicate-farms",
  name: "SAMPLE power",
  status: "seeking_funds",
};

describe("parseDonateChoice", () => {
  it("defaults to the campaign", () => {
    expect(parseDonateChoice(undefined, [court])).toEqual({ kind: "campaign" });
    expect(parseDonateChoice("campaign", [court])).toEqual({ kind: "campaign" });
  });

  it("picks a project that is open for gifts, and ignores any other slug", () => {
    expect(parseDonateChoice("bioche-court", [court])).toEqual({ kind: "project", project: court });
    expect(parseDonateChoice(["bioche-court", "x"], [court])).toEqual({
      kind: "project",
      project: court,
    });
    expect(parseDonateChoice("not-open", [court])).toEqual({ kind: "campaign" });
  });
});

describe("references and accounts", () => {
  it("writes a short, readable transfer reference", () => {
    expect(transferReference({ kind: "campaign" })).toBe("CAMPAIGN");
    expect(transferReference({ kind: "project", project: court })).toBe("PROJECT BIOCHE");
    const ref = transferReference({ kind: "project", project: long });
    // One word too long for the space is cut, not dropped.
    expect(ref).toBe("PROJECT ELECTRICIT");
    expect(ref.length).toBeLessThanOrEqual(18);
  });

  it("keeps project gifts in the restricted books", () => {
    expect(bucketFor({ kind: "campaign" })).toBe("campaign");
    expect(bucketFor({ kind: "project", project: court })).toBe("restricted");
  });

  it("links to a project's own Donate view", () => {
    expect(donateHref("campaign")).toBe("/donate");
    expect(donateHref("bioche-court")).toBe("/donate?for=bioche-court");
  });
});

describe("parseGiftAmount", () => {
  it("reads EC$ amounts as cents", () => {
    expect(parseGiftAmount("50")).toBe(5000);
    expect(parseGiftAmount("50.5")).toBe(5050);
    expect(parseGiftAmount("1,250.00")).toBe(125000);
    expect(parseGiftAmount("EC$ 20")).toBe(2000);
  });

  it("refuses anything that isn't a plain amount", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1,25", "5e3", undefined]) {
      expect(parseGiftAmount(bad)).toBeNull();
    }
  });
});

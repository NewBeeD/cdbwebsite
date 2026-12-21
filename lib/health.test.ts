import { describe, expect, it } from "vitest";
import { healthPayload } from "./health";

describe("healthPayload", () => {
  it("reports ok with an ISO timestamp", () => {
    const payload = healthPayload(new Date("2026-12-21T12:00:00Z"), {});
    expect(payload).toEqual({ status: "ok", time: "2026-12-21T12:00:00.000Z", commit: null });
  });

  it("includes the short Render commit when present", () => {
    const payload = healthPayload(new Date(), { RENDER_GIT_COMMIT: "abcdef1234567890" });
    expect(payload.commit).toBe("abcdef1");
  });
});

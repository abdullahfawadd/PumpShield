import { describe, expect, it } from "vitest";
import { reportDay, reportTime } from "../src/lib/report-time";

describe("station document times", () => {
  it("filters using the same PKT date as the displayed record, including New Year", () => {
    expect(reportDay("2026-12-31T18:59:59Z")).toBe("2026-12-31");
    expect(reportDay("2026-12-31T19:00:00Z")).toBe("2027-01-01");
    expect(reportTime("2026-12-31T19:00:00Z")).toContain("2027");
  });
  it("does not silently substitute generation time for a missing source date", () => {
    for (const value of [undefined, null, "", "invalid"]) {
      expect(reportTime(value)).toBe("Unavailable");
      expect(reportDay(value)).toBe("");
    }
  });
});

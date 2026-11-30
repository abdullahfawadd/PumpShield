import { describe, expect, it } from "vitest";
import {
  compactRupees,
  stationTimeInput,
  stationTimeInstant,
  time,
} from "../src/lib/utils";

describe("station wall time", () => {
  it("uses PKT and preserves the instant across a date boundary", () => {
    const value = stationTimeInput("2026-11-20T21:40:00.000Z");
    expect(value).toBe("2026-11-21T02:40");
    expect(stationTimeInstant(value)).toBe("2026-11-20T21:40:00.000Z");
  });

  it("rejects an invalid date and an empty input", () => {
    expect(() => stationTimeInstant("2026-02-30T12:15")).toThrow("PKT");
    expect(() => stationTimeInstant("")).toThrow("PKT");
  });

  it("shows PKT in 12-hour format", () => {
    expect(time(Date.parse("2026-11-20T20:36:00Z")).toLowerCase()).toBe(
      "1:36 am",
    );
  });

  it("uses crores and lakhs with rupee labels", () => {
    expect(compactRupees(21_614_500)).toBe("Rs 2.16 crore");
    expect(compactRupees(480_000)).toBe("Rs 4.8 lakh");
    expect(compactRupees(42)).toBe("Rs 42");
  });
});

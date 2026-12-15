import { describe, it, expect } from "vitest";
import { stockLevel } from "../src/lib/stock-level";
describe("recorded volume gauge", () => {
  it("retains zero and fractional litres", () => {
    expect(stockLevel(0, 100)?.free).toBe(100);
    expect(stockLevel(31.25, 50)).toEqual({
      percent: 62.5,
      free: 18.75,
      fraction: 0.625,
      excess: 0,
    });
  });
  it("limits only the diagram and reports the excess", () => {
    expect(stockLevel(125, 100)).toEqual({
      percent: 125,
      free: 0,
      fraction: 1,
      excess: 25,
    });
  });
  it.each([
    [NaN, 100],
    [-1, 100],
    [50, 0],
    [40, Infinity],
  ])("rejects unusable readings %s / %s", (stock, cap) =>
    expect(stockLevel(stock, cap)).toBeNull(),
  );
});

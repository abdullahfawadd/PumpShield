import { describe, expect, it } from "vitest";
import {
  OGRA_DEFAULT_MARGINS,
  projectFuelPrice,
} from "../src/lib/ogra-projection";

const base = {
  fob: 148.987,
  freight: 10,
  exchange: 100,
  ifem: 1.38,
  pdl: 70,
  ...OGRA_DEFAULT_MARGINS,
  currentPrice: 200,
  litres: 5000,
};

describe("OGRA price scenario", () => {
  it("calculates the landed and retail price and applies the gain cutoff", () => {
    const result = projectFuelPrice({ ...base, currentPrice: 198.5 });
    expect(result?.landed).toBeCloseTo(100);
    expect(result?.retail).toBeCloseTo(200);
    expect(result?.impact).toBeCloseTo(7500);
    expect(result?.decision).toBe("maximize");
  });

  it("applies the loss cutoff and keeps small changes neutral", () => {
    expect(projectFuelPrice({ ...base, currentPrice: 201.5 })?.decision).toBe(
      "hold",
    );
    expect(projectFuelPrice(base)?.decision).toBe("neutral");
  });

  it("refuses to forecast without a valid rate or current price", () => {
    expect(projectFuelPrice({ ...base, exchange: NaN })).toBeNull();
    expect(projectFuelPrice({ ...base, currentPrice: 0 })).toBeNull();
  });
});

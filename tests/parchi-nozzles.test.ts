import { expect, it } from "vitest";
import { parchiNozzles } from "../src/components/parchi-nozzles";

const tanks = [
  { station_id: "local", id: "a", grade: "MS" },
  { station_id: "local", id: "b", grade: "HOBC" },
  { station_id: "other", id: "c", grade: "MS" },
] as const;
const nozzles = [
  { station_id: "local", tank_id: "a", id: "1", name: "A" },
  { station_id: "local", tank_id: "b", id: "2", name: "B" },
  { station_id: "other", tank_id: "a", id: "3", name: "Stale" },
  { station_id: "local", tank_id: "c", id: "4", name: "Wrong tank" },
];

it("offers mapped station nozzles for an offline draft only until a pass is checked", () => {
  expect(parchiNozzles(nozzles, tanks, "local", null, false)).toEqual([]);
  expect(parchiNozzles(nozzles, tanks, "local", null, true)).toEqual([
    { value: "1", label: "A · Petrol (MS)" },
    { value: "2", label: "B · High Octane (HOBC)" },
  ]);
});

it.each([true, false])(
  "respects a checked grade even when disconnected=%s",
  (offline) => {
    const choices = (grade: string) =>
      parchiNozzles(nozzles, tanks, "local", { grade }, offline);
    expect(choices("HOBC")).toEqual([
      { value: "2", label: "B · High Octane (HOBC)" },
    ]);
    expect(choices("HSD")).toEqual([]);
    expect(choices("unknown")).toEqual([]);
  },
);

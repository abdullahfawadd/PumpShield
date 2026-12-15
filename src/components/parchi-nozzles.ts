import { fuelGradeLabel, nozzlesForFuelGrade } from "../lib/fuel-grades";
import type { Nozzle, Tank } from "../lib/types";

/** Options for capture only. An offline draft still needs server verification. */
export function parchiNozzles(
  nozzles: readonly Pick<Nozzle, "station_id" | "tank_id" | "id" | "name">[],
  tanks: readonly Pick<Tank, "station_id" | "id" | "grade">[],
  stationId: string,
  match: { grade: string } | null,
  disconnected: boolean,
) {
  const localTanks = tanks.filter((t) => t.station_id === stationId);
  const grades = new Map(localTanks.map((t) => [t.id, t.grade]));
  const local = nozzles.filter(
    (n) => n.station_id === stationId && grades.has(n.tank_id),
  );
  const choices = match
    ? nozzlesForFuelGrade(local, localTanks, match.grade)
    : disconnected
      ? local
      : [];
  return choices.map((n) => ({
    value: n.id,
    label: `${n.name} · ${fuelGradeLabel(grades.get(n.tank_id))}`,
  }));
}

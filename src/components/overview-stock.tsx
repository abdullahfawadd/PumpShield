"use client";

import { useId, useState } from "react";
import { TankSection } from "./tank-section";
import { stockLevel } from "@/lib/stock-level";
import { fuelGradeName } from "@/lib/fuel-grades";
import { getLatestTankReconciliation } from "@/lib/overview-model";
import type { Nozzle, Shift, Tank } from "@/lib/types";
import { date, number } from "@/lib/utils";
import { ArrowRight, Check, Clock3 } from "./icons";

const litres = (value: number) =>
  Number.isFinite(value) ? `${number(value, 1)} L` : "—";
const runwayLabel = (days: number) =>
  days === 0
    ? "0 days"
    : days < 1
      ? "Under a day"
      : `About ${number(days, 1)} ${days === 1 ? "day" : "days"}`;

export function OverviewStock({
  tanks,
  shifts,
  nozzles,
  runway,
  onOpenShift,
  onStock,
}: {
  tanks: Tank[];
  shifts: Shift[];
  nozzles: Nozzle[];
  runway: ReadonlyMap<string, number>;
  onOpenShift: (id: string) => void;
  onStock: (tankId?: string) => void;
}) {
  const [selected, setSelected] = useState<string>();
  const detailId = useId();
  const tank = tanks.find((item) => item.id === selected) ?? tanks[0];
  const latest = tank && getLatestTankReconciliation(shifts, tank.id);
  const reading = latest?.reading;
  const variance =
    reading && Number.isFinite(reading.variance) ? reading.variance : null;
  const attachedNozzles = nozzles.filter((item) => item.tank_id === tank?.id);
  const tankRunway = tank && runway.get(tank.id);
  const capacity = tanks.reduce((sum, item) => sum + item.capacity, 0);
  const stock = tanks.reduce((sum, item) => sum + item.stock, 0);
  const free = tanks.reduce(
    (sum, item) => sum + Math.max(0, item.capacity - item.stock),
    0,
  );
  const distinctName = (item: Tank) => {
    const grade = fuelGradeName(item.grade);
    const label = item.name.trim();
    const soleGrade =
      tanks.filter((candidate) => candidate.grade === item.grade).length === 1;
    return soleGrade &&
      label.replace(/^sample\s*·\s*/i, "").toLowerCase() === grade.toLowerCase()
      ? grade
      : label;
  };

  return (
    <section
      className="station-panel station-inventory"
      aria-labelledby="overview-stock-title"
    >
      <div className="station-panel-heading">
        <h2 id="overview-stock-title">Recorded stock</h2>
        <button className="station-text-action" onClick={() => onStock()}>
          View stock <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      {tank ? (
        <>
          <div className="station-inventory-total">
            <div>
              <strong>{litres(stock)}</strong>
              <span>Of {litres(capacity)} capacity</span>
            </div>
            <div>
              <strong>{litres(free)}</strong>
              <span>Free capacity</span>
            </div>
          </div>

          <div
            className="overview-stock station-tank-list"
            role="group"
            aria-label="Inspect a tank"
          >
            <div
              className="tank-vessel-picker"
              data-count={Math.min(3, tanks.length)}
            >
              {tanks.map((item) => {
                const full = stockLevel(item.stock, item.capacity)?.percent;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`tank-vessel-option grade-${String(item.grade).toLowerCase()}`}
                    data-grade={item.grade}
                    aria-pressed={item.id === tank.id}
                    aria-controls={detailId}
                    onClick={() => setSelected(item.id)}
                  >
                    <span className="overview-tank-identity">
                      <strong>{fuelGradeName(item.grade)}</strong>
                      {tanks.some(
                        (candidate) =>
                          candidate.id !== item.id &&
                          candidate.grade === item.grade,
                      ) && <small>{distinctName(item)}</small>}
                    </span>
                    <TankSection tank={item} />
                    <span className="overview-tank-reading">
                      <strong>{litres(item.stock)}</strong>
                      <small>of {litres(item.capacity)}</small>
                      <small>
                        {full == null
                          ? "Level unavailable"
                          : `${number(full, 1)}% full`}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <section
            className="station-reconciliation"
            id={detailId}
            aria-label="Latest tank reconciliation"
          >
            <div className="station-reconciliation-heading">
              <div>
                <h3>Latest reconciliation</h3>
                <span>{distinctName(tank)}</span>
              </div>
              {latest && (
                <span
                  className="station-reconciliation-status"
                  data-verified={latest.shift.status === "verified"}
                >
                  {latest.shift.status === "verified" ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Clock3 size={15} aria-hidden="true" />
                  )}
                  {latest.shift.status === "verified"
                    ? "Verified"
                    : "Awaiting review"}
                </span>
              )}
            </div>
            {latest && reading ? (
              <>
                {Number.isFinite(reading.expected) &&
                  Number.isFinite(reading.actual) &&
                  reading.expected >= 0 &&
                  reading.actual >= 0 &&
                  Math.max(reading.actual, reading.expected) > 0 && (
                    <div className="reading-comparison" aria-hidden="true">
                      {[reading.expected, reading.actual].map((amount, i) => (
                        <div key={i}>
                          <span>{i === 0 ? "Expected" : "Measured"}</span>
                          <span>
                            <i
                              style={{
                                width:
                                  (100 * amount) /
                                    Math.max(reading.expected, reading.actual) +
                                  "%",
                              }}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                <div
                  className="station-variance"
                  data-difference={variance != null && variance !== 0}
                >
                  <strong>
                    {variance == null
                      ? "—"
                      : `${variance > 0 ? "+" : ""}${litres(variance)}`}
                  </strong>
                  <span>Stock variance</span>
                </div>
                <dl className="station-reconciliation-values">
                  <div>
                    <dt>Expected</dt>
                    <dd>{litres(reading.expected)}</dd>
                  </div>
                  <div>
                    <dt>Closing dip</dt>
                    <dd>{litres(reading.actual)}</dd>
                  </div>
                  <div>
                    <dt>Dispensed</dt>
                    <dd>{litres(reading.sold)}</dd>
                  </div>
                </dl>
                <div className="station-reconciliation-footer">
                  <span>Closed {date(latest.shift.closed_at)}</span>
                  <button
                    className="station-text-action"
                    onClick={() => onOpenShift(latest.shift.id)}
                  >
                    View shift <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : (
              <p>No closing dip recorded for this tank.</p>
            )}
          </section>

          <div className="station-inventory-context">
            <span>
              {tankRunway == null
                ? "Runway needs seven complete days of verified sales."
                : `${runwayLabel(tankRunway)} of stock at the last seven days’ sales pace.`}
            </span>
            <button
              className="station-text-action"
              onClick={() => onStock(tank.id)}
            >
              Tank record <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          {attachedNozzles.length > 0 && (
            <details className="station-disclosure">
              <summary>
                {attachedNozzles.length} nozzle{" "}
                {attachedNozzles.length === 1 ? "counter" : "counters"}
              </summary>
              <dl className="station-nozzles">
                {attachedNozzles.map((nozzle) => (
                  <div key={nozzle.id}>
                    <dt>{nozzle.name}</dt>
                    <dd>{litres(nozzle.totalizer)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </>
      ) : (
        <p>No tanks configured for this station.</p>
      )}
    </section>
  );
}

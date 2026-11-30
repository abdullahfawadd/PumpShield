"use client";

import { useId, useState, type CSSProperties } from "react";
import { fuelGradeName } from "@/lib/fuel-grades";
import { getLatestTankReconciliation } from "@/lib/overview-model";
import type { Nozzle, Shift, Tank } from "@/lib/types";
import { date, number } from "@/lib/utils";
import { ArrowUpRight } from "./icons";
import { Button } from "./ui/button";

const litres = (value: number) =>
  Number.isFinite(value) ? `${number(value, 1)} L` : "—";
const fillPercentage = (stock: number, capacity: number) =>
  Number.isFinite(stock) &&
  stock >= 0 &&
  Number.isFinite(capacity) &&
  capacity > 0
    ? (stock / capacity) * 100
    : null;

export function OverviewStock({
  tanks,
  shifts,
  nozzles,
  onOpenShift,
  onStock,
}: {
  tanks: Tank[];
  shifts: Shift[];
  nozzles: Nozzle[];
  onOpenShift: (id: string) => void;
  onStock: (tankId?: string) => void;
}) {
  const [selected, setSelected] = useState<string>();
  const [showFree, setShowFree] = useState(false);
  const detailId = useId();
  const tank = tanks.find((item) => item.id === selected) ?? tanks[0];
  const gradeCounts = new Map<Tank["grade"], number>();
  for (const item of tanks) {
    gradeCounts.set(item.grade, (gradeCounts.get(item.grade) ?? 0) + 1);
  }
  const distinctName = (item: Tank) => {
    const grade = fuelGradeName(item.grade);
    if (item.name.trim().toLowerCase() === grade.toLowerCase()) return null;
    const nameWithoutSample = item.name.replace(/^sample\s*·\s*/i, "").trim();
    if (
      gradeCounts.get(item.grade) === 1 &&
      nameWithoutSample.toLowerCase() === grade.toLowerCase()
    )
      return null;
    return item.name;
  };
  const latest = tank && getLatestTankReconciliation(shifts, tank.id);
  const attachedNozzles = tank
    ? nozzles.filter((item) => item.tank_id === tank.id)
    : [];
  const reading = latest?.reading;
  const variance = reading?.variance;
  const availableSpace =
    tank && fillPercentage(tank.stock, tank.capacity) != null
      ? Math.max(0, tank.capacity - tank.stock)
      : null;
  const capacity = tanks.reduce((sum, item) => sum + item.capacity, 0);
  const stock = tanks.reduce((sum, item) => sum + item.stock, 0);
  const occupied = fillPercentage(stock, capacity);
  const free = tanks.reduce(
    (sum, item) => sum + Math.max(0, item.capacity - item.stock),
    0,
  );

  return (
    <section
      className="overview-card overview-stock"
      aria-labelledby="overview-stock-title"
    >
      <div className="overview-section-title">
        <h2 id="overview-stock-title">Tank stock</h2>
        <Button variant="ghost" size="sm" onClick={() => onStock()}>
          View stock <ArrowUpRight size={15} />
        </Button>
      </div>
      {tank ? (
        <>
          <div className="overview-stock-total">
            <div>
              <strong>
                {Number.isFinite(stock) ? number(stock, 1) : "—"}{" "}
                <small>L</small>
              </strong>
              <span>of {litres(capacity)} capacity</span>
            </div>
            {occupied != null && (
              <div className="overview-stock-headroom">
                <span>Free capacity</span>
                <strong>{litres(free)}</strong>
              </div>
            )}
          </div>
          <div className="overview-tank-toolbar">
            <div
              className="overview-segments"
              role="group"
              aria-label="Tank measurement"
            >
              <button
                aria-pressed={!showFree}
                onClick={() => setShowFree(false)}
              >
                In stock
              </button>
              <button aria-pressed={showFree} onClick={() => setShowFree(true)}>
                Free capacity
              </button>
            </div>
            {occupied != null && (
              <span>{number(occupied, 1)}% full overall</span>
            )}
          </div>
          <div
            className="overview-tank-picker tank-vessel-picker"
            data-count={Math.min(3, tanks.length)}
            data-free={showFree}
            role="group"
            aria-label="Inspect a tank"
          >
            {tanks.map((item) => {
              const grade = fuelGradeName(item.grade);
              const name = distinctName(item);
              const fill = fillPercentage(item.stock, item.capacity);
              const room =
                fill == null ? null : Math.max(0, item.capacity - item.stock);
              const amount = showFree ? room : item.stock;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={tank.id === item.id}
                  aria-controls={detailId}
                  className={`overview-tank-card tank-vessel-option grade-${String(item.grade).toLowerCase()}`}
                  onClick={() => setSelected(item.id)}
                >
                  <span className="overview-tank-identity">
                    <strong>{grade}</strong>
                    {name && <small>{name}</small>}
                  </span>
                  <span className="tank-vessel-graphic" aria-hidden="true">
                    <span className="tank-vessel-cap" />
                    <span className="tank-vessel-shell">
                      {fill != null && (
                        <span
                          className="tank-vessel-liquid"
                          style={
                            {
                              "--tank-fill": `${showFree ? Math.max(0, 100 - fill) : Math.min(100, fill)}%`,
                            } as CSSProperties
                          }
                        />
                      )}
                    </span>
                    <span className="tank-vessel-scale" />
                  </span>
                  <span className="overview-tank-reading">
                    <strong>{amount == null ? "—" : litres(amount)}</strong>
                    <small>of {litres(item.capacity)}</small>
                    <span className="tank-vessel-percentage">
                      {fill == null
                        ? "Level unavailable"
                        : showFree
                          ? `${number(Math.max(0, 100 - fill), 1)}% free`
                          : `${number(fill, 1)}% full`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="overview-tank-source" id={detailId}>
            <div className="overview-tank-source-header">
              <div>
                <h3>{distinctName(tank) ?? fuelGradeName(tank.grade)}</h3>
                {Number.isFinite(Date.parse(tank.updated_at)) && (
                  <span>Stock updated {date(tank.updated_at)}</span>
                )}
                {availableSpace != null && (
                  <span>{litres(availableSpace)} available capacity</span>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onStock(tank.id)}
              >
                Tank record <ArrowUpRight size={14} />
              </Button>
            </div>
            {latest && reading ? (
              <>
                <button
                  type="button"
                  className="overview-shift-source-link"
                  onClick={() => onOpenShift(latest.shift.id)}
                >
                  <span>
                    <small>Last shift close</small>
                    <strong>{latest.shift.name}</strong>
                  </span>
                  <span className="overview-shift-source-meta">
                    <small>{date(latest.shift.closed_at)}</small>
                    <small>
                      {latest.shift.status === "review"
                        ? "Awaiting review"
                        : "Verified"}
                    </small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
                <dl
                  className="overview-stock-reconciliation"
                  aria-label="Latest shift reconciliation"
                >
                  <div>
                    <dt>Dispensed</dt>
                    <dd>{litres(reading.sold)}</dd>
                  </div>
                  <div>
                    <dt>Expected</dt>
                    <dd>{litres(reading.expected)}</dd>
                  </div>
                  <div>
                    <dt>Closing dip</dt>
                    <dd>{litres(reading.actual)}</dd>
                  </div>
                  <div
                    className="overview-stock-variance"
                    data-difference={
                      variance != null &&
                      Number.isFinite(variance) &&
                      variance !== 0
                    }
                  >
                    <dt>Variance</dt>
                    <dd>
                      {variance == null
                        ? "—"
                        : `${variance > 0 ? "+" : ""}${litres(variance)}`}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="overview-footnote">
                No closing dip recorded for this tank.
              </p>
            )}
            {attachedNozzles.length > 0 && (
              <details className="overview-data overview-stock-nozzles">
                <summary>
                  {attachedNozzles.length} nozzle{" "}
                  {attachedNozzles.length === 1 ? "counter" : "counters"}
                </summary>
                <dl>
                  {attachedNozzles.map((nozzle) => (
                    <div key={nozzle.id}>
                      <dt>{nozzle.name}</dt>
                      <dd>{litres(nozzle.totalizer)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </div>
        </>
      ) : (
        <p className="overview-empty">No tanks configured for this station.</p>
      )}
    </section>
  );
}

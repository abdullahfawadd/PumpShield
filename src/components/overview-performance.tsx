"use client";
import { useState } from "react";
import { number } from "@/lib/utils";
import {
  FUEL_GRADES,
  fuelGradeName,
  isFuelGrade,
  type FuelGrade,
} from "@/lib/fuel-grades";
import {
  groupOverviewDays,
  splitRecordedLitres,
  type buildOverviewModel,
  type OverviewPeriod,
} from "@/lib/overview-model";
import { ArrowUpRight } from "./icons";
import { OverviewPaymentMix } from "./overview-payment-mix";

type Model = ReturnType<typeof buildOverviewModel>;
const dateFormat = new Intl.DateTimeFormat("en-PK", {
  timeZone: "Asia/Karachi",
  day: "numeric",
  month: "short",
});
const axisFormat = new Intl.NumberFormat("en-PK", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const dayLabel = (value: string) =>
  dateFormat.format(new Date(`${value}T12:00:00+05:00`));
export function ShiftPerformance({
  model,
  days,
  onDaysChange,
  privateMode,
  onOpen,
}: {
  model: Model;
  days: OverviewPeriod;
  onDaysChange: (period: OverviewPeriod) => void;
  privateMode: boolean;
  onOpen: (type: string, id?: string) => void;
}) {
  const [metric, setMetric] = useState<"liters" | "revenue">("liters");
  const [grade, setGrade] = useState<FuelGrade | "all">("all");
  const [breakdown, setBreakdown] = useState(true);
  const [grouping, setGrouping] = useState<"daily" | "weekly">("weekly");
  const [selected, setSelected] = useState("");
  const series = grade === "all" ? model.days : model.gradeDays[grade];
  const selectedDay = series.find((d) => d.date === selected) || series.at(-1);
  const weekly = days === 30 && grouping === "weekly";
  const buckets = groupOverviewDays(model.startDate, days, series, weekly).map(
    (bucket) => ({
      ...bucket,
      amount: bucket.records.reduce((sum, day) => sum + day[metric], 0),
      shifts: bucket.records.reduce((sum, day) => sum + day.shiftIds.length, 0),
      label:
        bucket.start === bucket.end
          ? dayLabel(bucket.start)
          : `${dayLabel(bucket.start)} – ${dayLabel(bucket.end)}`,
    }),
  );
  const max = Math.max(1, ...buckets.map((bucket) => bucket.amount));
  const totals = series.reduce(
    (sum, day) => ({
      liters: sum.liters + day.liters,
      revenue: sum.revenue + day.revenue,
    }),
    { liters: 0, revenue: 0 },
  );
  const fuelMix = FUEL_GRADES.map((value) => ({
    grade: value,
    observed: model.gradeDays[value].length > 0,
    liters: model.gradeDays[value].reduce((sum, day) => sum + day.liters, 0),
  }));
  const mixTotal = fuelMix.reduce((sum, item) => sum + item.liters, 0);
  const observedShifts = series.reduce((sum, d) => sum + d.shiftIds.length, 0);
  const hidden = privateMode && metric === "revenue";
  const showBreakdown = breakdown && grade === "all" && metric === "liters";
  const breakdownByDate = new Map<
    string,
    { grade: FuelGrade; liters: number }[]
  >();
  if (showBreakdown) {
    for (const grade of FUEL_GRADES) {
      for (const day of model.gradeDays[grade]) {
        const values = breakdownByDate.get(day.date) ?? [];
        values.push({ grade, liters: day.liters });
        breakdownByDate.set(day.date, values);
      }
    }
  }
  const splits = new Map(
    series.map((day) => [
      day.date,
      splitRecordedLitres(day.liters, breakdownByDate.get(day.date) ?? []),
    ]),
  );
  const selectedBreakdown =
    showBreakdown && selectedDay ? splits.get(selectedDay.date) : null;
  const plotted = buckets.map((bucket) => {
    const split = { grades: new Map<FuelGrade, number>(), unclassified: 0 };
    if (showBreakdown) {
      for (const day of bucket.records) {
        const daySplit = splits.get(day.date);
        if (!daySplit) continue;
        split.unclassified += daySplit.unclassified;
        for (const item of daySplit.grades) {
          split.grades.set(
            item.grade,
            (split.grades.get(item.grade) ?? 0) + item.liters,
          );
        }
      }
    }
    return { ...bucket, split };
  });
  const hasUnclassified = plotted.some(
    (bucket) => bucket.split.unclassified > 0,
  );
  const selectedWeek =
    weekly &&
    plotted.find((bucket) =>
      bucket.records.some((day) => day.date === selectedDay?.date),
    );
  return (
    <section
      className="overview-card overview-performance"
      aria-labelledby="performance-title"
    >
      <div className="overview-sales-hero">
        <div className="overview-section-title">
          <h2 id="performance-title">Shift sales</h2>
          <div
            className="overview-segments"
            role="group"
            aria-label="Reporting period"
          >
            {([7, 30] as const).map((period) => (
              <button
                key={period}
                aria-pressed={days === period}
                onClick={() => onDaysChange(period)}
              >
                {period} days
              </button>
            ))}
          </div>
        </div>
        <div className="overview-sales-controls">
          <div className="overview-sales-filters">
            <div
              className="overview-segments"
              role="group"
              aria-label="Chart measure"
            >
              <button
                aria-pressed={metric === "liters"}
                onClick={() => setMetric("liters")}
              >
                Litres
              </button>
              <button
                aria-pressed={metric === "revenue"}
                onClick={() => setMetric("revenue")}
              >
                Revenue
              </button>
            </div>
            <div className="overview-chart-filter">
              <label htmlFor="overview-fuel-filter" className="sr-only">
                Fuel grade
              </label>
              <select
                id="overview-fuel-filter"
                value={grade}
                onChange={(event) =>
                  setGrade(
                    isFuelGrade(event.target.value)
                      ? event.target.value
                      : "all",
                  )
                }
              >
                <option value="all">All fuels</option>
                {FUEL_GRADES.map((value) => (
                  <option key={value} value={value}>
                    {fuelGradeName(value)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {days === 30 && (
            <div
              className="overview-segments"
              role="group"
              aria-label="Group sales by"
            >
              <button
                aria-pressed={weekly}
                onClick={() => setGrouping("weekly")}
              >
                Weekly
              </button>
              <button
                aria-pressed={!weekly}
                onClick={() => setGrouping("daily")}
              >
                Daily
              </button>
            </div>
          )}
        </div>
        <dl className="overview-sales-summary">
          <div data-current={metric === "liters"}>
            <dt>Fuel dispensed</dt>
            <dd>
              {series.length ? number(totals.liters, 1) : "—"} <small>L</small>
            </dd>
          </div>
          <div data-current={metric === "revenue"}>
            <dt>Recorded revenue{!privateMode && <small> · PKR</small>}</dt>
            <dd>
              {privateMode
                ? "Hidden"
                : series.length
                  ? number(totals.revenue)
                  : "—"}
            </dd>
          </div>
          <div>
            <dt>Closed shifts</dt>
            <dd>{observedShifts}</dd>
          </div>
        </dl>
        {series.length > 0 && !hidden ? (
          <div
            className="overview-plot"
            data-weekly={weekly}
            data-overview-period={days}
          >
            <div className="overview-chart-frame">
              <div className="overview-chart-axis" aria-hidden="true">
                <span>{axisFormat.format(max)}</span>
                <span>{axisFormat.format(max / 2)}</span>
                <span>0</span>
              </div>
              <div
                key={`${days}:${grade}`}
                className="overview-chart-scroll"
                role="region"
                aria-label={`${metric === "liters" ? "Litres" : "Revenue"} by ${weekly ? "week" : "day"}`}
                tabIndex={0}
              >
                <div className="overview-bars">
                  <div className="overview-grid-lines" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  {plotted.map((bucket) => {
                    const latest = bucket.records.at(-1);
                    if (!latest)
                      return (
                        <span
                          className="overview-unrecorded-day"
                          key={bucket.start}
                          aria-hidden="true"
                        />
                      );
                    const split =
                      showBreakdown && bucket.amount > 0 ? bucket.split : null;
                    const description = `${bucket.label}, ${number(bucket.amount, 1)} ${metric === "liters" ? "litres" : "PKR"}, ${bucket.shifts} ${bucket.shifts === 1 ? "shift" : "shifts"}`;
                    return (
                      <button
                        key={bucket.start}
                        className="overview-chart-day"
                        aria-pressed={bucket.records.some(
                          (day) => day.date === selectedDay?.date,
                        )}
                        aria-label={`${description}. ${weekly ? `Show ${dayLabel(latest.date)} records.` : "Show records."}`}
                        title={description}
                        onClick={() => setSelected(latest.date)}
                      >
                        <span className="overview-bar-track">
                          <span
                            data-split={Boolean(split)}
                            style={{
                              height: `max(2px, ${(bucket.amount / max) * 100}%)`,
                            }}
                          >
                            {split &&
                              FUEL_GRADES.map((grade) => {
                                const liters = split.grades.get(grade);
                                return liters ? (
                                  <span
                                    key={grade}
                                    data-grade={grade}
                                    style={{ flexGrow: liters }}
                                  />
                                ) : null;
                              })}
                            {split && split.unclassified > 0 && (
                              <span
                                data-grade="unclassified"
                                style={{ flexGrow: split.unclassified }}
                              />
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="overview-chart-dates" aria-hidden="true">
                  {weekly ? (
                    buckets.map((bucket) => (
                      <span key={bucket.start}>{dayLabel(bucket.start)}</span>
                    ))
                  ) : (
                    <>
                      <span>{dayLabel(model.startDate)}</span>
                      <span>{dayLabel(model.endDate)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="overview-plot-legend">
              {showBreakdown ? (
                <button
                  className="overview-breakdown-toggle"
                  aria-pressed="true"
                  onClick={() => setBreakdown(false)}
                >
                  Stacked by fuel
                </button>
              ) : (
                <>
                  <span>Recorded sales</span>
                  {grade === "all" && metric === "liters" && (
                    <button
                      className="overview-breakdown-toggle"
                      aria-pressed="false"
                      onClick={() => setBreakdown(true)}
                    >
                      Stacked by fuel
                    </button>
                  )}
                </>
              )}
              {buckets.some((bucket) => !bucket.records.length) && (
                <span data-unrecorded>
                  {weekly ? "Unrecorded week" : "Unrecorded day"}
                </span>
              )}
              {showBreakdown && (
                <div className="overview-fuel-legend">
                  {fuelMix
                    .filter((item) =>
                      plotted.some((bucket) =>
                        bucket.split.grades.has(item.grade),
                      ),
                    )
                    .map((item) => (
                      <span key={item.grade} data-grade={item.grade}>
                        {fuelGradeName(item.grade)}
                      </span>
                    ))}
                  {hasUnclassified && (
                    <span data-grade="unclassified">No grade recorded</span>
                  )}
                </div>
              )}
              {weekly && series.length < days && (
                <small className="overview-chart-coverage">
                  Records on {series.length} of {days} days
                </small>
              )}
            </div>
          </div>
        ) : (
          <div className="overview-chart-empty">
            {hidden
              ? "Financial values are hidden in privacy mode."
              : grade === "all"
                ? `No closed shifts in the last ${days} days.`
                : "No sales recorded for this fuel grade in this period."}
          </div>
        )}
      </div>
      {selectedDay && !hidden && (
        <div className="overview-chart-selection" aria-live="polite">
          {selectedWeek && (
            <div className="overview-selected-week">
              <span>{selectedWeek.label}</span>
              <strong>
                {number(selectedWeek.amount, metric === "liters" ? 1 : 0)}{" "}
                {metric === "liters" ? "L" : "PKR"}
              </strong>
            </div>
          )}
          <div className="overview-recorded-day">
            <select
              aria-label="Recorded day"
              value={selectedDay.date}
              onChange={(event) => setSelected(event.target.value)}
            >
              {series.map((day) => (
                <option key={day.date} value={day.date}>
                  {dayLabel(day.date)}
                </option>
              ))}
            </select>
            <strong>
              {number(selectedDay[metric], metric === "liters" ? 1 : 0)}{" "}
              {metric === "liters" ? "L" : "PKR"}
            </strong>
          </div>
          <div>
            {selectedDay.shiftIds.map((id) => (
              <button key={id} onClick={() => onOpen("shift_detail", id)}>
                {model.periodShifts.find((s) => s.id === id)?.name ||
                  "View shift"}
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
          {selectedBreakdown && (
            <ul
              className="overview-day-mix"
              aria-label="Fuel breakdown for selected day"
            >
              {selectedBreakdown.grades.map((item) => (
                <li key={item.grade} data-grade={item.grade}>
                  {fuelGradeName(item.grade)}{" "}
                  <strong>{number(item.liters, 1)} L</strong>
                </li>
              ))}
              {selectedBreakdown.unclassified > 0 && (
                <li data-grade="unclassified">
                  No grade recorded{" "}
                  <strong>{number(selectedBreakdown.unclassified, 1)} L</strong>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
      {fuelMix.some((item) => item.observed) && (
        <section
          className="overview-fuel-mix"
          aria-labelledby="overview-fuel-mix-title"
        >
          <div className="overview-fuel-mix-heading">
            <h3 id="overview-fuel-mix-title">Fuel sales mix</h3>
            <span>Recorded litres</span>
          </div>
          {mixTotal > 0 && (
            <div className="overview-fuel-mix-bar" aria-hidden="true">
              {fuelMix
                .filter((item) => item.liters > 0)
                .map((item) => (
                  <span
                    key={item.grade}
                    data-grade={item.grade}
                    style={{ flexGrow: item.liters }}
                  />
                ))}
            </div>
          )}
          <div
            className="overview-fuel-mix-keys"
            role="group"
            aria-label="Choose a fuel for the sales chart"
          >
            {fuelMix.map((item) => (
              <button
                key={item.grade}
                type="button"
                data-grade={item.grade}
                aria-pressed={grade === item.grade}
                onClick={() =>
                  setGrade(grade === item.grade ? "all" : item.grade)
                }
              >
                <span className="overview-fuel-mix-name">
                  <i aria-hidden="true" />
                  {fuelGradeName(item.grade)}
                </span>
                <strong>
                  {item.observed ? `${number(item.liters, 1)} L` : "No records"}
                </strong>
              </button>
            ))}
          </div>
          {Math.abs(model.totals.liters - mixTotal) > 0.05 && (
            <p>Grade breakdown differs from total recorded litres.</p>
          )}
        </section>
      )}
      {grade === "all" && model.periodShifts.length > 0 && !privateMode && (
        <details className="overview-data">
          <summary>Payment mix</summary>
          <OverviewPaymentMix totals={model.totals} privateMode={privateMode} />
        </details>
      )}
      {series.length > 0 && (
        <details className="overview-data">
          <summary>View daily data</summary>
          <div
            className="table-scroll"
            role="region"
            aria-label="Daily shift totals"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Litres</th>
                  <th>Revenue PKR</th>
                  <th>Shifts</th>
                </tr>
              </thead>
              <tbody>
                {series.map((d) => (
                  <tr key={d.date}>
                    <td>{dayLabel(d.date)}</td>
                    <td>{number(d.liters, 1)}</td>
                    <td>{privateMode ? "••••" : number(d.revenue)}</td>
                    <td>{d.shiftIds.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

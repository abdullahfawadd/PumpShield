"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { compactRupees, money, number } from "@/lib/utils";
import { FUEL_GRADES, fuelGradeName, type FuelGrade } from "@/lib/fuel-grades";
import {
  groupOverviewDays,
  splitRecordedLitres,
  type buildOverviewModel,
  type OverviewPeriod,
} from "@/lib/overview-model";
import { ArrowRight, ChevronDown } from "./icons";
import { OverviewPaymentMix } from "./overview-payment-mix";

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
  model: ReturnType<typeof buildOverviewModel>;
  days: OverviewPeriod;
  onDaysChange: (period: OverviewPeriod) => void;
  privateMode: boolean;
  onOpen: (type: string, id?: string) => void;
}) {
  const [measure, setMeasure] = useState<"liters" | "revenue">("liters");
  const [grade, setGrade] = useState<FuelGrade | "all">("all");
  const [grouping, setGrouping] = useState<"daily" | "weekly">("daily");
  const [selected, setSelected] = useState("");
  const metric = privateMode ? "liters" : measure;
  const weekly = grouping === "weekly" && days === 30;
  const series = grade === "all" ? model.days : model.gradeDays[grade];
  const totals = series.reduce(
    (sum, day) => ({
      liters: sum.liters + day.liters,
      revenue: sum.revenue + day.revenue,
    }),
    { liters: 0, revenue: 0 },
  );
  const format = (value: number) =>
    metric === "liters" ? `${number(value, 1)} L` : money(value);
  const showBreakdown = metric === "liters" && grade === "all";
  const gradeByDay = new Map(
    FUEL_GRADES.map((fuel) => [
      fuel,
      new Map(model.gradeDays[fuel].map((day) => [day.date, day.liters])),
    ]),
  );
  const bars = groupOverviewDays(model.startDate, days, series, weekly)
    .filter((bucket) => bucket.records.length > 0)
    .map((bucket) => {
      const parts = new Map<FuelGrade | "unclassified", number>();
      if (showBreakdown) {
        for (const day of bucket.records) {
          const { grades, unclassified } = splitRecordedLitres(
            day.liters,
            FUEL_GRADES.map((fuel) => ({
              grade: fuel,
              liters: gradeByDay.get(fuel)?.get(day.date) ?? 0,
            })),
          );
          for (const { grade, liters } of grades)
            parts.set(grade, (parts.get(grade) ?? 0) + liters);
          if (unclassified > 0)
            parts.set(
              "unclassified",
              (parts.get("unclassified") ?? 0) + unclassified,
            );
        }
      }
      return {
        ...bucket,
        parts,
        value: bucket.records.reduce((sum, day) => sum + day[metric], 0),
        label:
          bucket.start === bucket.end
            ? dayLabel(bucket.start)
            : `${dayLabel(bucket.start)} – ${dayLabel(bucket.end)}`,
      };
    });
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const selectedBar =
    bars.find((bar) => bar.records.some((day) => day.date === selected)) ??
    bars.at(-1);
  const selectedDay =
    selectedBar?.records.find((day) => day.date === selected) ??
    selectedBar?.records.at(-1);
  const chartLabel = `${metric === "liters" ? "Litres dispensed" : "Revenue (Rs)"} by recorded ${weekly ? "week" : "day"}`;
  const names = [...FUEL_GRADES, "unclassified"] as const;
  const recordedShifts = series.reduce(
    (sum, day) => sum + day.shiftIds.length,
    0,
  );

  return (
    <section
      className="station-panel station-sales"
      aria-labelledby="performance-title"
    >
      <div className="station-panel-heading">
        <h2 id="performance-title">Shift sales</h2>
        <div
          className="station-segments"
          role="group"
          aria-label="Reporting period"
        >
          {([7, 30] as const).map((period) => (
            <button
              key={period}
              aria-pressed={days === period}
              onClick={() => {
                onDaysChange(period);
                setSelected("");
              }}
            >
              {period} days
            </button>
          ))}
        </div>
      </div>
      <div className="station-sales-summary">
        <strong>
          {privateMode || !series.length
            ? `${number(totals.liters, 1)} L`
            : compactRupees(totals.revenue)}
        </strong>
        <span>
          {!privateMode && series.length > 0 && (
            <>
              {compactRupees(totals.revenue) !== money(totals.revenue) && (
                <span>{money(totals.revenue)} recorded</span>
              )}
              <span>{number(totals.liters, 1)} L dispensed</span>
            </>
          )}
          <span>
            {recordedShifts} closed {recordedShifts === 1 ? "shift" : "shifts"}
          </span>
          {grade !== "all" && <span>{fuelGradeName(grade)}</span>}
        </span>
      </div>
      {bars.length > 0 ? (
        <>
          <div className="station-plot-heading">
            <strong>{chartLabel}</strong>
            <span>
              {series.length} of {days} days recorded
            </span>
          </div>
          <div
            className="station-sales-chart"
            role="region"
            aria-label={chartLabel}
          >
            <div className="station-sales-axis" aria-hidden="true">
              <span>{axisFormat.format(max)}</span>
              <span>{axisFormat.format(max / 2)}</span>
              <span>0</span>
            </div>
            <div className="station-sales-track">
              <div className="station-sales-bars" data-dense={bars.length > 14}>
                <div className="station-sales-grid" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                {bars.map((bar, index) => (
                  <button
                    className="station-sales-bar"
                    key={bar.start}
                    aria-pressed={bar.start === selectedBar?.start}
                    tabIndex={bar.start === selectedBar?.start ? 0 : -1}
                    onKeyDown={(event) => {
                      const next = {
                        ArrowLeft: Math.max(index - 1, 0),
                        ArrowRight: Math.min(index + 1, bars.length - 1),
                        Home: 0,
                        End: bars.length - 1,
                      }[event.key];
                      if (next === undefined) return;
                      event.preventDefault();
                      setSelected(bars[next].records.at(-1)!.date);
                      event.currentTarget.parentElement
                        ?.querySelectorAll<HTMLButtonElement>("button")
                        [next]?.focus();
                    }}
                    title={`${bar.label}, ${format(bar.value)}`}
                    aria-label={`${bar.label}, ${format(bar.value)}. View shifts`}
                    onClick={() => setSelected(bar.records.at(-1)!.date)}
                  >
                    <span
                      className="station-bar-fill"
                      data-grade={grade === "all" ? undefined : grade}
                      style={{
                        height: `max(2px, ${(Math.max(bar.value, 0) / max) * 100}%)`,
                      }}
                    >
                      {names.map((fuel) => {
                        const amount = bar.parts.get(fuel);
                        return amount ? (
                          <span
                            key={fuel}
                            data-grade={fuel}
                            style={{ flexGrow: amount }}
                          />
                        ) : null;
                      })}
                    </span>
                  </button>
                ))}
              </div>
              <div className="station-chart-dates" aria-hidden="true">
                <span>{dayLabel(bars[0].start)}</span>
                {bars.length > 1 && <span>{dayLabel(bars.at(-1)!.end)}</span>}
              </div>
            </div>
          </div>
          {showBreakdown && (
            <div className="station-chart-caption">
              <ul className="station-chart-legend" aria-label="Fuel legend">
                {names
                  .filter((fuel) => bars.some((bar) => bar.parts.has(fuel)))
                  .map((fuel) => (
                    <li key={fuel} data-grade={fuel}>
                      {fuel === "unclassified"
                        ? "Unclassified"
                        : fuelGradeName(fuel)}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {selectedBar && selectedDay ? (
            <div className="station-chart-detail" aria-live="polite">
              <div>
                <strong>{selectedBar.label}</strong>
                <strong>{format(selectedBar.value)}</strong>
              </div>
              {weekly && selectedBar.records.length > 1 && (
                <DropdownMenu
                  menuWidth={170}
                  renderTrigger={(props) => (
                    <button
                      {...props}
                      className="station-menu-trigger"
                      aria-label={`Recorded day, ${dayLabel(selectedDay.date)}`}
                    >
                      {dayLabel(selectedDay.date)}{" "}
                      <ChevronDown size={15} aria-hidden="true" />
                    </button>
                  )}
                >
                  <DropdownMenuRadioGroup
                    value={selectedDay.date}
                    onChange={setSelected}
                    label="Recorded day"
                  >
                    {selectedBar.records.map((day) => (
                      <DropdownMenuRadioItem
                        key={day.date}
                        value={day.date}
                        label={dayLabel(day.date)}
                      />
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenu>
              )}
              <ul aria-label="Recorded shifts">
                {selectedDay.shiftIds.map((id) => (
                  <li key={id}>
                    <button
                      className="station-text-action"
                      onClick={() => onOpen("shift_detail", id)}
                    >
                      {model.periodShifts.find((shift) => shift.id === id)
                        ?.name || "View shift"}{" "}
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="station-chart-hint">
              Select a bar to view its shifts.
            </p>
          )}
        </>
      ) : (
        <p className="station-chart-hint">
          No closed shifts recorded for this selection.
        </p>
      )}

      <details className="station-disclosure station-chart-options">
        <summary>Chart options</summary>
        <div className="station-chart-preferences">
          <fieldset>
            <legend>Measure</legend>
            <div className="station-segments">
              <button
                aria-pressed={metric === "liters"}
                onClick={() => setMeasure("liters")}
              >
                Litres
              </button>
              <button
                aria-pressed={metric === "revenue"}
                disabled={privateMode}
                onClick={() => setMeasure("revenue")}
              >
                Revenue
              </button>
            </div>
          </fieldset>
          {days === 30 && (
            <fieldset>
              <legend>Grouping</legend>
              <div className="station-segments">
                <button
                  aria-pressed={!weekly}
                  onClick={() => setGrouping("daily")}
                >
                  Daily
                </button>
                <button
                  aria-pressed={weekly}
                  onClick={() => setGrouping("weekly")}
                >
                  Weekly
                </button>
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend>Fuel</legend>
            <div className="station-segments">
              {(["all", ...FUEL_GRADES] as const).map((fuel) => (
                <button
                  key={fuel}
                  aria-pressed={grade === fuel}
                  onClick={() => {
                    setGrade(fuel);
                    setSelected("");
                  }}
                >
                  {fuel === "all" ? "All fuels" : fuelGradeName(fuel)}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </details>
      {series.length > 0 && (
        <details className="station-disclosure">
          <summary>Daily totals</summary>
          <div
            className="table-scroll"
            role="region"
            tabIndex={0}
            aria-label="Daily shift totals"
          >
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Litres</th>
                  {!privateMode && <th>Revenue</th>}
                  <th>Shifts</th>
                </tr>
              </thead>
              <tbody>
                {series.map((day) => (
                  <tr key={day.date}>
                    <td>{dayLabel(day.date)}</td>
                    <td>{number(day.liters, 1)}</td>
                    {!privateMode && <td>{money(day.revenue)}</td>}
                    <td>{day.shiftIds.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {grade === "all" && model.periodShifts.length > 0 && !privateMode && (
        <details className="station-disclosure">
          <summary>Payment mix</summary>
          <OverviewPaymentMix totals={model.totals} />
        </details>
      )}
    </section>
  );
}

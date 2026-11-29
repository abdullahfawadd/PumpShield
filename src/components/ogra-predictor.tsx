"use client";

import { useState } from "react";
import { FUEL_GRADES, fuelGradeLabel, type FuelGrade } from "@/lib/fuel-grades";
import { OGRA_DEFAULT_MARGINS, projectFuelPrice } from "@/lib/ogra-projection";
import type { Price, Tank } from "@/lib/types";
import { money, number } from "@/lib/utils";
import { ArrowUpRight } from "./icons";

const fields = [
  ["fob", "Platts FOB", "USD/bbl"],
  ["freight", "PSO freight", "USD/bbl"],
  ["exchange", "SBP exchange rate", "PKR/USD"],
  ["ifem", "IFEM", "PKR/L"],
  ["omc", "OMC margin", "PKR/L"],
  ["dealer", "Dealer margin", "PKR/L"],
  ["pdl", "Petroleum levy", "PKR/L"],
] as const;
type Field = (typeof fields)[number][0];
const decisionCopy = {
  maximize: "Maximize indent before cutoff",
  hold: "Hold indent · run stock down",
  neutral: "Maintain planned indent",
};

export function OgraPredictor({
  tanks,
  prices,
  snapshotAt,
  privateMode,
}: {
  tanks: Tank[];
  prices: Price[];
  snapshotAt: number;
  privateMode: boolean;
}) {
  const [selection, setSelection] = useState<FuelGrade>();
  const [values, setValues] = useState<Partial<Record<Field, string>>>({
    omc: String(OGRA_DEFAULT_MARGINS.omc),
    dealer: String(OGRA_DEFAULT_MARGINS.dealer),
  });
  const grade = selection ?? tanks[0]?.grade ?? FUEL_GRADES[0];
  const price = prices
    .filter(
      (entry) =>
        entry.grade === grade && Date.parse(entry.effective_at) <= snapshotAt,
    )
    .sort((a, b) => Date.parse(b.effective_at) - Date.parse(a.effective_at))[0];
  const litres = tanks
    .filter((tank) => tank.grade === grade)
    .reduce((sum, tank) => sum + Number(tank.stock), 0);
  const value = (name: Field) =>
    values[name]?.trim() ? Number(values[name]) : NaN;
  const result = projectFuelPrice({
    fob: value("fob"),
    freight: value("freight"),
    exchange: value("exchange"),
    ifem: value("ifem"),
    omc: value("omc"),
    dealer: value("dealer"),
    pdl: value("pdl"),
    currentPrice: Number(price?.price),
    litres,
  });
  const amount = (v: number) => (privateMode ? "••••" : money(v));
  return (
    <section className="ogra-console" aria-labelledby="ogra-heading">
      <div className="ogra-readout">
        <span className="ogra-kicker">
          <ArrowUpRight size={16} /> Price scenario
        </span>
        <h2 id="ogra-heading">OGRA next revision predictor</h2>
        <p>
          Estimate the effect of a price change on recorded stock. Enter
          assumptions for the selected fuel grade.
        </p>
        <dl>
          <div>
            <dt>Active pump price</dt>
            <dd>
              {price ? `${amount(Number(price.price))}/L` : "No active price"}
            </dd>
          </div>
          <div>
            <dt>Recorded stock</dt>
            <dd>{number(litres, 1)} L</dd>
          </div>
        </dl>
        <div
          className="ogra-decision"
          data-decision={result?.decision}
          aria-live="polite"
        >
          {result ? (
            <>
              <strong>{decisionCopy[result.decision]}</strong>
              <span>
                {amount(result.delta)}/L projected change ·{" "}
                {amount(result.impact)} stock impact
              </span>
            </>
          ) : (
            <span>
              Complete the assumptions and set an active pump price to calculate
              a projection.
            </span>
          )}
        </div>
      </div>
      <div className="ogra-assumptions">
        <label>
          Fuel grade
          <select
            value={grade}
            onChange={(event) => setSelection(event.target.value as FuelGrade)}
          >
            {FUEL_GRADES.map((item) => (
              <option key={item} value={item}>
                {fuelGradeLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <div className="ogra-fields">
          {fields.map(([key, label, unit]) => (
            <label key={key}>
              <span>
                {label} <small>{unit}</small>
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={values[key] ?? ""}
                onChange={(event) =>
                  setValues({ ...values, [key]: event.target.value })
                }
                placeholder="Enter value"
              />
            </label>
          ))}
        </div>
        <div className="ogra-results">
          <span>
            Landed cost{" "}
            <strong>{result ? `${amount(result.landed)}/L` : "—"}</strong>
          </span>
          <span>
            Predicted retail{" "}
            <strong>{result ? `${amount(result.retail)}/L` : "—"}</strong>
          </span>
        </div>
        <p className="fine-print">
          Scenario estimate. Confirm official prices and the supplier cutoff
          before acting.
        </p>
      </div>
    </section>
  );
}

"use client";
import { StationDiagram } from "./station-diagram";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  ClipboardCheck,
  Download,
  ExternalLink,
  LockKeyhole,
  Plus,
  QrCode,
  ShieldCheck,
  Truck,
} from "@/components/icons";
import { toast } from "sonner";
import { command } from "@/lib/api";
import {
  date,
  money,
  number,
  stationTimeInput,
  stationTimeInstant,
} from "@/lib/utils";
import { FUEL_GRADE_OPTIONS, fuelGradeLabel } from "@/lib/fuel-grades";
import { parseChart } from "@/lib/calibration-chart";
import {
  CALIBRATION_CHART_TEXT_ACCEPT,
  readCalibrationChartFile,
} from "@/lib/calibration-chart-file";
import { deliveryStageLabel } from "@/lib/delivery-stages";
import type { Dashboard, Delivery, Shift, Vehicle } from "@/lib/types";
import { Dialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { ActionForm, Field, Select } from "./forms";
import { CameraCapture } from "./camera";
import { ParchiForm } from "./parchi-form";
import { vehicleCredential } from "@/lib/vehicle-credential";
import { ContractorTracking } from "./tracking";
import { RecordPreviewLink } from "./record-preview";
import { TankSetupForm } from "./tank-setup-form";
import {
  DispatchManifestFields,
  DispatchManifestSummary,
  dispatchManifest,
  submitDispatch,
} from "./dispatch-manifest";
export type Modal = { type: string; id?: string };
const names: Record<string, string> = {
  station: "Add station",
  tank: "Configure an underground tank",
  nozzle: "Connect a nozzle",
  price: "Record a verified fuel price",
  invite: "Invite Munshi",
  cancel_invite: "Cancel invitation",
  revoke: "Revoke Munshi access",
  delivery: "New delivery",
  delivery_detail: "Delivery verification",
  archive_delivery: "Delete delivery order",
  void_delivery: "Void delivery order",
  delivery_tracking: "Driver GPS & sharing",
  open_shift: "Open shift",
  close_shift: "Close shift",
  shift_detail: "Shift reconciliation",
  account: "Add corporate account",
  account_detail: "Vehicles & QR credentials",
  vehicle: "Authorize a vehicle",
  payment: "Record a credit payment",
  parchi: "New digital parchi",
};
const grades = FUEL_GRADE_OPTIONS;
export function WorkflowDialog({
  modal,
  data,
  stationId,
  privateMode,
  onClose,
  onDone,
  onNavigate,
  onReviewTank,
}: {
  modal: Modal;
  data: Dashboard;
  stationId: string;
  privateMode: boolean;
  onClose: () => void;
  onDone: () => void;
  onNavigate: (m: Modal) => void;
  onReviewTank: (id: string) => void;
}) {
  const tanks = data.tanks.filter((t) => t.station_id === stationId);
  const nozzles = data.nozzles.filter((n) => n.station_id === stationId);
  const d = data.deliveries.find((d) => d.id === modal.id);
  const shift = data.shifts.find((s) => s.id === modal.id);
  const account = data.accounts.find((a) => a.id === modal.id);
  const invitation = data.invitations.find((i) => i.id === modal.id);
  const [count, setCount] = useState(1);
  const base = { station_id: stationId };
  const owner = data.member!.role === "owner";
  const price = (v: number) => (privateMode ? "Rs ••••••" : money(v));
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={names[modal.type] || "Station operation"}
      description={
        modal.type === "close_shift"
          ? "Submitted readings are permanent. Check the numbers and capture fresh evidence before submitting."
          : modal.type === "invite"
            ? "Invite an email address to this station. The recipient confirms their email and accepts the invitation."
            : modal.type === "payment"
              ? "Record only funds already received and independently verified."
              : modal.type === "parchi"
                ? "Verify the vehicle pass, record the fill, then submit for server checks."
                : undefined
      }
    >
      {modal.type === "station" && (
        <ActionForm op="station" onDone={onDone} submit="Add station">
          <Field
            label="Station name"
            name="name"
            minLength={2}
            maxLength={100}
            placeholder="e.g. Your station name"
          />
          <div className="form-grid">
            <Select
              label="Oil marketing company"
              name="omc"
              options={[
                "PSO",
                "PARCO Gunvor",
                "Wafi / Shell",
                "APL",
                "GO",
                "Other",
              ].map((s) => ({ value: s, label: s }))}
            />
            <Field
              label="City"
              name="city"
              maxLength={80}
              placeholder="e.g. Karachi"
            />
          </div>
        </ActionForm>
      )}
      {modal.type === "tank" && (
        <TankSetupForm stationId={stationId} onDone={onDone} />
      )}
      {modal.type === "nozzle" && (
        <ActionForm op="nozzle" base={base} onDone={onDone} submit="Add nozzle">
          <Field
            label="Nozzle name"
            name="name"
            maxLength={100}
            placeholder="e.g. Nozzle 01"
          />
          <Select
            label="Source tank"
            name="tank_id"
            options={tanks.map((t) => ({
              value: t.id,
              label: `${t.name} · ${fuelGradeLabel(t.grade)}`,
            }))}
          />
          <Field
            label="Current totalizer (litres)"
            name="totalizer"
            type="number"
            min={0}
          />
          <p className="fine-print">
            Equipment changes are blocked while a shift is open.
          </p>
        </ActionForm>
      )}
      {modal.type === "price" && (
        <ActionForm
          op="price"
          base={base}
          onDone={onDone}
          submit="Record fuel price"
          transform={(f) => ({
            ...Object.fromEntries(f),
            effective_at: stationTimeInstant(String(f.get("effective_at"))),
          })}
        >
          <div className="form-grid">
            <Select label="Fuel grade" name="grade" options={grades} />
            <Field
              label="Retail price (PKR / L)"
              name="price"
              type="number"
              min={0.01}
            />
            <Field
              label="Dealer margin (PKR / L)"
              name="margin"
              type="number"
              min={0.01}
            />
            <Field
              label="Thermal coefficient (per °C)"
              name="beta"
              type="number"
              min={0}
              max={0.01}
              step={0.000001}
            />
          </div>
          <Field
            label="Effective time (PKT)"
            name="effective_at"
            type="datetime-local"
            defaultValue={stationTimeInput(data.snapshot_at)}
          />
          <Field
            label="Source / notification reference"
            name="source"
            maxLength={1000}
            placeholder="Verified notification reference"
          />
          <div className="notice">
            Enter a coefficient approved for the fuel and measurement standard
            in use. The app calculates a thermal allowance; it does not certify
            legal entitlement to a deduction. Close any affected shift before
            changing its price.
          </div>
        </ActionForm>
      )}
      {modal.type === "invite" && (
        <ActionForm
          op="invite"
          base={base}
          onDone={onDone}
          submit="Authorize this email"
        >
          <Field
            label="Munshi’s full name"
            name="name"
            minLength={2}
            maxLength={100}
          />
          <Field
            label="Munshi’s email address"
            name="email"
            type="email"
            maxLength={254}
          />
          <div className="notice">
            <LockKeyhole size={18} />
            <span>
              Access is restricted to{" "}
              {data.stations.find((s) => s.id === stationId)?.name}. No revenue
              ledger, calibration charts, or variance formulas are exposed. No
              invitation email is sent by this action; share the sign-in address
              with your team.
            </span>
          </div>
        </ActionForm>
      )}
      {modal.type === "revoke" && (
        <ActionForm
          op="revoke"
          base={{ id: modal.id }}
          onDone={onDone}
          submit="Revoke access"
        >
          <p>
            {data.members.find((m) => m.user_id === modal.id)?.name} will lose
            workspace access immediately. Their submitted records remain in the
            audit trail.
          </p>
        </ActionForm>
      )}
      {modal.type === "cancel_invite" && owner && invitation && (
        <ActionForm
          op="cancel_invite"
          base={{ id: invitation.id }}
          onDone={onDone}
          submit="Cancel invitation"
        >
          <p>
            {invitation.name} will no longer be able to accept this invitation.
          </p>
          <label className="checkbox-label">
            <input type="checkbox" required /> I want to cancel this invitation.
          </label>
        </ActionForm>
      )}
      {modal.type === "delivery" && !tanks.length && (
        <div className="notice warning">
          Configure a receiving tank at this station before creating a dispatch.
        </div>
      )}
      {modal.type === "delivery" && !!tanks.length && (
        <ActionForm
          op="delivery"
          base={base}
          onDone={onDone}
          submit="Create dispatch"
          submitOnline={submitDispatch}
          transform={(form) => ({
            ...dispatchManifest(form),
            reference: form.get("reference"),
            vehicle: form.get("vehicle"),
            depot: form.get("depot"),
            tank_id: form.get("tank_id"),
            invoice: form.get("invoice"),
            loading_temp: form.get("loading_temp"),
            chambers: Array.from({ length: count }, (_, index) => {
              try {
                return parseChart(String(form.get(`chart_${index}`)));
              } catch (error) {
                const reason =
                  error instanceof Error ? error.message : "Check the chart.";
                throw new Error(`Chamber ${index + 1}: ${reason}`);
              }
            }),
          })}
        >
          <h3>Load and destination</h3>
          <div className="form-grid">
            <Field label="Invoice / dispatch reference" name="reference" />
            <Field label="Vehicle registration" name="vehicle" />
            <Field label="Loading depot" name="depot" />
            <Select
              label="Receiving tank"
              name="tank_id"
              defaultValue={tanks.length === 1 ? tanks[0].id : undefined}
              options={tanks.map((t) => ({
                value: t.id,
                label: `${t.name} · ${fuelGradeLabel(t.grade)}`,
              }))}
            />
            <Field
              label="Invoice volume (L)"
              name="invoice"
              type="number"
              min={1}
            />
            <Field
              label="Gantry loading temperature (°C)"
              name="loading_temp"
              type="number"
              min={-20}
              max={80}
            />
          </div>
          <DispatchManifestFields />
          <fieldset className="delivery-chambers">
            <legend>Chamber calibration</legend>
            <label>
              Number of chambers
              <select
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            {Array.from({ length: count }, (_, index) => (
              <ChamberCalibration key={index} index={index} />
            ))}
          </fieldset>
          <p className="fine-print">
            Each chamber uses its own certified chart. The current fuel price
            and coefficient are locked to this delivery.
          </p>
        </ActionForm>
      )}
      {modal.type === "delivery_detail" && d && (
        <DeliveryDetail
          key={d.id}
          delivery={d}
          data={data}
          stationId={stationId}
          owner={owner}
          price={price}
          onDone={onDone}
          onReviewTank={onReviewTank}
        />
      )}
      {modal.type === "delivery_tracking" && owner && d && (
        <ContractorTracking
          deliveryId={d.id}
          deliveryReference={d.reference}
          dispatched={d.status === "dispatched"}
          station={data.stations.find((s) => s.id === stationId)}
        />
      )}
      {owner &&
        d &&
        ((modal.type === "archive_delivery" && d.status === "dispatched") ||
          (modal.type === "void_delivery" &&
            ["submitted", "approved"].includes(d.status))) && (
          <ActionForm
            op={modal.type}
            base={{ ...base, id: d.id }}
            onDone={onDone}
            submit={
              modal.type === "archive_delivery" ? "Delete order" : "Void order"
            }
            submitVariant="destructive"
          >
            <p>
              {d.vehicle} · {d.delivery_challan_no || d.reference}
            </p>
            <p>
              {modal.type === "archive_delivery"
                ? "This removes the dispatch from Deliveries and closes its driver link. Tank stock will stay the same."
                : "This closes the order before stock receipt and retains the arrival evidence for review."}
            </p>
            {modal.type === "void_delivery" && (
              <label>
                Reason for voiding{" "}
                <textarea
                  name="void_reason"
                  required
                  minLength={3}
                  maxLength={500}
                  rows={3}
                />
              </label>
            )}
          </ActionForm>
        )}
      {modal.type === "open_shift" && (
        <ActionForm
          op="open_shift"
          base={base}
          onDone={onDone}
          submit="Open & lock baseline"
        >
          <Field
            label="Shift name"
            name="name"
            maxLength={100}
            placeholder="e.g. Morning shift"
          />
          {nozzles.length > 0 && (
            <section className="baseline-preview">
              <h3>Recorded opening totals</h3>
              <dl className="flow-figures">
                {nozzles.map((nozzle) => {
                  const source = tanks.find(
                    (tank) => tank.id === nozzle.tank_id,
                  );
                  return (
                    <div key={nozzle.id}>
                      <dt>
                        {nozzle.name}
                        {source && (
                          <>
                            {" "}
                            · {source.name} · {fuelGradeLabel(source.grade)}
                          </>
                        )}
                      </dt>
                      <dd>{number(nozzle.totalizer, 3)} L</dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          )}
          <div className="notice">
            <ShieldCheck size={20} />
            <span>
              Current nozzle readings, tank stock, and fuel prices are
              snapshotted together. Only one shift may be open at this station.
            </span>
          </div>
          <p className="fine-print">
            The cutoff is the earliest of 12 hours, midnight PKT, or the next
            scheduled price change.
          </p>
        </ActionForm>
      )}
      {modal.type === "close_shift" && shift && (
        <CloseShift
          key={
            data.shifts.find(
              (s) => s.station_id === stationId && s.status === "open",
            )?.id || stationId
          }
          shift={shift}
          data={data}
          stationId={stationId}
          onDone={onDone}
        />
      )}
      {modal.type === "shift_detail" &&
        shift &&
        (owner ? (
          <ShiftDetail
            shift={shift}
            data={data}
            price={price}
            onDone={onDone}
          />
        ) : (
          <div className="form-stack">
            <h2>{shift.name}</h2>
            <p>Opened {date(shift.opened_at)}</p>
            {shift.closed_at && <p>Submitted {date(shift.closed_at)}</p>}
            <p role="status">
              {shift.status === "verified"
                ? "Verified by owner"
                : shift.status === "review"
                  ? "Awaiting owner review"
                  : "Shift open"}
            </p>
          </div>
        ))}
      {modal.type === "account" && (
        <ActionForm
          op="account"
          base={base}
          onDone={onDone}
          submit="Create corporate account"
        >
          <Field label="Business / fleet name" name="name" minLength={2} />
          <Field
            label="Approved credit limit (PKR)"
            name="credit_limit"
            type="number"
            min={1}
          />
          <div className="notice">
            Every credit fill checks the remaining limit inside a database
            transaction. Simultaneous fills cannot exceed the account limit.
          </div>
        </ActionForm>
      )}
      {modal.type === "account_detail" && account && (
        <>
          <div className="account-detail-heading">
            <div>
              <h2>{account.name}</h2>
              <span className="muted">Corporate credit</span>
            </div>
            <Button
              variant="secondary"
              onClick={() => onNavigate({ type: "vehicle", id: account.id })}
            >
              <Plus size={16} />
              Add vehicle
            </Button>
          </div>
          <CreditSummary account={account} price={price} />
          <RecordPreviewLink
            className="button button-secondary full-width"
            href={`/api/documents/statement/${account.id}`}
            title="Account statement"
          >
            <ExternalLink size={16} />
            Preview account statement
          </RecordPreviewLink>
          <div className="vehicle-list">
            {data.vehicles
              .filter((v) => v.account_id === account.id)
              .map((v) => (
                <VehicleCard
                  key={v.id}
                  vehicle={v}
                  stationId={stationId}
                  onDone={onDone}
                />
              ))}
            {!data.vehicles.some((v) => v.account_id === account.id) && (
              <p className="muted">
                Authorize your first vehicle to generate its unique QR
                credential.
              </p>
            )}
          </div>
        </>
      )}
      {modal.type === "vehicle" && (
        <ActionForm
          op="vehicle"
          base={{ ...base, account_id: modal.id }}
          onDone={onDone}
          submit="Authorize & generate QR"
        >
          {account && (
            <p>
              Authorize for <strong>{account.name}</strong>
            </p>
          )}
          <Field label="Vehicle registration" name="registration" />
          <div className="form-grid">
            <Select
              label="Permitted fuel grade"
              name="grade"
              options={grades}
            />
            <Field
              label="Maximum litres per fill"
              name="max_liters"
              type="number"
              min={1}
            />
          </div>
          <p className="fine-print">
            Treat the QR credential as a controlled fueling authorization. An
            authenticated station operator must still capture evidence and
            submit the fill.
          </p>
        </ActionForm>
      )}
      {modal.type === "payment" && account && (
        <ActionForm
          op="payment"
          base={{ ...base, account_id: account.id }}
          onDone={onDone}
          submit="Record received payment"
        >
          <h3>{account.name}</h3>
          <CreditSummary account={account} price={price} />
          <Field
            label="Amount received (PKR)"
            name="amount"
            type="number"
            min={0.01}
            max={account.balance}
          />
          <Field label="Bank / receipt reference" name="reference" />
          <label className="checkbox-label">
            <input type="checkbox" required />
            <span>
              I verified the funds received from <strong>{account.name}</strong>
              . This posts a payment to their account.
            </span>
          </label>
        </ActionForm>
      )}
      {modal.type === "parchi" && (
        <ParchiForm
          key={stationId}
          data={data}
          stationId={stationId}
          nozzles={nozzles}
          onDone={onDone}
        />
      )}
    </Dialog>
  );
}
function CreditSummary({
  account,
  price,
}: {
  account: Dashboard["accounts"][number];
  price: (amount: number) => string;
}) {
  return (
    <dl className="flow-figures">
      <div>
        <dt>Credit limit</dt>
        <dd>{price(account.credit_limit)}</dd>
      </div>
      <div>
        <dt>Outstanding</dt>
        <dd>{price(account.balance)}</dd>
      </div>
      <div>
        <dt>Available credit</dt>
        <dd>{price(account.credit_limit - account.balance)}</dd>
      </div>
    </dl>
  );
}

function EvidenceLink({
  id,
  label = "View evidence",
}: {
  id: string;
  label?: string;
}) {
  return (
    <RecordPreviewLink
      href={`/api/evidence/${id}`}
      title={label === "View evidence" ? "Delivery evidence" : label}
      photo
      className="evidence-link"
    >
      <ExternalLink size={13} />
      {label}
    </RecordPreviewLink>
  );
}
function ChamberCalibration({ index }: { index: number }) {
  const [chart, setChart] = useState("");
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const points = (() => {
    try {
      return chart ? parseChart(chart) : null;
    } catch {
      return null;
    }
  })();
  const first = points?.[0];
  const last = points?.at(-1);
  return (
    <div className="delivery-chamber">
      <label>
        Chamber {index + 1} chart (CSV, TSV or TXT)
        <input
          type="file"
          accept={CALIBRATION_CHART_TEXT_ACCEPT}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            event.target.value = "";
            try {
              const { chartText } = await readCalibrationChartFile(file);
              if (chartText === undefined)
                throw new Error(
                  "For a PDF or photo, paste the certified rows below.",
                );
              setChart(chartText);
              setSource(file.name);
              setError("");
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Could not read the chart.",
              );
            }
          }}
        />
      </label>
      {points && first && last && (
        <p className="chamber-chart-preview" role="status">
          <strong>{source || "Pasted rows"}</strong>
          <span>
            {points.length} points · {number(first.mm)}–{number(last.mm)} mm ·
            up to {number(last.liters)} L
          </span>
        </p>
      )}
      <details>
        <summary>
          {chart ? "View or edit chart rows" : "Paste chart rows instead"}
        </summary>
        <label>
          Chamber {index + 1} certified chart (mm, litres)
          <textarea
            name={`chart_${index}`}
            rows={3}
            value={chart}
            onChange={(event) => {
              setChart(event.target.value);
              setSource("");
              setError("");
            }}
            placeholder="Paste a certified chart with millimetres and litres"
          />
        </label>
      </details>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}

function DeliveryDetail({
  delivery: d,
  data,
  stationId,
  owner,
  price,
  onDone,
  onReviewTank,
}: {
  delivery: Delivery;
  data: Dashboard;
  stationId: string;
  owner: boolean;
  price: (n: number) => string;
  onDone: () => void;
  onReviewTank: (id: string) => void;
}) {
  const [evidence, setEvidence] = useState("");
  const [sealPhoto, setSealPhoto] = useState("");
  const [sealsIntact, setSealsIntact] = useState(false);
  const [trackingMounted, setTrackingMounted] = useState(false);
  const stationName = data.stations.find(
    (station) => station.id === stationId,
  )?.name;
  const sealCheckRequired = !!d.delivery_challan_no;
  const dipsUnlocked = !sealCheckRequired || (sealsIntact && !!sealPhoto);
  const chamberCount = d.chamber_count || d.chambers?.length || 1;
  const tank = data.tanks.find((t) => t.id === d.tank_id);
  const measured = d.measured;
  const capacityCheck =
    owner &&
    tank &&
    typeof measured === "number" &&
    (d.status === "submitted" || d.status === "approved")
      ? {
          available: tank.capacity - tank.stock,
          measured,
          projected: tank.stock + measured,
        }
      : null;
  const capacityBlocked =
    !!capacityCheck &&
    !!tank &&
    capacityCheck.measured - capacityCheck.available >
      Number.EPSILON * tank.capacity;
  return (
    <div className="detail-stack">
      <div className="detail-summary">
        <span className="detail-symbol">
          <Truck size={28} />
        </span>
        <div>
          <h2>{d.vehicle}</h2>
          {d.delivery_challan_no && (
            <p>
              <strong>Challan {d.delivery_challan_no}</strong>
            </p>
          )}
          <p>
            {d.reference} · {d.depot}
          </p>
          {tank && (
            <p>
              {tank.name} · {fuelGradeLabel(tank.grade)}
            </p>
          )}
        </div>
        <span className={`status delivery-status-${d.status}`}>
          {deliveryStageLabel(d.status)}
        </span>
      </div>
      {d.status === "voided" && (
        <div className="notice warning">
          <span>
            Voided{d.voided_at ? ` ${date(d.voided_at)} PKT` : ""} ·{" "}
            {d.void_reason}
          </span>
        </div>
      )}
      {d.measurement?.offline_request_id && (
        <div className="notice warning">
          Recorded on device{" "}
          {date(d.measurement.offline_captured_at || d.submitted_at)} PKT.
          Review the saved photo time and location before approving.
        </div>
      )}
      {d.status !== "voided" && (
        <ol
          className="delivery-progress"
          aria-label="Delivery verification progress"
        >
          {[
            ["dispatched", "Dispatch", d.created_at],
            ["submitted", "Arrival audit", d.submitted_at],
            ["approved", "Owner approval", d.approved_at],
            ["decanted", "Stock received", d.decanted_at],
          ].map(([status, label, recorded], index, all) => {
            const completed = all.findIndex(([value]) => value === d.status);
            const current = completed + 1;
            const complete = index <= completed;
            return (
              <li
                key={status}
                aria-current={index === current ? "step" : undefined}
                className={
                  complete ? "complete" : index === current ? "current" : ""
                }
              >
                <span>
                  {complete ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                <div>
                  {label}
                  {complete && <span className="sr-only"> completed</span>}
                  {complete &&
                    recorded &&
                    Number.isFinite(Date.parse(recorded)) && (
                      <time dateTime={recorded}>{date(recorded)} PKT</time>
                    )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <DispatchManifestSummary delivery={d} />
      {d.arrival_seal_photo_id && (
        <div className="manifest-links">
          <EvidenceLink
            id={d.arrival_seal_photo_id}
            label="View arrival seal photo"
          />
        </div>
      )}
      {d.status === "dispatched" && (
        <ActionForm
          op="submit_delivery"
          base={{ station_id: stationId, id: d.id }}
          onDone={onDone}
          submit="Submit arrival audit"
          disabled={!dipsUnlocked}
          transform={(f) => {
            if (!evidence)
              throw new Error(
                "Capture the thermometer and dip evidence first.",
              );
            return {
              arrival_temp: Number(f.get("arrival_temp")),
              dips: Array.from({ length: chamberCount }, (_, i) =>
                Number(f.get(`dip_${i}`)),
              ),
              evidence_id: evidence,
              ...(sealCheckRequired
                ? {
                    seals_verified_intact: sealsIntact,
                    arrival_seal_photo_id: sealPhoto,
                  }
                : {}),
            };
          }}
        >
          {sealCheckRequired && (
            <fieldset className="manifest-section">
              <legend>Verify arrival seals</legend>
              <label className="seal-confirmation">
                <input
                  type="checkbox"
                  checked={sealsIntact}
                  onChange={(event) => setSealsIntact(event.target.checked)}
                />
                <span>
                  All top and bottom seals match the manifest and are unbroken.
                </span>
              </label>
              <CameraCapture
                stationId={stationId}
                stationName={stationName}
                workspaceId={data.member!.workspace_id}
                queueField
                value={sealPhoto}
                onCapture={setSealPhoto}
                label="Capture arrival seals"
              />
              {!dipsUnlocked && (
                <p className="fine-print">
                  Confirm the serials and capture the seals to unlock arrival
                  readings.
                </p>
              )}
            </fieldset>
          )}
          {dipsUnlocked && (
            <>
              <Field
                label="Pump arrival temperature (°C)"
                name="arrival_temp"
                type="number"
                min={-20}
                max={80}
              />
              <div className="form-grid">
                {Array.from({ length: chamberCount }, (_, i) => (
                  <Field
                    key={i}
                    label={`Chamber ${i + 1} dip (mm)`}
                    name={`dip_${i}`}
                    type="number"
                    min={0}
                  />
                ))}
              </div>
              <CameraCapture
                stationId={stationId}
                workspaceId={data.member!.workspace_id}
                stationName={stationName}
                queueField
                value={evidence}
                onCapture={setEvidence}
                label="Capture thermometer & dip evidence"
              />
            </>
          )}
          <div className="notice">
            Do not unload until the owner reviews and approves this audit.
            Submitted measurements cannot be edited.
          </div>
        </ActionForm>
      )}
      {owner && d.measured !== null && d.measured !== undefined && (
        <>
          {d.measurement?.dips?.length ? (
            <section>
              <h3>Submitted chamber dips</h3>
              <dl className="flow-figures">
                {d.measurement.dips.map((dip, index) => (
                  <div key={index}>
                    <dt>Chamber {index + 1}</dt>
                    <dd>{number(dip, 3)} mm</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          <div className="receipt-grid">
            <div>
              <span>Invoice volume</span>
              <strong>{number(d.invoice, 3)} L</strong>
            </div>
            <div>
              <span>Measured volume</span>
              <strong>{number(d.measured, 3)} L</strong>
            </div>
            <div>
              <span>Thermal allowance</span>
              <strong>
                {d.allowance == null
                  ? "Unavailable"
                  : `${number(d.allowance, 3)} L`}
              </strong>
            </div>
            <div className="receipt-highlight">
              <span>Unexplained shortage</span>
              <strong>
                {d.shortage == null
                  ? "Unavailable"
                  : `${number(d.shortage, 3)} L`}
              </strong>
            </div>
          </div>
          <div className="receipt-math">
            <span>
              {d.loading_temp}°C loading
              {d.measurement?.arrival_temp != null && (
                <> → {d.measurement.arrival_temp}°C arrival</>
              )}
            </span>
            <span>
              Coefficient {d.beta} / °C · {price(d.price)} / L
            </span>
          </div>
          <div className="claim-total">
            <span>Calculated claim for review</span>
            <strong>{d.claim == null ? "Unavailable" : price(d.claim)}</strong>
          </div>
          {d.measurement?.evidence_id && (
            <EvidenceLink id={d.measurement.evidence_id} />
          )}
          <p className="fine-print">
            A calculated discrepancy is not proof of theft. Confirm charts,
            measurement quality, agreed temperature standard, and commercial
            terms before approval.
          </p>
        </>
      )}
      {capacityCheck && tank && (
        <div
          className={`notice delivery-capacity${capacityBlocked ? " warning" : ""}`}
          role="status"
        >
          <strong>
            {capacityBlocked
              ? "Insufficient space in assigned tank"
              : "Receiving capacity"}
          </strong>
          <dl>
            <div>
              <dt>Recorded stock</dt>
              <dd>{number(tank.stock, 2)} L</dd>
            </div>
            <div>
              <dt>Tank capacity</dt>
              <dd>{number(tank.capacity, 2)} L</dd>
            </div>
            <div>
              <dt>Available space</dt>
              <dd>{number(capacityCheck.available, 2)} L</dd>
            </div>
            <div>
              <dt>After receipt</dt>
              <dd>{number(capacityCheck.projected, 2)} L</dd>
            </div>
          </dl>
          {capacityBlocked && (
            <>
              <span>
                Verify the tank stock and arrival audit before receiving this
                delivery.
              </span>
              <button
                type="button"
                className="text-link"
                onClick={() => onReviewTank(tank.id)}
              >
                Review assigned tank <ExternalLink size={14} />
              </button>
            </>
          )}
        </div>
      )}
      {d.status === "submitted" &&
        (owner ? (
          <ActionForm
            op="approve_delivery"
            base={{ station_id: stationId, id: d.id }}
            onDone={onDone}
            submit="Approve arrival audit"
          >
            <label className="checkbox-label">
              <input type="checkbox" required />
              <span>
                I reviewed the readings and supporting evidence for {d.vehicle}.
                Approval permits unloading. Stock posts separately after
                receipt.
              </span>
            </label>
          </ActionForm>
        ) : (
          <div className="notice">
            <LockKeyhole size={18} /> Audit submitted. Waiting for owner
            approval before decant.
          </div>
        ))}
      {d.status === "approved" && !capacityBlocked && (
        <ActionForm
          op="decant"
          base={{ station_id: stationId, id: d.id }}
          onDone={onDone}
          submit="Confirm receipt & post stock"
        >
          <label className="checkbox-label">
            <input type="checkbox" required />
            <span>
              {d.vehicle} has fully unloaded into{" "}
              {tank?.name || "the assigned tank"}.
            </span>
          </label>
          <p className="fine-print">
            This posts{" "}
            {owner && d.measured != null
              ? `${number(d.measured, 3)} L`
              : "the measured volume"}{" "}
            once. You cannot undo this receipt.
          </p>
        </ActionForm>
      )}
      {d.status === "decanted" && (
        <div className="notice">
          <Check size={18} /> Stock received {date(d.decanted_at)}.
        </div>
      )}
      {["approved", "decanted"].includes(d.status) && owner && (
        <RecordPreviewLink
          className="button button-secondary full-width"
          href={`/api/documents/claim/${d.id}`}
          title="Delivery shortage claim"
        >
          <ExternalLink size={16} />
          Preview shortage claim
        </RecordPreviewLink>
      )}
      {owner && (
        <details
          className="delivery-tracking-details"
          onToggle={(event) => {
            if (event.currentTarget.open) setTrackingMounted(true);
          }}
        >
          <summary>Tracking & reported location</summary>
          <p className="fine-print">
            Reported phone positions only. Open tracking to check signal
            freshness, share a driver link, or review the destination.
          </p>
          {trackingMounted && (
            <ContractorTracking
              deliveryId={d.id}
              deliveryReference={d.reference}
              dispatched={d.status === "dispatched"}
              station={data.stations.find((s) => s.id === stationId)}
            />
          )}
        </details>
      )}
    </div>
  );
}
function CloseShift({
  shift,
  data,
  stationId,
  onDone,
}: {
  shift: Shift;
  data: Dashboard;
  stationId: string;
  onDone: () => void;
}) {
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [posPhoto, setPosPhoto] = useState("");
  const stationName = data.stations.find(
    (station) => station.id === stationId,
  )?.name;
  const tanks = data.tanks.filter((t) => t.station_id === stationId);
  const nozzles = shift.opening.nozzles;
  return (
    <ActionForm
      op="close_shift"
      base={{ station_id: stationId, id: shift.id }}
      onDone={onDone}
      submit="Submit and lock shift"
      transform={(f) => {
        for (const item of [...tanks, ...nozzles])
          if (!photos[item.id])
            throw new Error(`Capture evidence for ${item.name}.`);
        const pos = Number(f.get("pos"));
        if (pos > 0 && !posPhoto)
          throw new Error("Capture the bank POS settlement report.");
        return {
          nozzles: nozzles.map((n) => ({
            id: n.id,
            closing: Number(f.get(`closing_${n.id}`)),
            testing: Number(f.get(`testing_${n.id}`)),
            evidence_id: photos[n.id],
          })),
          tanks: tanks.map((t) => ({
            id: t.id,
            dip: Number(f.get(`dip_${t.id}`)),
            evidence_id: photos[t.id],
          })),
          cash: Number(f.get("cash")),
          pos,
          pos_evidence_id: posPhoto || null,
        };
      }}
    >
      <div className="notice">
        <div>
          <strong>{shift.name}</strong>
          <p>
            <ClockLabel due={shift.due_at} />
          </p>
        </div>
      </div>
      <div className="evidence-completion" role="status">
        <strong>
          {Object.values(photos).filter(Boolean).length} /{" "}
          {tanks.length + nozzles.length} reading photos captured
        </strong>
        {tanks.length + nozzles.length > 0 && (
          <progress
            aria-label="Reading photos captured"
            value={Object.values(photos).filter(Boolean).length}
            max={tanks.length + nozzles.length}
          />
        )}
        <span>
          Capture each nozzle and tank separately. Include a settlement report
          for any POS payment.
        </span>
      </div>
      <h3 className="form-section-title">
        <StationDiagram kind="nozzle" />
        Nozzle readings
      </h3>
      {nozzles.map((n) => (
        <div key={n.id} className="reading-card">
          <div className="reading-heading">
            <strong>{n.name}</strong>
            <span>Opening {number(n.totalizer, 3)} L</span>
          </div>
          {tanks
            .filter((t) => t.id === n.tank_id)
            .map((t) => (
              <p className="fine-print" key={t.id}>
                {t.name} · {fuelGradeLabel(t.grade)}
              </p>
            ))}
          <div className="form-grid">
            <Field
              label="Closing totalizer (L)"
              name={`closing_${n.id}`}
              type="number"
              min={n.totalizer}
            />
            <Field
              label="Testing returned to tank (L)"
              name={`testing_${n.id}`}
              type="number"
              min={0}
              defaultValue={0}
            />
          </div>
          <CameraCapture
            stationId={stationId}
            stationName={stationName}
            workspaceId={data.member!.workspace_id}
            value={photos[n.id]}
            onCapture={(id) => setPhotos((prev) => ({ ...prev, [n.id]: id }))}
            queueField
            label="Capture nozzle totalizer"
          />
        </div>
      ))}
      <h3 className="form-section-title">
        <ClipboardCheck size={17} />
        Physical tank dips
      </h3>
      {tanks.map((t) => (
        <div key={t.id} className="reading-card">
          <Field
            label={`Closing dip for ${t.name} (mm)`}
            name={`dip_${t.id}`}
            type="number"
            min={0}
          />
          <CameraCapture
            stationId={stationId}
            stationName={stationName}
            workspaceId={data.member!.workspace_id}
            value={photos[t.id]}
            onCapture={(id) => setPhotos((prev) => ({ ...prev, [t.id]: id }))}
            queueField
            label="Capture wet dipstick mark"
          />
        </div>
      ))}
      <h3 className="form-section-title">Cash and settlement</h3>
      <div className="form-grid">
        <Field
          label="Physical cash handed over (PKR)"
          name="cash"
          type="number"
          min={0}
        />
        <Field
          label="Bank POS settlement (PKR)"
          name="pos"
          type="number"
          min={0}
        />
      </div>
      <CameraCapture
        stationId={stationId}
        stationName={stationName}
        workspaceId={data.member!.workspace_id}
        value={posPhoto}
        onCapture={setPosPhoto}
        queueField
        label="Capture POS settlement report"
      />
      <div className="shift-close-review">
        <h3>Check before locking the shift</h3>
        <p>
          Check the readings, evidence and amounts above. Once submitted, the
          record is locked and any flagged variance is sent for review.
        </p>
        <label className="checkbox-label">
          <input type="checkbox" required /> I confirm the closing readings and
          funds handed over.
        </label>
      </div>
    </ActionForm>
  );
}
function ClockLabel({ due }: { due: string }) {
  return (
    <span>
      Cutoff: {date(due)} PKT. A submission after this time is flagged for owner
      review. Record readings at the cutoff.
    </span>
  );
}
function ShiftDetail({
  shift: s,
  data,
  price,
  onDone,
}: {
  shift: Shift;
  data: Dashboard;
  price: (n: number) => string;
  onDone: () => void;
}) {
  const r = s.result;
  const tolerance =
    data.stations.find((station) => station.id === s.station_id)?.tolerance ??
    15;
  const formatVariance = (value: number) =>
    `${value >= 0.0005 ? "+" : ""}${number(value, 3)} L`;
  return (
    <div className="detail-stack">
      {s.submission?.offline_request_id && (
        <div className="notice warning">
          Readings recorded on device{" "}
          {date(s.submission.offline_captured_at || s.closed_at)} PKT. Review
          evidence and any late flag before verifying this shift.
        </div>
      )}
      <div className="detail-summary">
        <span className="detail-symbol">
          <ClipboardCheck size={27} />
        </span>
        <div>
          <h2>{s.name}</h2>
          <p>
            {date(s.opened_at)} → {s.closed_at ? date(s.closed_at) : "Open"}
          </p>
        </div>
      </div>
      {r && (
        <>
          {r.late && (
            <div className="notice warning">
              Submitted after cutoff. Review the timing before accepting this
              reconciliation.
            </div>
          )}
          <div className="shift-reading-heading">
            <h3>Tank reconciliation</h3>
            <p>
              Measured stock minus expected stock. Current station tolerance ±
              {number(tolerance, 3)} L.
            </p>
          </div>
          <div className="table-scroll shift-variance-desktop">
            <table>
              <thead>
                <tr>
                  <th>Tank</th>
                  <th>Dispensed</th>
                  <th>Expected stock</th>
                  <th>Measured stock</th>
                  <th>Variance</th>
                </tr>
              </thead>
              <tbody>
                {r.tanks.map((t) => (
                  <tr key={t.tank_id}>
                    <td>{t.name}</td>
                    <td>{number(t.sold, 3)} L</td>
                    <td>{number(t.expected, 3)} L</td>
                    <td>{number(t.actual, 3)} L</td>
                    <td
                      className={
                        Math.abs(t.variance) > tolerance ? "text-danger" : ""
                      }
                    >
                      {formatVariance(t.variance)}
                      {Math.abs(t.variance) > tolerance && (
                        <small className="variance-label">
                          Outside tolerance
                        </small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div
            className="shift-variance-mobile"
            aria-label="Tank reconciliation"
          >
            {r.tanks.map((tank) => {
              const exceedsTolerance = Math.abs(tank.variance) > tolerance;
              return (
                <article key={tank.tank_id}>
                  <header>
                    <strong>{tank.name}</strong>
                    <b className={exceedsTolerance ? "text-danger" : ""}>
                      {formatVariance(tank.variance)} variance
                      {exceedsTolerance && (
                        <small className="variance-label">
                          Outside tolerance
                        </small>
                      )}
                    </b>
                  </header>
                  <dl>
                    <div>
                      <dt>Dispensed</dt>
                      <dd>{number(tank.sold, 3)} L</dd>
                    </div>
                    <div>
                      <dt>Expected</dt>
                      <dd>{number(tank.expected, 3)} L</dd>
                    </div>
                    <div>
                      <dt>Measured</dt>
                      <dd>{number(tank.actual, 3)} L</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
          <h3>Cash reconciliation</h3>
          <div className="receipt-lines">
            <p>
              <span>Nozzle revenue</span>
              <strong>{price(r.revenue)}</strong>
            </p>
            <p>
              <span>Verified digital credit</span>
              <strong>− {price(r.credit)}</strong>
            </p>
            <p>
              <span>Reported POS settlement</span>
              <strong>− {price(r.pos)}</strong>
            </p>
          </div>
          <dl className="flow-figures cash-comparison">
            <div>
              <dt>Expected cash</dt>
              <dd>{price(r.expected_cash)}</dd>
            </div>
            <div>
              <dt>Cash handed over</dt>
              <dd>{price(r.cash)}</dd>
            </div>
            <div>
              <dt>Cash variance</dt>
              <dd
                className={
                  Math.abs(r.cash_variance) > 0.01 ? "text-danger" : ""
                }
              >
                {price(r.cash_variance)}
              </dd>
            </div>
          </dl>
          <h3>Supporting evidence</h3>
          <div className="evidence-grid">
            {s.submission?.nozzles.map((n) => (
              <EvidenceLink
                key={n.id}
                id={n.evidence_id}
                label={`${data.nozzles.find((a) => a.id === n.id)?.name || "Nozzle"} · ${number(n.closing, 1)} L`}
              />
            ))}
            {s.submission?.tanks.map((t) => (
              <EvidenceLink
                key={t.id}
                id={t.evidence_id}
                label={`${data.tanks.find((a) => a.id === t.id)?.name || "Tank"} · ${t.dip} mm`}
              />
            ))}
            {s.submission?.pos_evidence_id && (
              <EvidenceLink
                id={s.submission.pos_evidence_id}
                label="POS settlement"
              />
            )}
          </div>
          {s.status === "review" ? (
            <ActionForm
              op="review_shift"
              base={{ station_id: s.station_id, id: s.id }}
              onDone={onDone}
              submit="Complete owner review"
            >
              <label>
                Review notes
                <textarea
                  name="note"
                  required
                  minLength={3}
                  maxLength={4000}
                  rows={3}
                  placeholder="Document findings and follow-up for any variance."
                />
              </label>
              <label className="checkbox-label">
                <input type="checkbox" required /> I reviewed the evidence and
                recorded any unresolved discrepancies.
              </label>
            </ActionForm>
          ) : (
            <div className="notice">
              <ShieldCheck size={18} />
              <div>
                <strong>Reviewed by owner</strong>
                <p>{s.review_note}</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
function VehicleCard({
  vehicle: v,
  stationId,
  onDone,
}: {
  vehicle: Vehicle;
  stationId: string;
  onDone: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [show, setShow] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);
  useEffect(() => {
    if (show && canvas.current)
      void QRCode.toCanvas(canvas.current, vehicleCredential(v.token), {
        width: 220,
        margin: 2,
        errorCorrectionLevel: "M",
      });
  }, [show, v.token]);
  async function revoke() {
    if (revoking) return;
    setRevoking(true);
    try {
      await command("disable_vehicle", { station_id: stationId, id: v.id });
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to revoke");
    } finally {
      setRevoking(false);
    }
  }
  return (
    <div className="vehicle-card">
      <div>
        <Truck size={24} />
        <span>
          <strong>{v.registration}</strong>
          <small>
            {fuelGradeLabel(v.grade)} · Max {v.max_liters} L / fill ·{" "}
            {v.active ? "Active" : "Disabled"}
          </small>
        </span>
        {v.active && (
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={show}
            aria-label={`${show ? "Hide" : "Show"} QR for ${v.registration}`}
            onClick={() => setShow(!show)}
          >
            <QrCode size={15} />
            {show ? "Hide QR" : "QR"}
          </Button>
        )}
      </div>
      {show && v.active && (
        <div className="qr-details">
          <canvas
            ref={canvas}
            role="img"
            aria-label={`Fuel pass for ${v.registration}`}
          />
          <code>{v.token}</code>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const a = document.createElement("a");
              a.download = `${v.registration}-fuel-credential.png`;
              a.href = canvas.current!.toDataURL();
              a.click();
            }}
          >
            <Download size={15} />
            Download QR
          </Button>
          <a
            className="button button-secondary"
            href={`/api/vehicle-pass/${v.id}?format=download`}
            download
          >
            Download printable fuel pass <Download size={15} />
          </a>
          <p className="fine-print">
            Share only with the authorized vehicle operator. Disable the vehicle
            to revoke this credential.
          </p>
        </div>
      )}
      {v.active && !confirmRevoke && (
        <button
          className="text-link text-danger"
          onClick={() => setConfirmRevoke(true)}
        >
          Disable vehicle authorization
        </button>
      )}
      {v.active && confirmRevoke && (
        <div
          className="vehicle-revoke-confirm"
          role="group"
          aria-labelledby={`revoke-${v.id}`}
        >
          <strong id={`revoke-${v.id}`}>Disable {v.registration}?</strong>
          <p>
            This vehicle’s pass will stop authorizing new fills. Existing
            records stay unchanged.
          </p>
          <div>
            <Button
              variant="secondary"
              disabled={revoking}
              onClick={() => setConfirmRevoke(false)}
            >
              Keep authorized
            </Button>
            <Button
              variant="destructive"
              disabled={revoking}
              onClick={() => void revoke()}
            >
              {revoking ? "Disabling…" : "Disable this vehicle"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

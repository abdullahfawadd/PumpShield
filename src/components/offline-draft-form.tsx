"use client";
import { useEffect, useState } from "react";
import type { FieldContext, FieldDraft, DraftKind } from "@/lib/offline-types";
import type { CapturedEvidence, StoredEvidence } from "@/lib/evidence-capture";
import { storeCapture } from "@/lib/evidence-capture";
import { parseVehicleCredential } from "@/lib/vehicle-credential";
import { CameraCapture } from "./camera";
import { QrScan } from "./qr-scan";
import { Button } from "./ui/button";
import { Camera, Check, Plus } from "./icons";
import { date } from "@/lib/utils";
import { fuelGradeLabel } from "@/lib/fuel-grades";
export function OfflineDraftForm({
  context,
  onSave,
  task,
  delivery,
  onDirty,
}: {
  context: FieldContext;
  onSave: (draft: FieldDraft) => Promise<void>;
  task?: DraftKind;
  delivery?: string;
  onDirty?: (dirty: boolean) => void;
}) {
  const [kind, setKind] = useState<DraftKind>(task || "parchi");
  const [token, setToken] = useState("");
  const [deliveryId, setDeliveryId] = useState(
    delivery || context.deliveries[0]?.id || "",
  );
  const [photos, setPhotos] = useState<Record<string, StoredEvidence>>({});
  const [confirmedSeals, setConfirmedSeals] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  function markDirty(value: boolean) {
    setDirty(value);
    onDirty?.(value);
  }
  const [encodingPhotos, setEncodingPhotos] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const [pos, setPos] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const expired = now > Date.parse(context.expires_at);
  const selectedDelivery = context.deliveries.find((d) => d.id === deliveryId);
  const sealCheckRequired = !!selectedDelivery?.delivery_challan_no;
  const dipsUnlocked =
    !sealCheckRequired ||
    (confirmedSeals === deliveryId && !!photos.arrival_seals);
  const shiftReady =
    !!context.shift &&
    (kind !== "parchi" ||
      Date.parse(context.shift.due_at) >
        now + (context.device_clock_offset_ms || 0));
  async function photo(name: string, capture: CapturedEvidence) {
    setEncodingPhotos((count) => count + 1);
    try {
      const image = await storeCapture(capture);
      setPhotos((old) => ({ ...old, [name]: image }));
      markDirty(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not keep the photo");
    } finally {
      setEncodingPhotos((count) => count - 1);
    }
  }
  const capture = (name: string, label: string) => (
    <div className="offline-photo-field" key={name}>
      <span>
        {photos[name] ? <Check size={16} /> : <Camera size={16} />} {label}
      </span>
      <CameraCapture
        stationId={context.station.id}
        stationName={context.station.name}
        workspaceId={context.workspace_id}
        value={photos[name]?.captureId}
        onLocalCapture={(c) => void photo(name, c)}
        label="Capture photo"
      />
    </div>
  );
  function changeKind(next: DraftKind) {
    if (next === kind || busy || encodingPhotos) return;
    if (
      dirty &&
      !confirm(
        "Discard this form’s unsaved readings and photos? Saved drafts will stay on this device.",
      )
    )
      return;
    markDirty(false);
    setConfirmedSeals("");
    setKind(next);
    setPos(0);
    setPhotos({});
    setToken("");
    setError("");
    setFormKey((k) => k + 1);
  }
  return (
    <section className="offline-form-card">
      {!task && (
        <div className="offline-card-heading">
          <div>
            <span className="eyebrow">CAPTURE WITHOUT A CONNECTION</span>
            <h2>New field record</h2>
          </div>
          <span className="draft-only-tag">Draft only</span>
        </div>
      )}
      {!task && (
        <div
          className="offline-kind-tabs"
          role="group"
          aria-label="Offline record type"
        >
          {(
            [
              ["parchi", "Fuel parchi"],
              ["submit_delivery", "Arrival audit"],
              ["close_shift", "Shift close"],
            ] as const
          ).map(([id, label]) => (
            <button
              type="button"
              key={id}
              aria-pressed={kind === id}
              disabled={busy || encodingPhotos > 0}
              onClick={() => changeKind(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {expired ? (
        <p className="notice warning">
          This device’s station data is older than 24 hours. Connect and refresh
          before creating another record.
        </p>
      ) : (
        <form
          key={formKey}
          onInput={(e) => {
            if (
              e.target instanceof HTMLSelectElement &&
              e.target.name === "delivery"
            )
              return;
            markDirty(true);
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || encodingPhotos > 0) return;
            setBusy(true);
            setError("");
            const form = e.currentTarget;
            try {
              const submittedAt = new Date().getTime();
              const captureTime =
                submittedAt + (context.device_clock_offset_ms || 0);
              const capturedAt = new Date(captureTime).toISOString();
              if (Date.parse(context.expires_at) <= submittedAt) {
                throw new Error(
                  "Saved station access has expired. Open the station online to continue.",
                );
              }
              const f = new FormData(form);
              const evidence: Record<string, StoredEvidence> = {};
              const photoReference = (key: string) => {
                const image = photos[key];
                if (!image)
                  throw new Error(
                    `Capture the ${key.replaceAll("_", " ")} photo first.`,
                  );
                evidence[key] = image;
                return `local:${image.captureId}`;
              };
              let payload: Record<string, unknown>;
              let title: string;
              if (kind === "parchi") {
                if (
                  !shiftReady ||
                  !context.shift ||
                  Date.parse(context.shift.due_at) <= captureTime
                )
                  throw new Error(
                    "Prepare an open shift online before recording credit fuel.",
                  );
                payload = {
                  token: parseVehicleCredential(token),
                  nozzle_id: f.get("nozzle_id"),
                  liters: Number(f.get("liters")),
                  evidence_id: photoReference("final_nozzle"),
                };
                title = `Fuel parchi · ${payload.liters} L`;
              } else if (kind === "submit_delivery") {
                if (!selectedDelivery)
                  throw new Error(
                    "Choose a dispatched delivery from the saved workspace.",
                  );
                payload = {
                  id: selectedDelivery.id,
                  arrival_temp: Number(f.get("arrival_temp")),
                  dips: Array.from(
                    { length: selectedDelivery.chamber_count },
                    (_, i) => Number(f.get(`dip_${i}`)),
                  ),
                  evidence_id: photoReference("temperature_and_dips"),
                  ...(sealCheckRequired
                    ? {
                        seals_verified_intact: f.get("seals_intact") === "on",
                        arrival_seal_photo_id: photoReference("arrival_seals"),
                      }
                    : {}),
                };
                title = `Arrival audit · ${selectedDelivery.reference}`;
              } else {
                if (!context.shift)
                  throw new Error("Prepare an open shift online first.");
                payload = {
                  id: context.shift.id,
                  nozzles: context.nozzles.map((n) => ({
                    id: n.id,
                    closing: Number(f.get(`closing_${n.id}`)),
                    testing: Number(f.get(`testing_${n.id}`)),
                    evidence_id: photoReference(`nozzle_${n.id}`),
                  })),
                  tanks: context.tanks.map((t) => ({
                    id: t.id,
                    dip: Number(f.get(`tank_${t.id}`)),
                    evidence_id: photoReference(`tank_${t.id}`),
                  })),
                  cash: Number(f.get("cash")),
                  pos: Number(f.get("pos")),
                };
                if (Number(payload.pos) > 0)
                  payload.pos_evidence_id = photoReference("pos_receipt");
                title = `Shift close · ${context.shift.name}`;
              }
              await onSave({
                id: crypto.randomUUID(),
                user_id: context.user_id,
                workspace_id: context.workspace_id,
                station_id: context.station.id,
                shift_id: context.shift?.id || null,
                kind,
                captured_at: capturedAt,
                title,
                payload,
                evidence,
                state: "pending",
              });
              setPhotos({});
              setConfirmedSeals("");
              setToken("");
              setPos(0);
              setFormKey((k) => k + 1);
              form.reset();
              markDirty(false);
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Unable to save the draft",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {kind === "parchi" && !shiftReady && (
            <p className="notice warning">
              An active shift is required to record a fuel parchi. Connect to
              refresh the station.
            </p>
          )}
          {kind === "parchi" && shiftReady && (
            <>
              <div className="notice warning">
                An offline draft does not approve credit or authorise a fill.
                Follow the station’s manual approval procedure until the server
                verifies it.
              </div>
              <QrScan
                onRead={(value) => {
                  setToken(value);
                  markDirty(true);
                }}
              />
              <label>
                Owner-issued vehicle pass code
                <input
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Scan the vehicle fuel pass"
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <label>
                Dispensing nozzle
                <select name="nozzle_id" required defaultValue="">
                  <option value="" disabled>
                    Choose a nozzle
                  </option>
                  {context.nozzles.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} · {fuelGradeLabel(n.grade)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Litres dispensed
                <input
                  name="liters"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max="10000"
                  step=".01"
                  required
                />
              </label>
              {capture("final_nozzle", "Final nozzle reading")}
            </>
          )}
          {kind === "submit_delivery" && (
            <>
              <label>
                Dispatched delivery
                <select
                  name="delivery"
                  value={deliveryId}
                  disabled={busy || encodingPhotos > 0}
                  onChange={(e) => {
                    if (
                      dirty &&
                      !confirm(
                        `Discard unsaved readings and photos for ${selectedDelivery?.reference ?? "this delivery"}? Saved drafts will stay on the device.`,
                      )
                    )
                      return;
                    setDeliveryId(e.target.value);
                    setFormKey((k) => k + 1);
                    setError("");
                    markDirty(false);
                    setConfirmedSeals("");
                    setPhotos({});
                  }}
                  required
                >
                  <option value="">Choose a delivery</option>
                  {context.deliveries.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.reference} · {d.vehicle}
                    </option>
                  ))}
                </select>
              </label>
              {sealCheckRequired && selectedDelivery && (
                <fieldset className="manifest-section">
                  <legend>Verify arrival seals</legend>
                  <p>
                    Challan {selectedDelivery.delivery_challan_no} · Top{" "}
                    {selectedDelivery.top_manhole_seals} · Bottom{" "}
                    {selectedDelivery.bottom_valve_seals}
                  </p>
                  {selectedDelivery.gantry_proof_dip_mm != null && (
                    <p>
                      Gantry proof dip {selectedDelivery.gantry_proof_dip_mm} mm
                    </p>
                  )}
                  <label className="seal-confirmation">
                    <input
                      type="checkbox"
                      required
                      name="seals_intact"
                      checked={confirmedSeals === deliveryId}
                      onChange={(event) =>
                        setConfirmedSeals(
                          event.target.checked ? deliveryId : "",
                        )
                      }
                    />
                    <span>
                      All top and bottom seals match the manifest and are
                      unbroken.
                    </span>
                  </label>
                  {capture("arrival_seals", "Arrival seal photo")}
                </fieldset>
              )}
              {dipsUnlocked && (
                <>
                  <label>
                    Arrival fuel temperature (°C)
                    <input
                      name="arrival_temp"
                      type="number"
                      min="-20"
                      max="80"
                      step=".1"
                      required
                    />
                  </label>
                  {selectedDelivery &&
                    Array.from(
                      { length: selectedDelivery.chamber_count },
                      (_, i) => (
                        <label key={i}>
                          Chamber {i + 1} dip (mm)
                          <input
                            name={`dip_${i}`}
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max="20000"
                            step=".1"
                            required
                          />
                        </label>
                      ),
                    )}
                  {capture(
                    "temperature_and_dips",
                    "Temperature and chamber dips",
                  )}
                </>
              )}
              <p className="fine-print">
                Keep the tanker sealed until the owner approves the posted
                audit.
              </p>
            </>
          )}
          {kind === "close_shift" && (
            <>
              {context.shift ? (
                <p className="offline-shift-context">
                  {context.shift.name} · Due {date(context.shift.due_at)} PKT
                </p>
              ) : (
                <p className="notice warning">
                  No open shift was saved on this device. Connect and refresh
                  the workspace.
                </p>
              )}
              {context.nozzles.map((n) => (
                <fieldset key={n.id} className="offline-reading-group">
                  <legend>
                    {n.name} · {fuelGradeLabel(n.grade)}
                  </legend>
                  <label>
                    Closing totalizer (L)
                    <input
                      name={`closing_${n.id}`}
                      type="number"
                      inputMode="decimal"
                      min={n.totalizer}
                      step=".01"
                      required
                    />
                  </label>
                  <label>
                    Testing / returned litres
                    <input
                      name={`testing_${n.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step=".01"
                      defaultValue="0"
                      required
                    />
                  </label>
                  {capture(`nozzle_${n.id}`, `${n.name} totalizer`)}
                </fieldset>
              ))}
              {context.tanks.map((t) => (
                <fieldset key={t.id} className="offline-reading-group">
                  <legend>
                    {t.name} · {fuelGradeLabel(t.grade)}
                  </legend>
                  <label>
                    Closing tank dip (mm)
                    <input
                      name={`tank_${t.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="20000"
                      step=".1"
                      required
                    />
                  </label>
                  {capture(`tank_${t.id}`, `${t.name} dip`)}
                </fieldset>
              ))}
              <div className="form-grid">
                <label>
                  Cash collected (PKR)
                  <input
                    name="cash"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step=".01"
                    required
                  />
                </label>
                <label>
                  POS collected (PKR)
                  <input
                    name="pos"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step=".01"
                    required
                    defaultValue="0"
                    onChange={(e) => setPos(Number(e.target.value))}
                  />
                </label>
              </div>
              {pos > 0 && capture("pos_receipt", "POS receipt")}
              <label className="checkbox-label">
                <input type="checkbox" required /> I confirm these are the
                actual readings and funds handed over.
              </label>
              <p className="fine-print">
                The original shift must still be open when this is posted. Late
                closures are flagged for the owner. Earlier pending credit fills
                must be resolved before closing.
              </p>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button
            className="full-width"
            type="submit"
            disabled={
              busy ||
              encodingPhotos > 0 ||
              ((kind === "parchi" || kind === "close_shift") && !shiftReady) ||
              (kind === "submit_delivery" &&
                (!selectedDelivery || !dipsUnlocked))
            }
          >
            <Plus size={17} />
            {busy
              ? "Encrypting…"
              : encodingPhotos > 0
                ? "Preparing photo…"
                : task
                  ? "Save record"
                  : "Save encrypted draft"}
          </Button>
          <p className="fine-print">
            Photos and readings stay encrypted on this device until a verified
            online submission succeeds.
          </p>
        </form>
      )}
    </section>
  );
}

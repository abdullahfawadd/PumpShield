"use client";
import { useClock } from "@/lib/use-clock";
import { useRef, useState } from "react";
import type { Dashboard } from "@/lib/types";
import { field } from "@/lib/field-api";
import { parseVehicleCredential } from "@/lib/vehicle-credential";
import { parchiNozzles } from "./parchi-nozzles";
import { fuelGradeLabel } from "@/lib/fuel-grades";
import { number } from "@/lib/utils";
import { ActionForm, Field } from "./forms";
import { QrScan } from "./qr-scan";
import { Button } from "./ui/button";
import { CameraCapture } from "./camera";
import { Truck, QrCode, LockKeyhole } from "./icons";
import { isNetworkFailure, useWorkspaceOffline } from "./workspace-offline";
type VehicleMatch = {
  registration: string;
  account: string;
  grade: string;
  max_liters: number;
};
export function ParchiForm({
  data,
  stationId,
  nozzles,
  onDone,
}: {
  data: Dashboard;
  stationId: string;
  nozzles: Dashboard["nozzles"];
  onDone: () => void;
}) {
  const offline = useWorkspaceOffline();
  const disconnected = offline?.online === false;
  const now = useClock();
  const [evidence, setEvidence] = useState("");
  const [token, setToken] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [match, setMatch] = useState<VehicleMatch | null>(null);
  const [checkedToken, setCheckedToken] = useState("");
  const [draftToken, setDraftToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nozzle, setNozzle] = useState("");
  const [fillKey, setFillKey] = useState(0);
  const currentFill = useRef(0);
  const lookup = useRef(0);
  function resetFill() {
    currentFill.current++;
    setFillKey(currentFill.current);
    setRequestId(crypto.randomUUID());
    setEvidence("");
    setNozzle("");
  }
  const passInput = useRef<HTMLInputElement>(null);
  const confirmPlate = useRef<HTMLInputElement>(null);
  function changePass(value: string) {
    if (savingRef.current) return;
    lookup.current++;
    setBusy(false);
    setError("");
    setMatch(null);
    setCheckedToken("");
    if (draftToken || match) resetFill();
    setDraftToken("");
    setToken(value);
  }
  async function verify(value = token) {
    if (savingRef.current) return;
    const request = ++lookup.current;
    setError("");
    setMatch(null);
    setBusy(true);
    try {
      const parsed = parseVehicleCredential(value);
      if (draftToken && parsed !== draftToken) resetFill();
      setToken(parsed);
      if (disconnected) {
        setDraftToken(parsed);
        return;
      }
      const result = await field<VehicleMatch>("vehicle_lookup", {
        station_id: stationId,
        token: parsed,
      });
      if (request !== lookup.current) return;
      setMatch(result);
      requestAnimationFrame(() => confirmPlate.current?.focus());
      setCheckedToken(parsed);
    } catch (e) {
      if (request !== lookup.current) return;
      if (offline && isNetworkFailure(e)) {
        setDraftToken(parseVehicleCredential(value));
        offline.noteNetworkFailure();
      } else
        setError(e instanceof Error ? e.message : "Unable to verify vehicle");
    } finally {
      if (request === lookup.current) setBusy(false);
    }
  }
  const shift = data.shifts.find(
    (s) => s.station_id === stationId && s.status === "open",
  );
  if (
    !shift ||
    Date.parse(shift.due_at) <=
      now + (offline?.context?.device_clock_offset_ms || 0)
  )
    return (
      <div role="status" className="notice warning">
        <div>
          <strong>
            {shift
              ? "Close the overdue shift first"
              : "Open a shift before dispensing on credit"}
          </strong>
          <p>
            A current shift is required to verify the allowance and record a
            fill. Submit the previous readings before opening the next shift.
          </p>
          <a href={`/app?view=shifts&station=${stationId}`}>Go to shifts</a>
        </div>
      </div>
    );
  const valid = !!match && token === checkedToken;
  const draftReady = !!draftToken && token === draftToken && !valid;
  const canEnterFill = valid || (disconnected && draftReady);
  const eligibleNozzles = parchiNozzles(
    nozzles,
    data.tanks,
    stationId,
    valid ? match : null,
    draftReady,
  );
  const nozzleAllowed = eligibleNozzles.some(
    (option) => option.value === nozzle,
  );
  const mismatch = !!nozzle && !nozzleAllowed;
  return (
    <div className="parchi-flow">
      {disconnected && (
        <p className="notice warning" role="status">
          Offline draft only. Follow your station’s manual approval procedure.
          Credit and fuel grade will be checked on sync.
        </p>
      )}
      {!valid && !draftReady && (
        <>
          <div className="parchi-explainer">
            <QrCode size={30} aria-hidden="true" />
            <div>
              <h3>Use the owner-issued fuel pass</h3>
              <details className="pass-help">
                <summary>Which QR should I scan?</summary>
                <p>
                  Scan the printed vehicle pass or the driver’s saved copy. A
                  payment QR sends money. A receipt QR identifies a previous
                  transaction. Neither can authorize fuel.
                </p>
              </details>
            </div>
          </div>
          {!saving && (
            <QrScan
              onRead={(value) => {
                void verify(value);
              }}
            />
          )}
          <div className="pass-manual">
            <label>
              Vehicle pass code
              <input
                ref={passInput}
                disabled={saving}
                aria-label="Vehicle pass code"
                aria-invalid={!!error}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && token && !busy) {
                    event.preventDefault();
                    void verify();
                  }
                }}
                value={token}
                onChange={(e) => changePass(e.target.value)}
                placeholder="Scan a pass or enter its code"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || saving || !token.trim()}
              onClick={() => void verify()}
            >
              {busy
                ? "Checking…"
                : disconnected
                  ? "Use for draft"
                  : "Check vehicle"}
            </Button>
          </div>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {draftReady && (
        <div role="status">
          <p>
            {disconnected
              ? "Pass code entered. Vehicle unverified."
              : "Back online. Check the vehicle to resume this fill."}
          </p>
          {!disconnected && (
            <Button
              type="button"
              disabled={busy || saving}
              onClick={() => void verify()}
            >
              {busy ? "Checking…" : "Check vehicle"}
            </Button>
          )}
        </div>
      )}
      {valid && (
        <>
          <div className="matched-vehicle" role="status">
            <span className="matched-truck">
              <Truck size={30} />
            </span>
            <div>
              <small>Vehicle matched</small>
              <h3>{match.registration}</h3>
              <p>{match.account}</p>
            </div>
            <div>
              <strong>{fuelGradeLabel(match.grade)}</strong>
              <small>Up to {number(match.max_liters, 3)} L per fill</small>
            </div>
          </div>
        </>
      )}
      {(valid || draftReady) && (
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={saving || busy}
            onClick={() => {
              changePass("");
              requestAnimationFrame(() => passInput.current?.focus());
            }}
          >
            Use a different pass
          </Button>
          <p className="fine-print">
            Changing passes clears this unsaved fill and its photo.
          </p>
        </>
      )}
      {canEnterFill && !eligibleNozzles.length && (
        <p role="alert" className="form-error">
          {valid
            ? "No nozzle matches this fuel grade."
            : "No mapped nozzle is available offline."}{" "}
          Ask the owner to check the tank mapping.
        </p>
      )}
      <div hidden={!canEnterFill} className="fill-entry">
        <ActionForm
          key={fillKey}
          onBusyChange={(active) => {
            savingRef.current = active;
            setSaving(active);
          }}
          disabled={busy || !canEnterFill || !nozzleAllowed || !token.trim()}
          op="parchi"
          base={{
            station_id: stationId,
            request_id: requestId,
            shift_id: shift.id,
          }}
          onDone={onDone}
          submit="Verify credit & record fuel fill"
          transform={(f) => {
            if (!canEnterFill)
              throw new Error("Check the vehicle fuel pass first.");
            if (!nozzleAllowed || f.get("nozzle_id") !== nozzle)
              throw new Error("Select the dispensing nozzle for this vehicle.");
            if (!evidence)
              throw new Error("Capture the final nozzle reading first.");
            return {
              ...Object.fromEntries(f),
              token: valid ? checkedToken : parseVehicleCredential(token),
              evidence_id: evidence,
            };
          }}
        >
          <fieldset
            disabled={
              !canEnterFill || busy || saving || !eligibleNozzles.length
            }
            className="parchi-fields"
          >
            {valid && (
              <label className="checkbox-label">
                <input ref={confirmPlate} type="checkbox" required />
                <span>
                  The number plate matches <strong>{match.registration}</strong>{" "}
                  and the vehicle uses {fuelGradeLabel(match.grade)}.
                </span>
              </label>
            )}
            <label>
              Dispensing nozzle
              <select
                name="nozzle_id"
                required
                value={nozzle}
                aria-invalid={mismatch}
                onChange={(event) => {
                  const next = event.target.value;
                  if (nozzle && next !== nozzle) {
                    const volume =
                      event.currentTarget.form?.querySelector<HTMLInputElement>(
                        'input[name="liters"]',
                      )?.value;
                    if (
                      (volume || evidence) &&
                      !window.confirm(
                        "Change dispensing nozzle? This clears the unsaved litres and photo for the previous nozzle. You will need to enter them again.",
                      )
                    )
                      return;
                    resetFill();
                  }
                  setNozzle(next);
                }}
              >
                <option value="" disabled>
                  Select dispensing nozzle
                </option>
                {mismatch && (
                  <option value={nozzle} disabled>
                    Previous nozzle unavailable
                  </option>
                )}
                {eligibleNozzles.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {mismatch && (
              <p role="alert" className="form-error">
                The previous nozzle is ineligible. Check the vehicle and fuel
                grade before choosing another nozzle.
              </p>
            )}
            <fieldset disabled={!nozzleAllowed} className="parchi-fields">
              <Field
                label="Litres dispensed"
                name="liters"
                type="number"
                min={0.01}
                max={valid ? match.max_liters : undefined}
              />
              <CameraCapture
                stationId={stationId}
                stationName={
                  data.stations.find((station) => station.id === stationId)
                    ?.name
                }
                workspaceId={data.member!.workspace_id}
                value={evidence}
                onCapture={(id) => {
                  if (fillKey === currentFill.current) setEvidence(id);
                }}
                queueField
                label="Capture final nozzle reading"
              />
            </fieldset>
          </fieldset>
          {!disconnected && (
            <div className="parchi-assurance">
              <LockKeyhole size={17} />
              <p>
                PumpShield verifies available credit, fuel grade and the open
                shift when you submit.
              </p>
            </div>
          )}
        </ActionForm>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  dispatchFileKinds,
  MAX_DISPATCH_FILE_BYTES,
  pakistaniMobile,
} from "@/lib/dispatch-manifest";
import type { Delivery } from "@/lib/types";
import { number } from "@/lib/utils";
import { Field } from "./forms";
import { Button } from "./ui/button";

function ProofFile({
  name,
  label,
  required = false,
  photoOnly = false,
}: {
  name: string;
  label: string;
  required?: boolean;
  photoOnly?: boolean;
}) {
  const [preview, setPreview] = useState("");
  const [cameraSelected, setCameraSelected] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <div className="dispatch-proof-input">
      <label>
        {label}
        <input
          ref={upload}
          type="file"
          name={`proof_${name}`}
          required={required && !cameraSelected}
          accept={photoOnly ? "image/*" : "image/*,application/pdf,.pdf"}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (!file && cameraSelected) return;
            if (camera.current) camera.current.value = "";
            setCameraSelected(false);
            setPreview(
              file?.type.startsWith("image/") ? URL.createObjectURL(file) : "",
            );
          }}
        />
      </label>
      <input
        ref={camera}
        type="file"
        name={`camera_${name}`}
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (!file) return;
          if (upload.current) upload.current.value = "";
          setCameraSelected(true);
          setPreview(URL.createObjectURL(file));
        }}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        aria-label={`Take photo: ${label}`}
        onClick={() => camera.current?.click()}
      >
        Take photo
      </Button>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- Local file thumbnail.
        <img src={preview} alt="Selected proof preview" />
      )}
    </div>
  );
}

export function DispatchManifestFields() {
  const [mode, setMode] = useState<"PROOF_DIP_MM" | "DEPOT_SLIP_PHOTO">(
    "PROOF_DIP_MM",
  );
  return (
    <fieldset className="manifest-section">
      <legend>Dispatch manifest & gantry proof</legend>
      <div className="form-grid">
        <Field
          label="Delivery challan (DC) number"
          name="delivery_challan_no"
          maxLength={64}
          placeholder="DC-LHR-2026-4410"
        />
        <Field
          label="Gantry density (kg/L) · optional"
          name="gantry_density"
          type="number"
          min={0.72}
          max={0.86}
          step={0.001}
          required={false}
        />
      </div>
      <ProofFile name="gantry" label="Gantry slip · PDF or photo, optional" />
      <div
        className="manifest-choice"
        role="group"
        aria-label="Depot dip proof"
      >
        <Button
          type="button"
          variant={mode === "PROOF_DIP_MM" ? "default" : "secondary"}
          aria-pressed={mode === "PROOF_DIP_MM"}
          onClick={() => setMode("PROOF_DIP_MM")}
        >
          Enter proof dip
        </Button>
        <Button
          type="button"
          variant={mode === "DEPOT_SLIP_PHOTO" ? "default" : "secondary"}
          aria-pressed={mode === "DEPOT_SLIP_PHOTO"}
          onClick={() => setMode("DEPOT_SLIP_PHOTO")}
        >
          Upload depot dip slip
        </Button>
      </div>
      <input type="hidden" name="dispatch_dip_type" value={mode} />
      <fieldset
        className="proof-method"
        hidden={mode !== "PROOF_DIP_MM"}
        disabled={mode !== "PROOF_DIP_MM"}
      >
        <Field
          label="Gantry proof dip (mm)"
          name="gantry_proof_dip_mm"
          type="number"
          min={0}
        />
      </fieldset>
      <fieldset
        className="proof-method"
        hidden={mode !== "DEPOT_SLIP_PHOTO"}
        disabled={mode !== "DEPOT_SLIP_PHOTO"}
      >
        <ProofFile
          name="depot"
          label="Depot dip slip · PDF or photo"
          required
        />
      </fieldset>
      <h3>Seal records</h3>
      <div className="form-grid">
        <Field
          label="Top manhole seal serials"
          name="top_manhole_seals"
          maxLength={500}
          placeholder="PSO-8841, PSO-8842"
        />
        <Field
          label="Bottom valve seal serials"
          name="bottom_valve_seals"
          maxLength={500}
          placeholder="PSO-8843, PSO-8844"
        />
      </div>
      <ProofFile
        name="seals"
        label="Dispatch seal photo · optional"
        photoOnly
      />
      <h3>Driver details</h3>
      <div className="form-grid">
        <Field
          label="Driver name · optional"
          name="driver_name"
          maxLength={100}
          required={false}
        />
        <Field
          label="Driver WhatsApp · optional"
          name="driver_phone"
          type="tel"
          maxLength={24}
          required={false}
          placeholder="0300 1234567"
        />
      </div>
      <p className="fine-print">
        Proof files may total up to 4 MB after photo compression. The manifest
        locks when you create the dispatch.
      </p>
    </fieldset>
  );
}

export function dispatchManifest(form: FormData) {
  const optional = (key: string) => String(form.get(key) ?? "").trim() || null;
  return {
    delivery_challan_no: optional("delivery_challan_no"),
    gantry_density: optional("gantry_density"),
    dispatch_dip_type: form.get("dispatch_dip_type"),
    gantry_proof_dip_mm: optional("gantry_proof_dip_mm"),
    top_manhole_seals: optional("top_manhole_seals"),
    bottom_valve_seals: optional("bottom_valve_seals"),
    driver_name: optional("driver_name"),
    driver_phone: pakistaniMobile(String(form.get("driver_phone") ?? "")),
    files: Object.fromEntries(
      dispatchFileKinds.map((key) => {
        const photo = form.get(`camera_${key}`);
        return [
          key,
          photo instanceof File && photo.size
            ? photo
            : form.get(`proof_${key}`),
        ];
      }),
    ),
  };
}

async function compressPhoto(file: File) {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return file;
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(
      "This image could not be opened. Choose a JPEG, PNG or PDF.",
    );
  });
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare this photo.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("Could not compress this photo.")),
        "image/jpeg",
        0.86,
      ),
    );
  } finally {
    bitmap.close();
  }
}

export async function submitDispatch(values: Record<string, unknown>) {
  const { files, ...payload } = values;
  const form = new FormData();
  form.set("payload", JSON.stringify(payload));
  let bytes = 0;
  for (const kind of dispatchFileKinds) {
    const file = (files as Record<string, unknown>)[kind];
    if (!(file instanceof File) || !file.size) continue;
    const ready = await compressPhoto(file);
    bytes += ready.size;
    if (bytes > MAX_DISPATCH_FILE_BYTES)
      throw new Error("Proof files must total 4 MB or less.");
    form.set(
      kind,
      ready,
      ready.type === "image/jpeg" ? `${kind}.jpg` : file.name,
    );
  }
  const response = await fetch("/api/dispatch-proofs", {
    method: "POST",
    body: form,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      result?.error ||
        "Could not create dispatch. Check your connection and try again.",
    );
}

export function DispatchManifestSummary({
  delivery: d,
}: {
  delivery: Delivery;
}) {
  if (!d.delivery_challan_no) return null;
  const fileHref = (kind: string) =>
    `/api/dispatch-proofs?id=${d.id}&kind=${kind}`;
  return (
    <section className="manifest-summary" aria-label="Dispatch manifest">
      <dl>
        <div>
          <dt>Delivery challan</dt>
          <dd>{d.delivery_challan_no}</dd>
        </div>
        {d.gantry_density != null && (
          <div>
            <dt>Gantry density</dt>
            <dd>{number(Number(d.gantry_density), 4)} kg/L</dd>
          </div>
        )}
        {d.gantry_proof_dip_mm != null && (
          <div>
            <dt>Gantry proof dip</dt>
            <dd>{number(Number(d.gantry_proof_dip_mm), 2)} mm</dd>
          </div>
        )}
        <div>
          <dt>Top manhole seals</dt>
          <dd>{d.top_manhole_seals}</dd>
        </div>
        <div>
          <dt>Bottom valve seals</dt>
          <dd>{d.bottom_valve_seals}</dd>
        </div>
      </dl>
      <div className="manifest-links">
        {d.gantry_slip_url && (
          <a download href={fileHref("gantry")}>
            Download gantry slip
          </a>
        )}
        {d.depot_dip_slip_url && (
          <a
            href={`${fileHref("depot")}&view=1`}
            target="_blank"
            rel="noreferrer"
          >
            View depot dip slip
          </a>
        )}
        {d.dispatch_seal_photo_url && (
          <a download href={fileHref("seals")}>
            Download dispatch seal photo
          </a>
        )}
      </div>
    </section>
  );
}

"use client";
import { StationDiagram } from "./station-diagram";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Copy,
  MapPin,
  Radio,
  ShieldCheck,
  Square,
  ArrowUpRight,
} from "./icons";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Brand } from "./brand";
import { LocationPicker } from "./location-picker";
import type { Station } from "@/lib/types";
import type { Geo } from "@/lib/geo";
import { date } from "@/lib/utils";
import { useWorkspaceAppearance } from "@/lib/workspace-appearance";
const FieldMap = dynamic(() => import("./field-map"), { ssr: false });
async function track(
  op: string,
  p: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const r = await fetch("/api/tracking", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, p }),
    signal,
    cache: "no-store",
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Unable to update tracking");
  return data;
}
type Report = Geo & {
  accuracy: number;
  received_at: string;
  review_stop: boolean;
  heading?: number | null;
  speed_ms?: number | null;
};
type Session = {
  id: string;
  revoked: boolean;
  expires_at: string;
  opened_at: string | null;
  depot_lat: number | null;
  depot_lon: number | null;
  station_lat: number | null;
  station_lon: number | null;
};
function locationPoint(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
) {
  return latitude != null && longitude != null
    ? { latitude: Number(latitude), longitude: Number(longitude) }
    : null;
}
type TrackingData = { session: Session | null; reports: Report[] };
type TrackingProps = {
  deliveryId: string;
  deliveryReference?: string;
  dispatched: boolean;
  station?: Station;
};

export function ContractorTracking(props: TrackingProps) {
  return <DeliveryTracking key={props.deliveryId} {...props} />;
}

function DeliveryTracking({
  deliveryId,
  deliveryReference,
  dispatched,
  station,
}: TrackingProps) {
  const [data, setData] = useState<TrackingData | null>(null);
  const [setup, setSetup] = useState(false);
  const [shared, setShared] = useState<{ session: string; url: string } | null>(
    null,
  );
  const [readError, setReadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [destination, setDestination] = useState<Geo | null>(
    station?.latitude != null && station.longitude != null
      ? {
          latitude: Number(station.latitude),
          longitude: Number(station.longitude),
        }
      : null,
  );
  const [depot, setDepot] = useState<Geo | null>(null);
  const [choosing, setChoosing] = useState<"station" | "depot">("station");
  const readVersion = useRef(0);
  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      const version = ++readVersion.current;
      try {
        const result = await track("read", { delivery_id: deliveryId }, signal);
        if (!signal?.aborted && version === readVersion.current) {
          setData(result);
          setNow(Date.now());
          setReadError("");
          return result as TrackingData;
        }
      } catch (e) {
        if (
          version === readVersion.current &&
          e instanceof Error &&
          e.name !== "AbortError"
        )
          setReadError(e.message);
      }
    },
    [deliveryId],
  );
  useEffect(() => {
    const c = new AbortController();
    const first = setTimeout(() => void refresh(c.signal), 0);
    const timer = setInterval(() => {
      setNow(Date.now());
      if (!document.hidden) void refresh(c.signal);
    }, 8000);
    return () => {
      c.abort();
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);
  const latest = data?.reports.at(-1);
  const stale = !!latest && now - Date.parse(latest.received_at) > 90000;
  const session = data?.session;
  const activeSession =
    dispatched &&
    !!session &&
    !session.revoked &&
    Date.parse(session.expires_at) > now;
  const link =
    activeSession && !readError && shared?.session === session.id
      ? shared.url
      : "";
  const stationPoint =
    locationPoint(session?.station_lat, session?.station_lon) ?? destination;
  const depotPoint =
    locationPoint(session?.depot_lat, session?.depot_lon) ?? depot;
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!destination || !depot) {
      setError(
        "Choose both the receiving station and loading depot on the map.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const form = new FormData(e.currentTarget);
      const result = await track(activeSession ? "configure" : "create", {
        delivery_id: deliveryId,
        depot_lat: depot.latitude,
        depot_lon: depot.longitude,
        station_lat: destination.latitude,
        station_lon: destination.longitude,
        radius_m: 500,
        save_station: form.get("save_station") === "on",
      });
      setSetup(false);
      const updated = await refresh();
      if (result.token && updated?.session)
        setShared({
          session: updated.session.id,
          url: `${location.origin}/track/${result.token}`,
        });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create link");
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Driver link copied");
    } catch {
      setError("Copy the link from the field below.");
    }
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({
          title: "PumpShield delivery tracking",
          text: "Open this secure delivery link and tap Start Trip. Keep it open during the trip.",
          url: link,
        });
      else await copy();
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError")
        setError(
          "Sharing was unavailable. Use the WhatsApp, SMS, or copy buttons.",
        );
    }
  }
  const shareText = `PumpShield delivery tracking: ${link}\nOpen the link, allow location, and tap Start Trip. Keep the page open during the trip.`;
  return (
    <section className="tracking-experience">
      <header className="tracking-title">
        <h3>Delivery tracking</h3>
        <span
          role="status"
          className={`tracking-state ${stale ? "stale" : latest ? "live" : "waiting"}`}
        >
          <i />
          {!dispatched
            ? "Trip closed"
            : readError
              ? "Update unavailable"
              : !data
                ? "Checking link…"
                : !session
                  ? "No driver link"
                  : !activeSession
                    ? "Link expired or revoked"
                    : stale
                      ? "Signal stale"
                      : latest?.review_stop
                        ? "Red-zone stop alert"
                        : latest
                          ? "Recent GPS report"
                          : session?.opened_at
                            ? "Waiting for a GPS report"
                            : "Link not opened"}
        </span>
      </header>
      {!setup && (
        <FieldMap
          points={data?.reports}
          station={stationPoint}
          depot={depotPoint}
        />
      )}
      {activeSession && !setup && (!stationPoint || !depotPoint) && (
        <p className="fine-print">
          Set the depot and station pins to enable stop alerts.
        </p>
      )}
      {(error || readError) && (
        <p role="alert" className="form-error">
          {error || readError}
        </p>
      )}
      {latest && !setup && (
        <>
          <dl className="tracking-signal-details">
            <div>
              <dt>Last report · PKT</dt>
              <dd>{date(latest.received_at)}</dd>
            </div>
            <div>
              <dt>Accuracy</dt>
              <dd>±{Math.round(latest.accuracy)} m</dd>
            </div>
            {latest.speed_ms != null && (
              <div>
                <dt>Reported speed</dt>
                <dd>{Math.max(0, Math.round(latest.speed_ms * 3.6))} km/h</dd>
              </div>
            )}
          </dl>
          <details className="tracking-signal-more">
            <summary>Reported coordinates</summary>
            <p>
              {latest.latitude.toFixed(5)}, {latest.longitude.toFixed(5)} ·{" "}
              {data?.reports.length} recent reports
            </p>
          </details>
        </>
      )}
      {dispatched && stale && (
        <div className="notice warning">
          The phone’s location is stale. The marker stays at the last report; no
          movement is predicted.
        </div>
      )}
      {latest?.review_stop && !stale && (
        <div className="notice warning">
          An extended stop outside configured geofences needs a check with the
          driver. Location data alone does not establish theft.
        </div>
      )}
      {dispatched && data && !latest && !setup && (
        <p className="fine-print">
          {activeSession
            ? "Waiting for the driver to open the link and consent to sharing."
            : "Create an expiring link and send it to the driver. No truck hardware or app installation is needed."}
        </p>
      )}
      {link && session && !setup && (
        <div className="tracking-share">
          <label>
            Private driver link
            <input
              readOnly
              value={link}
              aria-label="Driver tracking link"
              onFocus={(e) => e.target.select()}
            />
          </label>
          <div>
            <Button type="button" onClick={() => void share()}>
              <ArrowUpRight size={16} />
              Share link
            </Button>
            <a
              className="button button-secondary"
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
            <a
              className="button button-secondary"
              href={`sms:?body=${encodeURIComponent(shareText)}`}
            >
              SMS
            </a>
            <Button type="button" variant="ghost" onClick={() => void copy()}>
              <Copy size={16} />
              Copy
            </Button>
          </div>
          <p>
            Share only with the driver. WhatsApp and SMS open a draft for you to
            send. This link expires {date(session.expires_at)} PKT or when the
            arrival audit is submitted, whichever comes first.
          </p>
        </div>
      )}
      {dispatched && data && !setup && (
        <div className="manifest-choice">
          {activeSession && !readError && !link && (
            <Button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const result = await track("share", {
                    delivery_id: deliveryId,
                  });
                  setShared({
                    session: session.id,
                    url: `${location.origin}/track/${result.token}`,
                  });
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Unable to read the link",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Get link to share
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !!readError}
            onClick={() => {
              setError("");
              setDepot(depotPoint);
              setDestination(stationPoint);
              setChoosing("station");
              setSetup(true);
            }}
          >
            <MapPin size={16} />
            {activeSession ? "Set depot & station pins" : "Create driver link"}
          </Button>
        </div>
      )}
      {setup && (
        <form className="tracking-setup" onSubmit={create}>
          <div
            className="map-location-tabs"
            role="group"
            aria-label="Tracking locations"
          >
            <button
              type="button"
              aria-pressed={choosing === "station"}
              onClick={() => setChoosing("station")}
            >
              1 · Receiving station {destination ? "✓" : ""}
            </button>
            <button
              type="button"
              aria-pressed={choosing === "depot"}
              onClick={() => setChoosing("depot")}
            >
              2 · Loading depot {depot ? "✓" : ""}
            </button>
          </div>
          <LocationPicker
            key={choosing}
            label={
              choosing === "station"
                ? "Receiving petrol station"
                : "Loading depot"
            }
            value={choosing === "station" ? destination : depot}
            onChange={choosing === "station" ? setDestination : setDepot}
          />
          {choosing === "station" && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setChoosing("depot")}
            >
              Next: place the loading depot <ArrowUpRight size={15} />
            </Button>
          )}
          <p className="fine-print">
            Stop alerts exclude the 500 m zone around each pin.
          </p>
          <label className="inline-check">
            <input type="checkbox" name="save_station" defaultChecked />
            Save this receiving pin as the station’s default location
          </label>
          <div className="form-actions">
            <Button
              disabled={
                !destination || !depot || busy || !!readError || !dispatched
              }
            >
              {busy
                ? "Saving…"
                : activeSession
                  ? "Save pins"
                  : "Create private driver link"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setError("");
                setSetup(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {activeSession && !setup && (
        <button
          className="text-link text-danger"
          type="button"
          disabled={busy}
          onClick={async () => {
            if (
              !window.confirm(
                `Revoke the driver link for ${deliveryReference || deliveryId}? This permanently stops reports through this link. To resume sharing you must send a new link.`,
              )
            )
              return;
            setBusy(true);
            setError("");
            try {
              await track("revoke", { delivery_id: deliveryId });
              setShared(null);
              toast.success("Driver link revoked");
              await refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Unable to revoke");
            } finally {
              setBusy(false);
            }
          }}
        >
          Revoke driver link
        </button>
      )}
      <p className="tracking-provenance">
        Truck animation connects received GPS reports. The trail is not a
        calculated road route. Location sharing depends on phone permission and
        an open browser.
      </p>
    </section>
  );
}
type GateInfo = {
  vehicle: string;
  depot: string;
  station: string;
  expires_at: string;
};
export function DriverGate({ token }: { token: string }) {
  const appearance = useWorkspaceAppearance();
  const [info, setInfo] = useState<GateInfo | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  useEffect(() => {
    let cancelled = false;
    void track("status", { token })
      .then((data) => {
        if (!cancelled) setInfo(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);
  useEffect(() => {
    if (!active) return;
    const request = new AbortController();
    let fix: GeolocationPosition | undefined;
    let sentAt = 0;
    let sending = false;
    const send = async () => {
      const p = fix;
      const now = Date.now();
      if (!p || now - p.timestamp > 45_000 || now - sentAt < 45_000 || sending)
        return;
      sending = true;
      sentAt = now;
      try {
        const result = await track(
          "ping",
          {
            token,
            lat: p.coords.latitude,
            lng: p.coords.longitude,
            accuracy: p.coords.accuracy,
            heading: p.coords.heading,
            speed_kmh: p.coords.speed == null ? null : p.coords.speed * 3.6,
            recorded_at: new Date(p.timestamp).toISOString(),
          },
          request.signal,
        );
        if (request.signal.aborted) return;
        if (result.received_at) {
          setLast(result.received_at);
        }
        setError("");
      } catch (error) {
        if (request.signal.aborted) return;
        const message =
          error instanceof Error
            ? error.message
            : "Connection lost. Keep this page open to retry.";
        if (/expired driver link|no longer accepts location/.test(message)) {
          setInfo(null);
          setActive(false);
        }
        setError(message);
      } finally {
        sending = false;
      }
    };
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        fix = position;
        void send();
      },
      (error) => {
        setError(
          error.code === 1
            ? "Location permission was denied. Enable location in your browser to share."
            : "Waiting for a reliable GPS fix. Check location and network coverage.",
        );
        if (error.code === 1) setActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 25_000 },
    );
    const timer = window.setInterval(() => void send(), 5_000);
    return () => {
      request.abort();
      window.clearInterval(timer);
      navigator.geolocation.clearWatch(watch);
    };
  }, [active, token]);
  function start() {
    setError("");
    if (!navigator.geolocation) {
      setError("Location is unavailable in this browser.");
      return;
    }
    setActive(true);
  }
  return (
    <main id="main" className="driver-page" data-workspace-theme={appearance}>
      <Brand />
      <div className="driver-card driver-card-modern">
        <StationDiagram kind="delivery" />
        <span className="eyebrow">Private delivery link</span>
        <h1>{info?.vehicle || "Your delivery link"}</h1>
        {!info && !error && <p role="status">Checking this delivery link…</p>}
        {info && (
          <p>
            {info.depot} → {info.station}
          </p>
        )}
        <div className="driver-consent">
          <ShieldCheck size={22} />
          <p>
            With your permission, this phone sends its location to the receiving
            station about every 45 seconds. Sharing stops when you end the trip,
            close this page, or the station submits the arrival audit.
          </p>
        </div>
        <p className="muted">
          Keep this page open and the phone charged. Browser background tracking
          is not guaranteed.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {info && (
          <Button
            className="full-width"
            onClick={active ? () => setActive(false) : start}
          >
            {active ? <Square size={17} /> : <Radio size={17} />}
            {active ? (
              "Stop sharing location"
            ) : (
              <>
                Start Trip{" "}
                <span lang="ur" dir="rtl">
                  سفر شروع کریں
                </span>
              </>
            )}
          </Button>
        )}
        <p className="fine-print" role="status">
          {active &&
            !last &&
            !error &&
            "Waiting for the first location report…"}
          {last && `Last report received ${date(last)} PKT`}
        </p>
        {info && (
          <p className="fine-print">
            Private link expires {date(info.expires_at)} PKT
          </p>
        )}
      </div>
    </main>
  );
}

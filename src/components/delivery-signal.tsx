import type { Delivery } from "@/lib/types";
import { ArrowUpRight, Radio } from "./icons";

const labels = {
  waiting: "Link not opened",
  live: "Live GPS active",
  stale: "Awaiting fresh GPS",
  stop: "Red-zone stop alert",
  expired: "Tracking link inactive",
};

export function DeliverySignal({
  delivery,
  onTrack,
  expanded,
}: {
  delivery: Delivery;
  onTrack: () => void;
  expanded?: boolean;
}) {
  if (delivery.status !== "dispatched") return null;
  const status = delivery.tracking_state;
  const coordinates =
    delivery.tracking_latitude != null && delivery.tracking_longitude != null
      ? `${delivery.tracking_latitude},${delivery.tracking_longitude}`
      : null;
  return (
    <div className="delivery-signal">
      <span className="delivery-signal-status" data-state={status}>
        <Radio size={15} aria-hidden="true" />
        <span>{status ? labels[status] : "Tracking link not set up"}</span>
      </span>
      <div className="delivery-signal-actions">
        {delivery.tracking_shareable ? (
          <a
            href={`/api/tracking/share/${delivery.id}`}
            target="_blank"
            rel="noreferrer"
          >
            Send on WhatsApp <ArrowUpRight size={13} />
          </a>
        ) : null}
        <button type="button" onClick={onTrack} aria-expanded={expanded}>
          {expanded
            ? "Close tracking"
            : status === "expired"
              ? "Set up a new link"
              : delivery.tracking_shareable
                ? "Tracking map"
                : "Set up tracking"}
        </button>
        {status === "stop" && coordinates && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}`}
            target="_blank"
            rel="noreferrer"
          >
            Open stop pin <ArrowUpRight size={13} />
          </a>
        )}
      </div>
    </div>
  );
}

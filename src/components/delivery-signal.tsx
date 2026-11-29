import { Badge } from "@astryxdesign/core/Badge";
import type { Delivery } from "@/lib/types";
import { ArrowUpRight, Radio } from "./icons";

const labels = {
  waiting: "Link not opened",
  live: "Live GPS active",
  stale: "Awaiting fresh GPS",
  stop: "Red-zone stop alert",
  expired: "Link expired or revoked",
};

export function DeliverySignal({
  delivery,
  onTrack,
}: {
  delivery: Delivery;
  onTrack: () => void;
}) {
  if (delivery.status !== "dispatched") return null;
  const status = delivery.tracking_state;
  const coordinates =
    delivery.tracking_latitude != null && delivery.tracking_longitude != null
      ? `${delivery.tracking_latitude},${delivery.tracking_longitude}`
      : null;
  return (
    <div className="delivery-signal">
      <Badge
        className="delivery-signal-status"
        variant={
          status === "stop"
            ? "error"
            : status === "live"
              ? "success"
              : "neutral"
        }
        icon={<Radio size={15} aria-hidden="true" />}
        label={status ? labels[status] : "Tracking link not set up"}
      />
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
        <button type="button" onClick={onTrack}>
          {delivery.tracking_shareable ? "Tracking map" : "Set up tracking"}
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

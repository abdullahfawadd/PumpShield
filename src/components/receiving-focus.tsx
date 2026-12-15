"use client";
import { StationDiagram } from "./station-diagram";

import { useState } from "react";

import type { Delivery, Station } from "@/lib/types";
import { deliveryStageLabel } from "@/lib/delivery-stages";
import { number } from "@/lib/utils";
import { ArrowRight, MapPin } from "./icons";
import { ContractorTracking } from "./tracking";
import { DeliverySignal } from "./delivery-signal";

export function ReceivingFocus({
  deliveries,
  station,
  onOpen,
}: {
  deliveries: Delivery[];
  station?: Station;
  onOpen: (type: string, id?: string) => void;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [mapFor, setMapFor] = useState("");
  const index = Math.max(
    0,
    deliveries.findIndex((item) => item.id === selectedId),
  );
  const delivery = deliveries[index];
  if (!delivery) return <p>No deliveries to show.</p>;
  const chambers = delivery.chamber_count || delivery.chambers?.length || 0;
  const mapOpen = mapFor === delivery.id;

  return (
    <div className="station-receiving">
      <div className="station-delivery-identity">
        <div>
          <strong>{delivery.vehicle}</strong>
          <span>{delivery.delivery_challan_no || delivery.reference}</span>
        </div>
        <div>
          <strong>{number(delivery.invoice, 3)} L</strong>
          <span>Invoice volume</span>
        </div>
        <div className="station-delivery-controls">
          {delivery.status === "dispatched" && (
            <StationDiagram kind="delivery" />
          )}
          {deliveries.length > 1 && (
            <div className="station-delivery-pagination">
              <button
                aria-label="Previous delivery"
                disabled={index === 0}
                onClick={() => setSelectedId(deliveries[index - 1].id)}
              >
                ←
              </button>
              <span>
                {index + 1} of {deliveries.length}
              </span>
              <button
                aria-label="Next delivery"
                disabled={index === deliveries.length - 1}
                onClick={() => setSelectedId(deliveries[index + 1].id)}
              >
                →
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="station-delivery-route" aria-label="Delivery route">
        <div>
          <span>Depot</span>
          <strong>{delivery.depot}</strong>
        </div>
        <span className="station-route-line" aria-hidden="true">
          <ArrowRight size={15} />
        </span>
        <div>
          <span>Receiving station</span>
          <strong>{station?.name || "Selected station"}</strong>
        </div>
      </div>
      <div className="station-route-status">
        <strong>{deliveryStageLabel(delivery.status)}</strong>
        {delivery.status === "dispatched" && <span>ETA unavailable</span>}
      </div>
      <DeliverySignal
        delivery={delivery}
        expanded={mapOpen}
        onTrack={() => setMapFor(mapOpen ? "" : delivery.id)}
      />

      <details className="station-disclosure">
        <summary>Load readings</summary>
        <dl className="station-load-details">
          <div>
            <dt>Compartments</dt>
            <dd>{chambers || "Not recorded"}</dd>
          </div>
          <div>
            <dt>Measured arrival</dt>
            <dd>
              {delivery.measured == null
                ? "Not submitted"
                : `${number(delivery.measured, 3)} L`}
            </dd>
          </div>
          <div>
            <dt>Loading temperature</dt>
            <dd>{number(delivery.loading_temp, 1)} °C</dd>
          </div>
        </dl>
      </details>
      <div className="station-delivery-actions">
        <button
          className="station-text-action"
          onClick={() => onOpen("delivery_detail", delivery.id)}
        >
          {delivery.status === "submitted"
            ? "Review audit"
            : delivery.status === "approved"
              ? "Confirm receipt"
              : "View delivery"}{" "}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        {delivery.status !== "dispatched" && (
          <button
            className="station-text-action"
            aria-expanded={mapOpen}
            onClick={() => setMapFor(mapOpen ? "" : delivery.id)}
          >
            <MapPin size={16} aria-hidden="true" />{" "}
            {mapOpen ? "Close map" : "Map and sharing"}
          </button>
        )}
      </div>
      {mapOpen && (
        <div className="receiving-map" key={delivery.id}>
          <ContractorTracking
            deliveryId={delivery.id}
            deliveryReference={delivery.reference}
            dispatched={delivery.status === "dispatched"}
            station={station}
          />
        </div>
      )}
    </div>
  );
}

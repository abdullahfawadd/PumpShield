"use client";
import Image from "next/image";
import { useState } from "react";
import type { Delivery, Station } from "@/lib/types";
import { deliveryStageLabel } from "@/lib/delivery-stages";
import { number } from "@/lib/utils";
import { ArrowRight, ArrowUpRight, MapPin } from "./icons";
import { Button } from "./ui/button";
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
    deliveries.findIndex((d) => d.id === selectedId),
  );
  const delivery = deliveries[index];
  if (!delivery)
    return <p className="overview-empty">No deliveries to show.</p>;
  const chambers = delivery.chamber_count || delivery.chambers?.length || 0;
  return (
    <div className="receiving-focus">
      <div className="receiving-identity">
        <div>
          <strong>{delivery.vehicle}</strong>
          <span>{delivery.delivery_challan_no || delivery.reference}</span>
        </div>
        {deliveries.length > 1 && (
          <div className="receiving-controls">
            <button
              aria-label="Previous delivery"
              disabled={index === 0}
              onClick={() => setSelectedId(deliveries[index - 1].id)}
            >
              ←
            </button>
            <span>
              {index + 1} / {deliveries.length}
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
      <DeliverySignal
        delivery={delivery}
        onTrack={() => setMapFor(delivery.id)}
      />
      <div className="receiving-vehicle">
        <span className="receiving-stage" data-stage={delivery.status}>
          {deliveryStageLabel(delivery.status)}
        </span>
        <Image
          src="/illustrations/fuel-tanker-v1.webp"
          width={1100}
          height={550}
          alt=""
          sizes="(max-width: 560px) 82vw, (max-width: 1100px) 65vw, 37vw"
        />
        <div className="receiving-load">
          <small>Invoice volume</small>
          <strong>
            {number(delivery.invoice)}
            <span>L</span>
          </strong>
        </div>
      </div>
      <div className="receiving-route">
        <div>
          <small>From depot</small>
          <strong>{delivery.depot}</strong>
        </div>
        <ArrowRight size={16} />
        <div>
          <small>Receiving station</small>
          <strong>{station?.name || "Selected station"}</strong>
        </div>
      </div>
      <details className="overview-data receiving-fact-details">
        <summary>Load readings</summary>
        <div className="receiving-facts">
          <span>
            <small>Compartments</small>
            <strong>{chambers || "Not recorded"}</strong>
          </span>
          <span>
            <small>Measured arrival</small>
            <strong>
              {delivery.measured == null
                ? "Not submitted"
                : `${number(delivery.measured, 1)} L`}
            </strong>
          </span>
          <span>
            <small>Loading temperature</small>
            <strong>{number(delivery.loading_temp, 1)} °C</strong>
          </span>
        </div>
      </details>
      <div className="receiving-actions">
        <Button
          variant="secondary"
          onClick={() => onOpen("delivery_detail", delivery.id)}
        >
          View delivery
          <ArrowUpRight size={15} />
        </Button>
        <button
          className="receiving-map-button"
          aria-expanded={mapFor === delivery.id}
          onClick={() => setMapFor(mapFor === delivery.id ? "" : delivery.id)}
        >
          <MapPin size={16} />
          {mapFor === delivery.id ? "Close map" : "Map & sharing"}
        </button>
      </div>
      {mapFor === delivery.id && (
        <div className="receiving-map" key={delivery.id}>
          <ContractorTracking
            deliveryId={delivery.id}
            dispatched={delivery.status === "dispatched"}
            station={station}
          />
        </div>
      )}
    </div>
  );
}

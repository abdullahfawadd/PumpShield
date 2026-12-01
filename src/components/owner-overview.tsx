"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Dashboard, Delivery, Shift, Tank, Station } from "@/lib/types";
import { date, money, number, time } from "@/lib/utils";
import { useClock } from "@/lib/use-clock";
import {
  buildOverviewModel,
  defaultOverviewLayout,
  getTankRunway,
  moveOverviewWidget,
  parseOverviewLayout,
  setOverviewWidgetVisible,
  type OverviewLayout,
  type OverviewWidget,
} from "@/lib/overview-model";
import { ArrowRight, ClipboardCheck, Settings2, Truck } from "./icons";
import { Button } from "./ui/button";
import { ReceivingFocus } from "./receiving-focus";
import { ShiftPerformance } from "./overview-performance";
import { OverviewStock } from "./overview-stock";

const widgetNames: Record<OverviewWidget, string> = {
  performance: "Shift sales",
  stock: "Tank stock",
  deliveries: "Delivery pipeline",
};
const storageEvent = "pumpshield:overview-layout";
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(storageEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(storageEvent, listener);
  };
}
const serverLayout = () => "";
const defaultPanelOrder = defaultOverviewLayout().order;

export function OwnerOverview({
  data,
  deliveries,
  shifts,
  tanks,
  station,
  privateMode,
  loadedAt,
  onOpen,
  onStock,
}: {
  data: Dashboard;
  deliveries: Delivery[];
  shifts: Shift[];
  tanks: Tank[];
  station?: Station;
  privateMode: boolean;
  loadedAt: number;
  onOpen: (type: string, id?: string) => void;
  onStock: (tankId?: string) => void;
}) {
  const [days, setDays] = useState<7 | 30>(30);
  const [stage, setStage] = useState<Delivery["status"] | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const reviewPanel = useRef<HTMLElement>(null);
  const deliveryPanel = useRef<HTMLElement>(null);
  const [sessionLayout, setSessionLayout] = useState<{
    key: string;
    layout: OverviewLayout;
  } | null>(null);
  const [layoutNote, setLayoutNote] = useState("");
  const storageKey = `pumpshield:overview:1:${data.member?.workspace_id}:${station?.id}:${data.member?.user_id}`;
  const getLayout = useCallback(() => {
    try {
      return localStorage.getItem(storageKey) || "";
    } catch {
      return "";
    }
  }, [storageKey]);
  const stored = useSyncExternalStore(subscribe, getLayout, serverLayout);
  const savedLayout = useMemo(() => parseOverviewLayout(stored), [stored]);
  const layout =
    sessionLayout?.key === storageKey ? sessionLayout.layout : savedLayout;
  const visibleWidgets = layout.order.filter(
    (id) => !layout.hidden.includes(id),
  );
  const usesDefaultOrder =
    visibleWidgets.length === defaultPanelOrder.length &&
    visibleWidgets.every((id, index) => id === defaultPanelOrder[index]);

  function saveLayout(next: OverviewLayout) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSessionLayout(null);
      setLayoutNote("Saved on this browser.");
      window.dispatchEvent(new Event(storageEvent));
    } catch {
      setSessionLayout({ key: storageKey, layout: next });
      setLayoutNote("Saved for this session. Browser storage is unavailable.");
    }
  }

  const model = useMemo(
    () => buildOverviewModel({ shifts, deliveries, days, now: loadedAt }),
    [shifts, deliveries, days, loadedAt],
  );
  const runway = useMemo(
    () => getTankRunway(tanks, shifts, loadedAt),
    [tanks, shifts, loadedAt],
  );
  const clock = useClock();
  const currentShift = shifts.find((shift) => shift.status === "open");
  const shiftName = data.workspace.includes("Design Lab")
    ? currentShift?.name.replace(/^design lab\s*·\s*/i, "")
    : currentShift?.name;
  const dueAt = currentShift ? Date.parse(currentShift.due_at) : NaN;
  const overdue = dueAt <= clock;
  const active = deliveries.filter((delivery) =>
    ["dispatched", "submitted", "approved"].includes(delivery.status),
  );
  const approved = active.filter((delivery) => delivery.status === "approved");
  const listed = stage
    ? deliveries.filter((delivery) => delivery.status === stage)
    : active;
  const reviewDeliveries = model.review.deliveries.slice(
    0,
    showAllReviews ? undefined : 4,
  );
  const reviewShifts = model.review.shifts.slice(
    0,
    showAllReviews ? undefined : Math.max(0, 4 - reviewDeliveries.length),
  );

  function showPanel(panel: HTMLElement | null) {
    if (!panel) return;
    panel.scrollIntoView({ block: "start" });
    panel.focus({ preventScroll: true });
  }
  function showApproved() {
    if (deliveryPanel.current) {
      setStage("approved");
      showPanel(deliveryPanel.current);
    } else if (approved[0]) {
      onOpen("delivery_detail", approved[0].id);
    }
  }

  return (
    <div className="station-overview">
      <div className="station-overview-toolbar">
        <span>Updated {time(loadedAt)}</span>
        <details className="overview-customize">
          <summary>
            <Settings2 size={16} aria-hidden="true" /> Customize
          </summary>
          <div className="overview-customizer">
            <strong>Overview panels</strong>
            {layout.order.map((id, index) => (
              <div className="overview-widget-option" key={id}>
                <label>
                  <input
                    type="checkbox"
                    checked={!layout.hidden.includes(id)}
                    onChange={(event) =>
                      saveLayout(
                        setOverviewWidgetVisible(
                          layout,
                          id,
                          event.target.checked,
                        ),
                      )
                    }
                  />
                  {widgetNames[id]}
                </label>
                <button
                  aria-label={`Move ${widgetNames[id]} up`}
                  disabled={index === 0}
                  onClick={() => saveLayout(moveOverviewWidget(layout, id, -1))}
                >
                  ↑
                </button>
                <button
                  aria-label={`Move ${widgetNames[id]} down`}
                  disabled={index === layout.order.length - 1}
                  onClick={() => saveLayout(moveOverviewWidget(layout, id, 1))}
                >
                  ↓
                </button>
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => saveLayout(defaultOverviewLayout())}
            >
              Reset layout
            </Button>
            <p className="overview-save-note" role="status">
              {layoutNote}
            </p>
          </div>
        </details>
      </div>
      <section className="station-action-list" aria-label="Station actions">
        <div
          className="station-action-row station-shift-row"
          data-overdue={overdue}
        >
          <div>
            {overdue && <span className="station-overdue">Overdue</span>}
            <h2>
              {overdue
                ? "Close the current shift"
                : currentShift
                  ? "Current shift"
                  : "No open shift"}
            </h2>
            {currentShift && <p className="station-shift-name">{shiftName}</p>}
            {currentShift && Number.isFinite(dueAt) && (
              <p>
                {overdue ? "Was due" : "Due"} {date(currentShift.due_at)}
              </p>
            )}
          </div>
          {station && (
            <Button
              className="station-shift-action"
              onClick={() =>
                onOpen(
                  currentShift ? "close_shift" : "open_shift",
                  currentShift?.id,
                )
              }
            >
              {currentShift ? "Close shift" : "Open shift"}
            </Button>
          )}
        </div>
        {(approved.length > 0 || model.review.count > 0) && (
          <div className="station-queues">
            {approved.length > 0 && (
              <button onClick={showApproved}>
                <strong>{approved.length}</strong>
                <span>
                  {approved.length === 1 ? "delivery" : "deliveries"} ready to
                  receive
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
            {model.review.count > 0 && (
              <button onClick={() => showPanel(reviewPanel.current)}>
                <strong>{model.review.count}</strong>
                <span>awaiting review</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </section>
      {model.excludedInvalidRecords > 0 && (
        <p className="station-record-warning" role="status">
          {model.excludedInvalidRecords} invalid legacy shift records excluded.
          Verify the source records before reporting.
        </p>
      )}
      {model.review.count > 0 && (
        <section
          className="station-panel station-review"
          tabIndex={-1}
          ref={reviewPanel}
          aria-labelledby="overview-reviews"
        >
          <div className="station-panel-heading">
            <h2 id="overview-reviews">Review queue</h2>
            <span>{model.review.count} pending</span>
          </div>
          <div className="station-review-list">
            {reviewDeliveries.map((delivery) => (
              <button
                key={delivery.id}
                onClick={() => onOpen("delivery_detail", delivery.id)}
              >
                <Truck size={20} aria-hidden="true" />
                <span>
                  <strong>{delivery.vehicle}</strong>
                  <small>{delivery.reference}</small>
                  {delivery.shortage != null && delivery.shortage > 0 && (
                    <span>
                      {number(delivery.shortage, 1)} L unexplained shortage
                    </span>
                  )}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            ))}
            {reviewShifts.map((shift) => (
              <button
                key={shift.id}
                onClick={() => onOpen("shift_detail", shift.id)}
              >
                <ClipboardCheck size={20} aria-hidden="true" />
                <span>
                  <strong>{shift.name}</strong>
                  {shift.result && (
                    <small>
                      {privateMode
                        ? "Cash variance hidden"
                        : `${money(shift.result.cash_variance)} cash variance`}
                    </small>
                  )}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          {model.review.count > 4 && (
            <button
              className="station-text-action"
              onClick={() => setShowAllReviews((value) => !value)}
            >
              {showAllReviews
                ? "Show fewer reviews"
                : `Show all ${model.review.count} reviews`}
            </button>
          )}
        </section>
      )}
      <div className="station-panels" data-default-order={usesDefaultOrder}>
        {!visibleWidgets.length && (
          <div className="station-panel">
            <p>No panels visible.</p>
            <button
              className="station-text-action"
              onClick={() => saveLayout(defaultOverviewLayout())}
            >
              Restore panels
            </button>
          </div>
        )}
        {visibleWidgets.map((id) => {
          if (id === "performance")
            return (
              <ShiftPerformance
                key={id}
                model={model}
                days={days}
                onDaysChange={setDays}
                privateMode={privateMode}
                onOpen={onOpen}
              />
            );
          if (id === "stock")
            return (
              <OverviewStock
                key={id}
                tanks={tanks}
                shifts={shifts}
                nozzles={data.nozzles}
                runway={runway}
                onOpenShift={(shiftId) => onOpen("shift_detail", shiftId)}
                onStock={onStock}
              />
            );
          return (
            <section
              className="station-panel station-delivery"
              key={id}
              tabIndex={-1}
              ref={deliveryPanel}
              aria-labelledby="overview-deliveries-title"
            >
              <div className="station-panel-heading">
                <h2 id="overview-deliveries-title">Delivery pipeline</h2>
                <span>{active.length} active</span>
              </div>
              <div
                className="station-segments station-delivery-stages"
                role="group"
                aria-label="Filter deliveries by stage"
              >
                {model.stages.map((item) => (
                  <button
                    key={item.status}
                    aria-pressed={stage === item.status}
                    onClick={() =>
                      setStage(stage === item.status ? null : item.status)
                    }
                  >
                    {item.label} <strong>{item.count}</strong>
                  </button>
                ))}
              </div>
              <ReceivingFocus
                deliveries={listed}
                station={station}
                onOpen={onOpen}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}

import type { Dashboard } from "@/lib/types";
import { date } from "@/lib/utils";

const labels: Record<string, string> = {
  delivery: "Delivery registered",
  submit_delivery: "Arrival audit submitted",
  approve_delivery: "Delivery approved",
  archive_delivery: "Dispatch deleted",
  void_delivery: "Delivery voided",
  decant: "Stock received",
  open_shift: "Shift opened",
  close_shift: "Shift submitted",
  review_shift: "Shift verified",
  parchi: "Credit fill recorded",
  payment: "Payment recorded",
  account: "Account created",
  vehicle: "Vehicle authorized",
  price: "Price recorded",
  invite: "Staff invitation issued",
  station: "Station added",
  tank: "Tank configured",
  nozzle: "Nozzle configured",
  work_item_create: "Work item created",
  work_item_transition: "Work item progressed",
  work_item_comment: "Work item note added",
  create_gatepass: "Driver sharing link issued",
  station_position: "Station location updated",
  offline_parchi: "Credit fill posted from device",
  offline_arrival: "Arrival audit posted from device",
  offline_shift: "Shift close posted from device",
  accept_invite: "Staff invitation accepted",
  decline_invite: "Staff invitation declined",
  create_workspace: "Workspace created",
};

export function WorkspaceAuditLog({ events }: { events: Dashboard["events"] }) {
  return (
    <details className="panel workspace-audit-log">
      <summary>Recent audit events</summary>
      {events.length ? (
        <ol>
          {events.map((event) => (
            <li key={event.id}>
              <span>{labels[event.action] || "Workspace record updated"}</span>
              <time dateTime={event.created_at}>{date(event.created_at)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p>No audit events recorded.</p>
      )}
    </details>
  );
}

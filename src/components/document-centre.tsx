"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  FileText,
  Search,
  Truck,
  WalletCards,
} from "@/components/icons";
import { RecordPreviewLink } from "./record-preview";
import type { Dashboard } from "@/lib/types";
import { reportDay, reportTime } from "@/lib/report-time";
export function DocumentCentre({
  data,
  stationId,
}: {
  data: Dashboard;
  stationId: string;
}) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [day, setDay] = useState("");
  const filtered = !!search || kind !== "all" || !!day;
  const clearFilters = () => {
    setSearch("");
    setKind("all");
    setDay("");
  };
  const rows = useMemo(() => {
    const accounts = new Map(
      data.accounts
        .filter((a) => a.station_id === stationId)
        .map((a) => [a.id, a.name]),
    );
    const vehicles = new Map(data.vehicles.map((v) => [v.id, v]));
    return [
      ...data.deliveries
        .filter(
          (d) =>
            d.station_id === stationId &&
            ["approved", "decanted"].includes(d.status),
        )
        .map((d) => ({
          id: d.id,
          kind: "claim",
          icon: Truck,
          type: "Delivery claim",
          title: d.delivery_challan_no || d.reference,
          subtitle: `${d.vehicle}, ${d.depot}`,
          reference: d.reference,
          at: d.approved_at,
          href: `/api/documents/claim/${d.id}`,
        })),
      ...data.parchis
        .filter((p) => p.station_id === stationId)
        .map((p) => ({
          id: p.id,
          kind: "parchi",
          icon: WalletCards,
          type: "Fuel parchi",
          title: p.id.slice(0, 8).toUpperCase(),
          reference: p.id,
          subtitle: [
            accounts.get(p.account_id),
            vehicles.get(p.vehicle_id)?.account_id === p.account_id
              ? vehicles.get(p.vehicle_id)?.registration
              : undefined,
          ]
            .filter(Boolean)
            .join(" · "),
          at: p.created_at,
          href: `/api/documents/parchi/${p.id}`,
        })),
      ...data.accounts
        .filter((a) => a.station_id === stationId)
        .map((a) => ({
          id: a.id,
          kind: "statement",
          icon: FileText,
          type: "Account statement",
          title: a.name,
          reference: a.id,
          subtitle: a.id.slice(0, 8).toUpperCase(),
          at: "",
          href: `/api/documents/statement/${a.id}`,
        })),
    ].sort(
      (a, b) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0),
    );
  }, [data, stationId]);
  const visible = rows.filter(
    (r) =>
      (kind === "all" || r.kind === kind) &&
      (!day || reportDay(r.at) === day) &&
      `${r.title} ${r.reference} ${r.subtitle} ${r.type}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="document-centre" aria-label="Document library">
      <div className="document-toolbar">
        <label className="delivery-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search documents"
            placeholder="Reference, vehicle or account"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label="Document type"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            if (e.target.value === "statement") setDay("");
          }}
        >
          <option value="all">All types</option>
          <option value="claim">Delivery claims</option>
          <option value="parchi">Fuel parchis</option>
          <option value="statement">Account statements</option>
        </select>
      </div>
      <div className="record-filter">
        {kind !== "statement" && (
          <label>
            {kind === "claim"
              ? "Approval date"
              : kind === "parchi"
                ? "Fill date"
                : "Approval or fill date"}{" "}
            (PKT)
            <input
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
        )}
        {filtered && (
          <button className="text-link" type="button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
        <span className="workflow-result-count" role="status">
          {visible.length} {visible.length === 1 ? "document" : "documents"}
        </span>
      </div>
      <p className="ops-footnote">
        {day
          ? "Only recent claims and parchis have a date. Clear the date to include current statements."
          : "Recent claims and parchis for this station. Statements use the current ledger."}
      </p>
      <div className="document-list">
        {visible.map((r) => (
          <RecordPreviewLink
            key={`${r.kind}-${r.id}`}
            href={r.href}
            title={`${r.type} · ${r.title}`}
          >
            <span className={`document-icon document-${r.kind}`}>
              <r.icon size={20} aria-hidden="true" />
            </span>
            <div className="document-identity">
              <span>{r.type}</span>
              <h3>{r.title}</h3>
              {r.subtitle && <p>{r.subtitle}</p>}
              {r.kind === "claim" && r.reference !== r.title && (
                <p>Ref. {r.reference}</p>
              )}
            </div>
            <div className="document-date">
              {r.at && Number.isFinite(Date.parse(r.at)) ? (
                <>
                  <span>{r.kind === "claim" ? "Approved" : "Filled"}</span>
                  <time dateTime={r.at}>{reportTime(r.at)} PKT</time>
                </>
              ) : r.kind === "statement" ? (
                <span>Current ledger</span>
              ) : null}
            </div>
            <span className="document-open">
              <span>Preview</span>
              <ArrowRight size={16} aria-hidden="true" />
            </span>
          </RecordPreviewLink>
        ))}
        {!visible.length && (
          <div className="ops-empty">
            <FileText size={24} />
            <h3>{filtered ? "No matching documents" : "No documents yet"}</h3>
            {!filtered && (
              <p>
                Approved delivery claims and recorded fills will appear here.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

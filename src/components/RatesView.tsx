import { useMemo, useState } from "react";
import type { FreeTime, Port, Rate } from "../lib/types";
import {
  containerLabel,
  formatDate,
  formatMoney,
  freeTimeDays,
  matchFreeTime,
  validityStatus,
} from "../lib/helpers";

type SortKey = "rate" | "pod" | "carrier";

export function RatesView({ rates, freeTime }: { rates: Rate[]; freeTime: FreeTime[] }) {
  const [podId, setPodId] = useState("all");
  const [region, setRegion] = useState("all");
  const [carrier, setCarrier] = useState("all");
  const [container, setContainer] = useState("all");
  const [search, setSearch] = useState("");
  const [validOnly, setValidOnly] = useState(true);
  const [sort, setSort] = useState<SortKey>("pod");
  const [asc, setAsc] = useState(true);

  const pods = useMemo(() => {
    const map = new Map<string, Port>();
    rates.forEach((r) => r.pod && map.set(r.pod.id, r.pod));
    return [...map.values()].sort(
      (a, b) => (a.region ?? "").localeCompare(b.region ?? "") || a.name.localeCompare(b.name),
    );
  }, [rates]);

  const podsByRegion = useMemo(() => {
    const g = new Map<string, Port[]>();
    pods.forEach((p) => {
      const k = p.region ?? "Other";
      (g.get(k) ?? g.set(k, []).get(k)!).push(p);
    });
    return [...g.entries()];
  }, [pods]);

  const regions = useMemo(
    () => [...new Set(rates.map((r) => r.pod?.region).filter(Boolean))].sort() as string[],
    [rates],
  );
  const carriers = useMemo(
    () => [...new Map(rates.map((r) => [r.carrier?.code, r.carrier])).values()].filter(Boolean),
    [rates],
  );

  const base = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rates.filter((r) => {
      if (podId !== "all" && r.pod?.id !== podId) return false;
      if (region !== "all" && r.pod?.region !== region) return false;
      if (carrier !== "all" && r.carrier?.code !== carrier) return false;
      if (container !== "all" && r.container_type !== container) return false;
      if (validOnly && validityStatus(r.valid_to) === "expired") return false;
      if (q) {
        const hay = `${r.pod?.name} ${r.pod?.unlocode} ${r.pod?.country} ${r.carrier?.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rates, podId, region, carrier, container, search, validOnly]);

  const focusPod = podId !== "all" ? pods.find((p) => p.id === podId) ?? null : null;

  return (
    <div>
      <Filters
        podId={podId} setPodId={setPodId} podsByRegion={podsByRegion}
        region={region} setRegion={setRegion} regions={regions}
        carrier={carrier} setCarrier={setCarrier} carriers={carriers as { code: string; name: string }[]}
        container={container} setContainer={setContainer}
        search={search} setSearch={setSearch}
        validOnly={validOnly} setValidOnly={setValidOnly}
      />

      {focusPod ? (
        <PodFocus pod={focusPod} rates={base} freeTime={freeTime} onClear={() => setPodId("all")} />
      ) : (
        <BrowseTable
          rows={base} freeTime={freeTime}
          sort={sort} asc={asc}
          onSort={(k) => (sort === k ? setAsc((v) => !v) : (setSort(k), setAsc(true)))}
          onPick={(id) => setPodId(id)}
        />
      )}
    </div>
  );
}

/* ---------------- Filters ---------------- */
function Filters(p: {
  podId: string; setPodId: (v: string) => void; podsByRegion: [string, Port[]][];
  region: string; setRegion: (v: string) => void; regions: string[];
  carrier: string; setCarrier: (v: string) => void; carriers: { code: string; name: string }[];
  container: string; setContainer: (v: string) => void;
  search: string; setSearch: (v: string) => void;
  validOnly: boolean; setValidOnly: (v: boolean) => void;
}) {
  return (
    <div className="filters">
      <div className="dest-field">
        <span className="dest-label">Destination</span>
        <select className="f dest-select" value={p.podId} onChange={(e) => p.setPodId(e.target.value)}>
          <option value="all">All destinations — browse everything</option>
          {p.podsByRegion.map(([reg, list]) => (
            <optgroup key={reg} label={reg}>
              {list.map((pod) => (
                <option key={pod.id} value={pod.id}>{pod.name} ({pod.unlocode})</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="search">
        <SearchIcon />
        <input value={p.search} onChange={(e) => p.setSearch(e.target.value)} placeholder="Search port, country, carrier…" />
      </div>
      <select className="f" value={p.region} onChange={(e) => p.setRegion(e.target.value)} disabled={p.podId !== "all"}>
        <option value="all">All regions</option>
        {p.regions.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <select className="f" value={p.carrier} onChange={(e) => p.setCarrier(e.target.value)}>
        <option value="all">All lines</option>
        {p.carriers.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
      <select className="f" value={p.container} onChange={(e) => p.setContainer(e.target.value)}>
        <option value="all">All sizes</option>
        <option value="20RF">20' Reefer</option>
        <option value="40HR">40' HC Reefer</option>
      </select>
      <label className="chk">
        <input type="checkbox" checked={p.validOnly} onChange={(e) => p.setValidOnly(e.target.checked)} /> Valid only
      </label>
    </div>
  );
}

/* ---------------- POD focus: lines compared for one destination ---------------- */
function PodFocus({ pod, rates, freeTime, onClear }: { pod: Port; rates: Rate[]; freeTime: FreeTime[]; onClear: () => void }) {
  const byCarrier = useMemo(() => {
    const g = new Map<string, Rate[]>();
    rates.forEach((r) => {
      const k = r.carrier?.code ?? "?";
      (g.get(k) ?? g.set(k, []).get(k)!).push(r);
    });
    return [...g.values()].sort((a, b) => minAmt(a) - minAmt(b));
  }, [rates]);

  const amounts = rates.map((r) => r.amount).filter((a): a is number => a != null);

  return (
    <div>
      <button className="back" onClick={onClear}>← All destinations</button>
      <div className="pod-head">
        <div>
          <div className="pod-name">{pod.name}</div>
          <div className="pod-sub">Cochin (INCOK) → {pod.unlocode} · {pod.country} · {pod.region}</div>
        </div>
        <div className="pod-stats">
          <div><span className="ps-val">{byCarrier.length}</span><span className="ps-lab">line{byCarrier.length === 1 ? "" : "s"}</span></div>
          <div><span className="ps-val">{amounts.length ? formatMoney(Math.min(...amounts)) : "—"}</span><span className="ps-lab">cheapest</span></div>
        </div>
      </div>

      {byCarrier.length === 0 && <div className="state">No rates for this destination with the current filters.</div>}

      <div className="cards">
        {byCarrier.map((group, i) => (
          <CarrierCard key={group[0].carrier?.code ?? i} rows={group} pod={pod} freeTime={freeTime} best={i === 0 && byCarrier.length > 1} />
        ))}
      </div>
    </div>
  );
}

function minAmt(rows: Rate[]) {
  return Math.min(...rows.map((r) => r.amount ?? Infinity));
}

function CarrierCard({ rows, pod, freeTime, best }: { rows: Rate[]; pod: Port; freeTime: FreeTime[]; best: boolean }) {
  const c = rows[0].carrier;
  const ft = matchFreeTime(c?.code, pod, freeTime);
  const ftDays = ft ? freeTimeDays(ft) : null;
  const ordered = [...rows].sort((a, b) => a.container_type.localeCompare(b.container_type));
  const hasLineFt = ordered.some((r) => r.free_time_note);

  return (
    <div className={`carrier-card ${best ? "best" : ""}`}>
      <div className="cc-head">
        <span className="linecell">
          <span className="dot" style={{ background: c?.color ?? "#003388" }} />
          {c?.name}
        </span>
        {best && <span className="best-tag">Lowest rate</span>}
      </div>
      {c?.agent && <div className="cc-agent">via {c.agent}</div>}

      <div className="cc-rates">
        {ordered.map((r) => {
          const v = validityStatus(r.valid_to);
          const extra = r.extra_charges?.[0];
          return (
            <div className="rate-line" key={r.id}>
              <div className="rl-left">
                <span className="rl-box">{containerLabel(r.container_type)}</span>
                {(() => {
                  const bits = [
                    r.service_scope,
                    r.ts_port ? `via ${r.ts_port}` : null,
                    r.free_time_note ? `free time: ${r.free_time_note}` : null,
                  ].filter(Boolean);
                  return bits.length ? <span className="rl-svc">{bits.join(" · ")}</span> : null;
                })()}
              </div>
              <div className="rl-right">
                <span className="rate-amt">{formatMoney(r.amount, r.currency)}</span>
                {extra && <span className="rate-extra">+ {extra.amount}</span>}
                <span className={`badge ${v}`} title={r.valid_from ? `${formatDate(r.valid_from)} – ${formatDate(r.valid_to)}` : undefined}>
                  {v === "expired" ? "Expired" : formatDate(r.valid_to)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <Surcharges incl={rows[0].included_surcharges ?? []} excl={rows[0].excluded_surcharges ?? []} />

      {ftDays != null ? (
        <>
          <div className="cc-ft">
            <span className="cc-ft-lab">Free time</span>
            <span className="cc-ft-val">{ftDays} days{ft?.buy_up_cost ? ` · extend for ${ft.buy_up_cost}` : ""}</span>
          </div>
          {ft?.conditions && <div className="cc-ft-cond">{ft.conditions}</div>}
        </>
      ) : hasLineFt ? null : (
        <div className="cc-ft">
          <span className="cc-ft-lab">Free time</span>
          <span className="cc-ft-val muted">Tariff / on request</span>
        </div>
      )}
    </div>
  );
}

function Surcharges({ incl, excl }: { incl: string[]; excl: string[] }) {
  if (!incl.length && !excl.length) return null;
  return (
    <div className="cc-surch">
      {incl.map((s) => <span key={"i" + s} className="chip">{s}</span>)}
      {excl.length > 0 && <span className="muted-sm" title={"Excluded: " + excl.join(", ")}>· excl {excl.join(", ")}</span>}
    </div>
  );
}

/* ---------------- Browse table (all lanes) ---------------- */
function BrowseTable({
  rows, freeTime, sort, asc, onSort, onPick,
}: {
  rows: Rate[]; freeTime: FreeTime[]; sort: SortKey; asc: boolean;
  onSort: (k: SortKey) => void; onPick: (podId: string) => void;
}) {
  const sorted = useMemo(() => {
    const out = [...rows];
    out.sort((a, b) => {
      let cmp = 0;
      if (sort === "rate") cmp = (a.amount ?? Infinity) - (b.amount ?? Infinity);
      else if (sort === "carrier") cmp = (a.carrier?.code ?? "").localeCompare(b.carrier?.code ?? "");
      else cmp = (a.pod?.name ?? "").localeCompare(b.pod?.name ?? "");
      if (cmp === 0) cmp = (a.amount ?? 0) - (b.amount ?? 0);
      return asc ? cmp : -cmp;
    });
    return out;
  }, [rows, sort, asc]);

  const kpis = useMemo(() => {
    const lanes = new Set(rows.map((r) => r.pod?.id)).size;
    const amts = rows.map((r) => r.amount).filter((a): a is number => a != null);
    return {
      rows: rows.length, lanes,
      cheapest: amts.length ? Math.min(...amts) : null,
      regions: new Set(rows.map((r) => r.pod?.region)).size,
    };
  }, [rows]);

  return (
    <div>
      <div className="kpis">
        <Kpi label="Rate lines" value={String(kpis.rows)} />
        <Kpi label="Destinations" value={String(kpis.lanes)} />
        <Kpi label="Cheapest" value={formatMoney(kpis.cheapest)} />
        <Kpi label="Regions" value={String(kpis.regions)} />
      </div>
      <p className="hint">Tip: pick a <b>destination</b> above to compare every line on that lane side by side, with free time.</p>
      <div className="tablecard">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={() => onSort("carrier")}>Line ⇅</th>
                <th className="sortable" onClick={() => onSort("pod")}>Destination ⇅</th>
                <th>Box</th>
                <th className="sortable" onClick={() => onSort("rate")}>All-in rate ⇅</th>
                <th>Incl. / excl.</th>
                <th>Free time</th>
                <th>Validity</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                const v = validityStatus(r.valid_to);
                const extra = r.extra_charges?.[0];
                const incl = r.included_surcharges ?? [];
                const excl = r.excluded_surcharges ?? [];
                const ft = matchFreeTime(r.carrier?.code, r.pod, freeTime);
                const ftDays = ft ? freeTimeDays(ft) : null;
                return (
                  <tr key={r.id} className="clickable" onClick={() => r.pod && onPick(r.pod.id)}>
                    <td>
                      <span className="linecell">
                        <span className="dot" style={{ background: r.carrier?.color ?? "#003388" }} />
                        {r.carrier?.code}
                      </span>
                    </td>
                    <td>
                      <div className="dest-name">{r.pod?.name}</div>
                      <div className="dest-sub">{r.pod?.unlocode} · {r.pod?.region}</div>
                    </td>
                    <td style={{ whiteSpace: "nowrap", color: "var(--muted)" }}>{containerLabel(r.container_type)}</td>
                    <td>
                      <div className="rate-amt">{formatMoney(r.amount, r.currency)}</div>
                      {extra && <div className="rate-extra">+ {extra.amount}</div>}
                    </td>
                    <td>
                      <div className="chips">
                        {incl.slice(0, 4).map((s) => <span key={"i" + s} className="chip">{s}</span>)}
                        {incl.length > 4 && <span className="muted-sm">+{incl.length - 4}</span>}
                        {excl.length > 0 && <span className="muted-sm" title={"Excluded: " + excl.join(", ")}>· excl {excl.length}</span>}
                      </div>
                    </td>
                    <td style={{ color: "var(--muted)", minWidth: 130 }}>
                      {r.free_time_note ? r.free_time_note : ftDays != null ? `${ftDays} days` : ft ? "Tariff" : "—"}
                    </td>
                    <td>
                      <span className={`badge ${v}`} title={r.valid_from ? `${formatDate(r.valid_from)} – ${formatDate(r.valid_to)}` : undefined}>
                        {v === "expired" ? "Expired" : formatDate(r.valid_to)}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: "center", padding: 48, color: "var(--muted)" }}>No rates match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <div className="kpi"><div className="label">{label}</div><div className="value">{value}</div></div>;
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aa1aa" strokeWidth="2" aria-hidden>
      <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" strokeLinecap="round" />
    </svg>
  );
}

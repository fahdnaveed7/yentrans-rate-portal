import { useMemo, useState } from "react";
import type { Port, Rate } from "../lib/types";
import { formatDate, formatMoney, validityStatus } from "../lib/helpers";

type SortKey = "rate" | "pod" | "carrier";

function addTotal(r: Rate): number {
  return (r.additionals ?? []).reduce((s, a) => s + a.amount, 0);
}

/** One row per carrier+destination, with 20' and 40' prices as columns. */
interface Lane {
  key: string;
  carrier: Rate["carrier"];
  pod: Port | null;
  r20?: Rate;
  r40?: Rate;
  rep: Rate;
}

function buildLanes(rows: Rate[]): Lane[] {
  const m = new Map<string, Lane>();
  for (const r of rows) {
    const key = `${r.carrier?.code ?? "?"}|${r.pod?.id ?? "?"}`;
    let g = m.get(key);
    if (!g) {
      g = { key, carrier: r.carrier, pod: r.pod, rep: r };
      m.set(key, g);
    }
    if (r.container_type === "20RF") g.r20 = r;
    else if (r.container_type === "40HR") g.r40 = r;
    g.rep = g.r40 ?? g.r20 ?? r;
  }
  return [...m.values()];
}

function laneAmt(l: Lane): number {
  return l.r40?.amount ?? l.r20?.amount ?? Infinity;
}

export function RatesView({ rates }: { rates: Rate[] }) {
  const [podId, setPodId] = useState("all");
  const [region, setRegion] = useState("all");
  const [carrier, setCarrier] = useState("all");
  const [search, setSearch] = useState("");
  const [validOnly, setValidOnly] = useState(false);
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
      if (validOnly && validityStatus(r.valid_to) === "expired") return false;
      if (q) {
        const hay = `${r.pod?.name} ${r.pod?.unlocode} ${r.pod?.country} ${r.carrier?.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rates, podId, region, carrier, search, validOnly]);

  const focusPod = podId !== "all" ? pods.find((p) => p.id === podId) ?? null : null;

  return (
    <div>
      <Filters
        podId={podId} setPodId={setPodId} podsByRegion={podsByRegion}
        region={region} setRegion={setRegion} regions={regions}
        carrier={carrier} setCarrier={setCarrier} carriers={carriers as { code: string; name: string }[]}
        search={search} setSearch={setSearch}
        validOnly={validOnly} setValidOnly={setValidOnly}
      />

      {focusPod ? (
        <PodFocus pod={focusPod} rates={base} onClear={() => setPodId("all")} />
      ) : (
        <BrowseTable
          rows={base}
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
      <label className="chk">
        <input type="checkbox" checked={p.validOnly} onChange={(e) => p.setValidOnly(e.target.checked)} /> Valid only
      </label>
    </div>
  );
}

/* ---------------- POD focus: lines compared for one destination ---------------- */
function PodFocus({ pod, rates, onClear }: { pod: Port; rates: Rate[]; onClear: () => void }) {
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
          <div><span className="ps-val">{amounts.length ? formatMoney(Math.min(...amounts)) : "—"}</span><span className="ps-lab">cheapest freight</span></div>
        </div>
      </div>

      {byCarrier.length === 0 && <div className="state">No rates for this destination with the current filters.</div>}

      <div className="cards">
        {byCarrier.map((group, i) => (
          <CarrierCard key={group[0].carrier?.code ?? i} rows={group} best={i === 0 && byCarrier.length > 1} />
        ))}
      </div>
    </div>
  );
}

function minAmt(rows: Rate[]) {
  return Math.min(...rows.map((r) => r.amount ?? Infinity));
}

function CarrierCard({ rows, best }: { rows: Rate[]; best: boolean }) {
  const c = rows[0].carrier;
  const ordered = [...rows].sort((a, b) => a.container_type.localeCompare(b.container_type));
  const additionals = rows[0].additionals ?? [];

  return (
    <div className={`carrier-card ${best ? "best" : ""}`}>
      <div className="cc-head">
        <span className="linecell">
          <span className="dot" style={{ background: c?.color ?? "#003388" }} />
          {c?.name}
        </span>
        {best && <span className="best-tag">Lowest freight</span>}
      </div>
      {c?.agent && <div className="cc-agent">via {c.agent}</div>}

      <div className="cc-rates">
        {ordered.map((r) => {
          const v = validityStatus(r.valid_to);
          return (
            <div className="rate-line" key={r.id}>
              <div className="rl-left">
                <span className="rl-box">{r.container_type === "20RF" ? "20' Reefer" : "40' HC Reefer"}</span>
                <span className="rl-cap">Freight</span>
              </div>
              <div className="rl-right">
                <span className="rate-amt">{formatMoney(r.amount, r.currency)}</span>
                <span className={`badge ${v}`} title={r.valid_from ? `${formatDate(r.valid_from)} – ${formatDate(r.valid_to)}` : undefined}>
                  {v === "expired" ? "Expired" : formatDate(r.valid_to)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <Surcharges incl={rows[0].included_surcharges ?? []} excl={rows[0].excluded_surcharges ?? []} />

      {additionals.length > 0 && (
        <div className="cc-add">
          <span className="cc-add-lab">Additionals (per container)</span>
          <div className="cc-add-list">
            {additionals.map((a) => (
              <span className="add-item" key={a.label}>{a.label} <b>{formatMoney(a.amount)}</b></span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Surcharges({ incl, excl }: { incl: string[]; excl: string[] }) {
  if (!incl.length && !excl.length) return null;
  return (
    <div className="cc-surch">
      <span className="cc-surch-lab">In freight:</span>
      {incl.map((s) => <span key={"i" + s} className="chip">{s}</span>)}
      {excl.length > 0 && <span className="muted-sm" title={"Excluded: " + excl.join(", ")}>· excl {excl.join(", ")}</span>}
    </div>
  );
}

/* ---------------- Browse table: one row per lane, 20'/40' as columns ---------------- */
function BrowseTable({
  rows, sort, asc, onSort, onPick,
}: {
  rows: Rate[]; sort: SortKey; asc: boolean;
  onSort: (k: SortKey) => void; onPick: (podId: string) => void;
}) {
  const lanes = useMemo(() => buildLanes(rows), [rows]);

  const sorted = useMemo(() => {
    const out = [...lanes];
    out.sort((a, b) => {
      let cmp = 0;
      if (sort === "rate") cmp = laneAmt(a) - laneAmt(b);
      else if (sort === "carrier") cmp = (a.carrier?.code ?? "").localeCompare(b.carrier?.code ?? "");
      else cmp = (a.pod?.name ?? "").localeCompare(b.pod?.name ?? "");
      if (cmp === 0) cmp = laneAmt(a) - laneAmt(b);
      return asc ? cmp : -cmp;
    });
    return out;
  }, [lanes, sort, asc]);

  const kpis = useMemo(() => {
    const amts = rows.map((r) => r.amount).filter((a): a is number => a != null);
    return {
      lanes: lanes.length,
      dests: new Set(rows.map((r) => r.pod?.id)).size,
      cheapest: amts.length ? Math.min(...amts) : null,
      regions: new Set(rows.map((r) => r.pod?.region)).size,
    };
  }, [rows, lanes]);

  return (
    <div>
      <div className="kpis">
        <Kpi label="Lanes" value={String(kpis.lanes)} />
        <Kpi label="Destinations" value={String(kpis.dests)} />
        <Kpi label="Cheapest freight" value={formatMoney(kpis.cheapest)} />
        <Kpi label="Regions" value={String(kpis.regions)} />
      </div>
      <p className="hint">Tip: pick a <b>destination</b> above to compare every line on that lane side by side.</p>
      <div className="tablecard">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={() => onSort("carrier")}>Line ⇅</th>
                <th className="sortable" onClick={() => onSort("pod")}>Destination ⇅</th>
                <th className="sortable num" onClick={() => onSort("rate")}>20' Reefer</th>
                <th className="num">40' HC Reefer</th>
                <th>Additionals</th>
                <th>In freight</th>
                <th>Validity</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((l) => {
                const rep = l.rep;
                const v = validityStatus(rep.valid_to);
                const incl = rep.included_surcharges ?? [];
                const excl = rep.excluded_surcharges ?? [];
                const add = rep.additionals ?? [];
                const addSum = addTotal(rep);
                return (
                  <tr key={l.key} className="clickable" onClick={() => l.pod && onPick(l.pod.id)}>
                    <td>
                      <span className="linecell">
                        <span className="dot" style={{ background: l.carrier?.color ?? "#003388" }} />
                        {l.carrier?.code}
                      </span>
                    </td>
                    <td>
                      <div className="dest-name">{l.pod?.name}</div>
                      <div className="dest-sub">{l.pod?.unlocode} · {l.pod?.region}</div>
                    </td>
                    <td className="num">{l.r20 ? <span className="rate-amt">{formatMoney(l.r20.amount, l.r20.currency)}</span> : <span className="muted-sm">—</span>}</td>
                    <td className="num">{l.r40 ? <span className="rate-amt">{formatMoney(l.r40.amount, l.r40.currency)}</span> : <span className="muted-sm">—</span>}</td>
                    <td style={{ minWidth: 120 }}>
                      {add.length > 0 ? (
                        <div className="add-cell" title={add.map((a) => `${a.label} ${formatMoney(a.amount)}`).join(", ")}>
                          <span className="add-sum">+ {formatMoney(addSum)}</span>
                          <span className="muted-sm">{add.map((a) => a.label).join(", ")}</span>
                        </div>
                      ) : <span className="muted-sm">—</span>}
                    </td>
                    <td>
                      <div className="chips">
                        {incl.slice(0, 4).map((s) => <span key={"i" + s} className="chip">{s}</span>)}
                        {incl.length > 4 && <span className="muted-sm">+{incl.length - 4}</span>}
                        {excl.length > 0 && <span className="muted-sm" title={"Excluded: " + excl.join(", ")}>· excl {excl.length}</span>}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${v}`} title={rep.valid_from ? `${formatDate(rep.valid_from)} – ${formatDate(rep.valid_to)}` : undefined}>
                        {v === "expired" ? "Expired" : formatDate(rep.valid_to)}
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

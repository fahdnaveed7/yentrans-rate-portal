import { useEffect, useState } from "react";
import { db } from "./lib/supabase";
import type { Rate, FreeTime, Surcharge } from "./lib/types";
import { Logo } from "./components/Logo";
import { Gate } from "./components/Gate";
import { RatesView } from "./components/RatesView";
import { GlossaryView } from "./components/GlossaryView";

type Tab = "rates" | "glossary";
const TABS: { key: Tab; label: string }[] = [
  { key: "rates", label: "Rates & free time" },
  { key: "glossary", label: "Surcharge glossary" },
];

const RATE_SELECT =
  "*, carrier:carriers(*), pol:ports!rates_pol_id_fkey(*), pod:ports!rates_pod_id_fkey(*)";

export function App() {
  const [tab, setTab] = useState<Tab>("rates");
  const [rates, setRates] = useState<Rate[]>([]);
  const [freeTime, setFreeTime] = useState<FreeTime[]>([]);
  const [glossary, setGlossary] = useState<Surcharge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [r, f, g] = await Promise.all([
          db.from("rates").select(RATE_SELECT).order("amount", { ascending: true }),
          db.from("free_time").select("*, carrier:carriers(*), pod:ports(*)"),
          db.from("surcharge_glossary").select("*").order("code"),
        ]);
        if (r.error) throw r.error;
        if (f.error) throw f.error;
        if (g.error) throw g.error;
        if (!live) return;
        setRates((r.data ?? []) as unknown as Rate[]);
        setFreeTime((f.data ?? []) as unknown as FreeTime[]);
        setGlossary((g.data ?? []) as Surcharge[]);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : "Failed to load data");
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  return (
    <Gate>
      <header className="topbar">
        <div className="topbar-row">
          <div className="brand">
            <Logo height={42} />
            <div className="divider" />
            <div>
              <h1>Rate &amp; Free-Time Portal</h1>
              <p>Carrier rates &amp; free time ex-Cochin</p>
            </div>
          </div>
        </div>
        <nav className="tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`tab ${tab === t.key ? "active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="wrap" style={{ paddingTop: 24, paddingBottom: 24 }}>
        {loading && <div className="state">Loading…</div>}
        {error && <div className="state err">Couldn’t load data: {error}</div>}
        {!loading && !error && (
          <>
            {tab === "rates" && <RatesView rates={rates} freeTime={freeTime} />}
            {tab === "glossary" && <GlossaryView rows={glossary} />}
          </>
        )}
        <p className="foot">
          Rates are indicative and subject to space, equipment &amp; carrier confirmation.
          Sourced from carrier rate sheets &amp; quotes · Yen Trans Maritime · Internal use only.
        </p>
      </main>
    </Gate>
  );
}

import { useEffect, useState } from "react";
import { db } from "./lib/supabase";
import type { Rate } from "./lib/types";
import { Logo } from "./components/Logo";
import { Gate } from "./components/Gate";
import { RatesView } from "./components/RatesView";

const RATE_SELECT =
  "*, carrier:carriers(*), pol:ports!rates_pol_id_fkey(*), pod:ports!rates_pod_id_fkey(*)";

export function App() {
  const [rates, setRates] = useState<Rate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await db.from("rates").select(RATE_SELECT).order("amount", { ascending: true });
        if (r.error) throw r.error;
        if (!live) return;
        setRates((r.data ?? []) as unknown as Rate[]);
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
              <h1>Freight Rate Portal</h1>
              <p>Carrier reefer freight ex-Cochin · freight + additionals</p>
            </div>
          </div>
        </div>
      </header>

      <main className="wrap" style={{ paddingTop: 24, paddingBottom: 24 }}>
        {loading && <div className="state">Loading…</div>}
        {error && <div className="state err">Couldn’t load data: {error}</div>}
        {!loading && !error && <RatesView rates={rates} />}
        <p className="foot">
          Freight is the ocean freight incl. its surcharges; additionals (e.g. Captain Peter,
          export service) are shown separately. Rates indicative, subject to space &amp; carrier
          confirmation · Yen Trans Maritime · Internal use only.
        </p>
      </main>
    </Gate>
  );
}

import type { Rate } from "./lib/types";
import ratesData from "./data/rates.json";
import { Logo } from "./components/Logo";
import { Gate } from "./components/Gate";
import { RatesView } from "./components/RatesView";

// Rates are baked into the build as a static dataset — no database, so the
// portal never goes down. Refresh = regenerate rates.json + redeploy.
const rates = ratesData as unknown as Rate[];

export function App() {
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
        <RatesView rates={rates} />
        <p className="foot">
          Freight is the ocean freight incl. its surcharges; additionals (e.g. Captain Peter,
          export service) are shown separately. Rates indicative, subject to space &amp; carrier
          confirmation · Yen Trans Maritime · Internal use only.
        </p>
      </main>
    </Gate>
  );
}

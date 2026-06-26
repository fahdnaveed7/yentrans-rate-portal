import type { Surcharge } from "../lib/types";

export function GlossaryView({ rows }: { rows: Surcharge[] }) {
  return (
    <div>
      <p className="lead">
        What the surcharge codes on each rate mean. Gold chips on a rate are included in the
        quoted all-in price; anything under “excl” is charged on top.
      </p>
      <div className="cards">
        {rows.map((s) => (
          <div className="gl" key={s.code}>
            <div className="gl-top">
              <span className="gl-code">{s.code}</span>
              {s.typical_value && <span className="gl-val">{s.typical_value}</span>}
            </div>
            <div className="gl-desc">{s.description}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

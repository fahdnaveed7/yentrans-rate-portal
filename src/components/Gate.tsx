import { useState } from "react";
import { Logo } from "./Logo";

/**
 * Lightweight client-side access gate (deterrent only — data is anon-readable).
 * Change ACCESS_CODE below. Replace with real auth later if needed.
 */
const ACCESS_CODE = "4444";
const STORAGE_KEY = "ytrp-unlocked";

export function Gate({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(() => sessionStorage.getItem(STORAGE_KEY) === "1");
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  if (ok) return <>{children}</>;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (value.trim().toUpperCase() === ACCESS_CODE) {
      sessionStorage.setItem(STORAGE_KEY, "1");
      setOk(true);
    } else {
      setError(true);
    }
  }

  return (
    <div className="gate">
      <form onSubmit={submit}>
        <Logo height={38} />
        <h2>Rate &amp; Free-Time Portal</h2>
        <p>Enter the access code to continue.</p>
        <input
          autoFocus
          type="password"
          className={error ? "bad" : ""}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(false);
          }}
          placeholder="Access code"
        />
        {error && <p className="err-msg">Incorrect code. Try again.</p>}
        <button type="submit">Unlock</button>
      </form>
    </div>
  );
}

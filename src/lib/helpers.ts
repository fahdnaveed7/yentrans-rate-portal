import type { FreeTime, Port } from "./types";

export const CONTAINER_LABELS: Record<string, string> = {
  "20RF": "20' Reefer",
  "40HR": "40' HC Reefer",
  "20GP": "20' Dry",
  "40HC": "40' HC Dry",
};

export function containerLabel(code: string): string {
  return CONTAINER_LABELS[code] ?? code;
}

export type Validity = "valid" | "expiring" | "expired";

/** Classify validity relative to `today`. Expiring = within 7 days of expiry. */
export function validityStatus(validTo: string | null, today = new Date()): Validity {
  if (!validTo) return "valid";
  const end = new Date(validTo + "T23:59:59");
  const ms = end.getTime() - today.getTime();
  if (ms < 0) return "expired";
  if (ms < 7 * 24 * 60 * 60 * 1000) return "expiring";
  return "valid";
}

export function formatMoney(amount: number | null, currency = "USD"): string {
  if (amount == null) return "—";
  const prefix = currency === "USD" ? "$" : currency + " ";
  return prefix + amount.toLocaleString("en-US");
}

export function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d + "T00:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

export function freeTimeDays(ft: FreeTime): number | null {
  return (
    ft.combined_free_days ??
    ((ft.demurrage_free_days ?? 0) + (ft.detention_free_days ?? 0) || null)
  );
}

/**
 * Find the free-time entry that applies to a given carrier + destination.
 * Matches an exact POD first, then a region/country scope (China / Japan / US),
 * otherwise returns null (→ shown as tariff / on request).
 */
export function matchFreeTime(
  carrierCode: string | undefined,
  pod: Port | null,
  rows: FreeTime[],
): FreeTime | null {
  if (!carrierCode) return null;
  const mine = rows.filter((f) => f.carrier?.code === carrierCode);
  if (!mine.length) return null;

  const exact = mine.find((f) => f.pod?.id && pod && f.pod.id === pod.id);
  if (exact) return exact;

  const country = pod?.country ?? "";
  const scoped = mine.find((f) => {
    const s = (f.scope_label ?? "").toLowerCase();
    if (s.includes("china") && country === "China") return true;
    if (s.includes("japan") && country === "Japan") return true;
    if ((s.includes("us") || s.includes("tariff")) && country === "United States") return true;
    return false;
  });
  return scoped ?? null;
}

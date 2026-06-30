export interface Carrier {
  id: string;
  code: string;
  name: string;
  agent: string | null;
  color: string | null;
  schedule_url: string | null;
}

export interface Port {
  id: string;
  unlocode: string | null;
  name: string;
  country: string | null;
  region: string | null;
}

export interface ExtraCharge {
  code: string;
  label: string;
  amount: string;
}

export interface Rate {
  id: string;
  container_type: string;
  commodity: string | null;
  currency: string;
  amount: number | null;
  included_surcharges: string[] | null;
  excluded_surcharges: string[] | null;
  extra_charges: ExtraCharge[] | null;
  additionals: { code?: string; label: string; amount: number }[] | null;
  service_scope: string | null;
  routing: string | null;
  ts_port: string | null;
  transit_days: number | null;
  free_time_note: string | null;
  valid_from: string | null;
  valid_to: string | null;
  remarks: string | null;
  source_file: string | null;
  carrier: Carrier | null;
  pol: Port | null;
  pod: Port | null;
}

export interface FreeTime {
  id: string;
  scope_label: string | null;
  container_type: string | null;
  combined_free_days: number | null;
  demurrage_free_days: number | null;
  detention_free_days: number | null;
  buy_up_cost: string | null;
  conditions: string | null;
  valid_from: string | null;
  valid_to: string | null;
  remarks: string | null;
  source_file: string | null;
  carrier: Carrier | null;
  pod: Port | null;
}

export interface Surcharge {
  code: string;
  description: string | null;
  typical_value: string | null;
}

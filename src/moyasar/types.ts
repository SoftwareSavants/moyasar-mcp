export type PaymentStatus =
  | "initiated" | "paid" | "authorized" | "failed"
  | "refunded" | "captured" | "voided" | "verified";

export type InvoiceStatus =
  | "initiated" | "paid" | "failed" | "refunded"
  | "canceled" | "on_hold" | "expired" | "voided";

export interface PaymentSource {
  type: string;
  company?: string;
  name?: string;
  number?: string; // masked, e.g. "4111-11XX-XXXX-1111"
  transaction_url?: string;
  mobile?: string;
}

export interface Payment {
  id: string;
  status: PaymentStatus;
  amount: number;
  fee: number;
  currency: string;
  refunded: number;
  captured: number;
  description: string | null;
  amount_format: string;
  fee_format: string;
  refunded_format: string;
  captured_format: string;
  invoice_id: string | null;
  callback_url: string | null;
  created_at: string;
  updated_at: string;
  metadata: Record<string, string> | null;
  source: PaymentSource;
}

export interface ListMeta {
  current_page: number;
  next_page: number | null;
  prev_page: number | null;
  total_pages: number;
  total_count: number;
}

export interface PaymentListResponse {
  payments: Payment[];
  meta: ListMeta;
}

export interface Invoice {
  id: string;
  status: InvoiceStatus;
  amount: number;
  currency: string;
  description: string | null;
  amount_format: string;
  url: string;
  expired_at: string | null;
  created_at: string;
  updated_at: string;
  payments?: Payment[];
  metadata?: Record<string, string> | null;
}

export interface InvoiceListResponse {
  invoices: Invoice[];
  meta: ListMeta;
}

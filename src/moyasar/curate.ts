import { z } from "zod";
import type { Invoice, Payment } from "./types.js";

export const slimPaymentSchema = z.object({
  id: z.string(),
  status: z.string(),
  amount: z.number(),
  amount_format: z.string(),
  currency: z.string(),
  description: z.string().nullable(),
  refunded_format: z.string(),
  captured_format: z.string(),
  source: z.string(),
  transaction_url: z.string().optional(),
  invoice_id: z.string().nullable(),
  created_at: z.string(),
});
export type SlimPayment = z.infer<typeof slimPaymentSchema>;

export const slimInvoiceSchema = z.object({
  id: z.string(),
  status: z.string(),
  amount: z.number(),
  amount_format: z.string(),
  currency: z.string(),
  description: z.string().nullable(),
  url: z.string(),
  expired_at: z.string().nullable(),
  created_at: z.string(),
  paid_payment_id: z.string().optional(),
});
export type SlimInvoice = z.infer<typeof slimInvoiceSchema>;

export const accountSummarySchema = z.object({
  total_count: z.number(),
  total_volume_format: z.string(),
  counts_by_status: z.record(z.string(), z.number()),
  refund_rate_pct: z.number(),
  currency: z.string(),
});
export type AccountSummary = z.infer<typeof accountSummarySchema>;

function formatAmount(amount: number, currency: string): string {
  return `${(amount / 100).toFixed(2)} ${currency}`;
}

export function slimPayment(p: Payment): SlimPayment {
  const last4 = p.source.number?.slice(-4);
  const source =
    last4 !== undefined
      ? `${p.source.company ?? p.source.type} •••• ${last4}`
      : p.source.type;
  return {
    id: p.id,
    status: p.status,
    amount: p.amount,
    amount_format: p.amount_format,
    currency: p.currency,
    description: p.description,
    refunded_format: p.refunded_format,
    captured_format: p.captured_format,
    source,
    transaction_url:
      p.status === "initiated" ? p.source.transaction_url : undefined,
    invoice_id: p.invoice_id,
    created_at: p.created_at,
  };
}

export function slimInvoice(i: Invoice): SlimInvoice {
  const paid = i.payments?.find((p) => p.status === "paid");
  return {
    id: i.id,
    status: i.status,
    amount: i.amount,
    amount_format: i.amount_format,
    currency: i.currency,
    description: i.description,
    url: i.url,
    expired_at: i.expired_at,
    created_at: i.created_at,
    paid_payment_id: paid?.id,
  };
}

export function summarizePayments(payments: Payment[]): AccountSummary {
  const counts: Record<string, number> = {};
  let volume = 0;
  let refundedCount = 0;
  for (const p of payments) {
    counts[p.status] = (counts[p.status] ?? 0) + 1;
    const moneyMoved =
      p.status === "paid" ||
      p.status === "captured" ||
      p.status === "refunded" ||
      p.refunded > 0 ||
      p.captured > 0;
    if (moneyMoved) volume += p.amount;
    if (p.status === "refunded" || p.refunded > 0) refundedCount += 1;
  }
  const currency = payments[0]?.currency ?? "SAR";
  return {
    total_count: payments.length,
    total_volume_format: formatAmount(volume, currency),
    counts_by_status: counts,
    refund_rate_pct:
      payments.length === 0
        ? 0
        : Math.round((refundedCount / payments.length) * 100),
    currency,
  };
}

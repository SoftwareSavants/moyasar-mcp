import { describe, expect, it } from "vitest";
import { slimInvoice, slimPayment, summarizePayments } from "../src/moyasar/curate.js";
import type { Invoice, Payment } from "../src/moyasar/types.js";

const basePayment: Payment = {
  id: "pay_1", status: "paid", amount: 15000, fee: 375, currency: "SAR",
  refunded: 0, captured: 0, description: "Consultation", amount_format: "150.00 SAR",
  fee_format: "3.75 SAR", refunded_format: "0.00 SAR", captured_format: "0.00 SAR",
  invoice_id: "inv_1", callback_url: null, created_at: "2026-07-14T10:00:00Z",
  updated_at: "2026-07-14T10:00:00Z", metadata: null,
  source: { type: "creditcard", company: "visa", number: "4111-11XX-XXXX-1111" },
};

describe("slimPayment", () => {
  it("summarizes card source as brand + last4", () => {
    expect(slimPayment(basePayment).source).toBe("visa •••• 1111");
  });

  it("falls back to source type when no card number", () => {
    const p = { ...basePayment, source: { type: "stcpay" } };
    expect(slimPayment(p).source).toBe("stcpay");
  });

  it("only includes transaction_url while payment is initiated", () => {
    const initiated = {
      ...basePayment,
      status: "initiated" as const,
      source: { ...basePayment.source, transaction_url: "https://3ds.example" },
    };
    expect(slimPayment(initiated).transaction_url).toBe("https://3ds.example");
    expect(slimPayment(basePayment).transaction_url).toBeUndefined();
  });
});

describe("slimInvoice", () => {
  it("extracts the paid payment id when present", () => {
    const invoice: Invoice = {
      id: "inv_1", status: "paid", amount: 15000, currency: "SAR",
      description: "Consultation", amount_format: "150.00 SAR",
      url: "https://moyasar.com/i/inv_1", expired_at: null,
      created_at: "2026-07-14T10:00:00Z", updated_at: "2026-07-14T10:05:00Z",
      payments: [basePayment],
    };
    const slim = slimInvoice(invoice);
    expect(slim.paid_payment_id).toBe("pay_1");
    expect(slim.url).toBe("https://moyasar.com/i/inv_1");
  });
});

describe("summarizePayments", () => {
  it("computes counts, volume and refund rate", () => {
    const refunded: Payment = {
      ...basePayment, id: "pay_2", status: "refunded", refunded: 15000,
    };
    const summary = summarizePayments([basePayment, refunded]);
    expect(summary.total_count).toBe(2);
    expect(summary.counts_by_status).toEqual({ paid: 1, refunded: 1 });
    expect(summary.total_volume_format).toBe("300.00 SAR");
    expect(summary.refund_rate_pct).toBe(50);
  });

  it("handles an empty account", () => {
    const summary = summarizePayments([]);
    expect(summary.total_count).toBe(0);
    expect(summary.refund_rate_pct).toBe(0);
  });

  it("excludes failed and initiated payments from volume but keeps them in counts", () => {
    const refunded: Payment = {
      ...basePayment, id: "pay_2", status: "refunded", refunded: 15000,
    };
    const failed: Payment = {
      ...basePayment, id: "pay_3", status: "failed", amount: 99999,
    };
    const initiated: Payment = {
      ...basePayment, id: "pay_4", status: "initiated", amount: 88888,
    };
    const summary = summarizePayments([basePayment, refunded, failed, initiated]);
    expect(summary.total_count).toBe(4);
    expect(summary.counts_by_status).toEqual({
      paid: 1, refunded: 1, failed: 1, initiated: 1,
    });
    expect(summary.total_volume_format).toBe("300.00 SAR");
  });
});

import { describe, expect, it, vi } from "vitest";
import { MoyasarClient } from "../src/moyasar/client.js";
import { MoyasarApiError } from "../src/moyasar/errors.js";

const PAYMENT = {
  id: "pay_1", status: "paid", amount: 15000, fee: 0, currency: "SAR",
  refunded: 0, captured: 0, description: "test", amount_format: "150.00 SAR",
  fee_format: "0.00 SAR", refunded_format: "0.00 SAR", captured_format: "0.00 SAR",
  invoice_id: null, callback_url: null, created_at: "2026-07-14T00:00:00Z",
  updated_at: "2026-07-14T00:00:00Z", metadata: null,
  source: { type: "creditcard", company: "visa", number: "4111-11XX-XXXX-1111" },
};

function mockFetch(status: number, body: unknown) {
  return vi.fn(async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  ) as unknown as typeof fetch;
}

describe("MoyasarClient", () => {
  it("sends basic auth with empty password", async () => {
    const fetchFn = mockFetch(200, PAYMENT);
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await client.fetchPayment("pay_1");
    const [url, init] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.moyasar.com/v1/payments/pay_1");
    const auth = (init.headers as Record<string, string>).Authorization;
    expect(auth).toBe(`Basic ${Buffer.from("sk_test_abc:").toString("base64")}`);
  });

  it("serializes list filters as query params", async () => {
    const fetchFn = mockFetch(200, { payments: [PAYMENT], meta: { current_page: 1, next_page: null, prev_page: null, total_pages: 1, total_count: 1 } });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    const result = await client.listPayments({ status: "paid", page: 2 });
    const [url] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [string];
    expect(url).toContain("/payments?");
    expect(url).toContain("status=paid");
    expect(url).toContain("page=2");
    expect(result.payments).toHaveLength(1);
  });

  it("POSTs refund with optional amount", async () => {
    const fetchFn = mockFetch(200, { ...PAYMENT, status: "refunded" });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await client.refundPayment("pay_1", 5000);
    const [url, init] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.moyasar.com/v1/payments/pay_1/refund");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ amount: 5000 });
  });

  it("POSTs capture with optional amount", async () => {
    const fetchFn = mockFetch(200, { ...PAYMENT, status: "captured" });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await client.capturePayment("pay_1", 5000);
    const [url, init] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.moyasar.com/v1/payments/pay_1/capture");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ amount: 5000 });
  });

  it("PUTs invoice cancel to /invoices/{id}/cancel", async () => {
    const fetchFn = mockFetch(200, { id: "inv_1", status: "canceled" });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await client.cancelInvoice("inv_1");
    const [url, init] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.moyasar.com/v1/invoices/inv_1/cancel");
    expect(init.method).toBe("PUT");
  });

  it("throws MoyasarApiError with guidance on API errors", async () => {
    const fetchFn = mockFetch(404, { message: "not found" });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await expect(client.fetchPayment("nope")).rejects.toThrowError(MoyasarApiError);
    await expect(client.fetchPayment("nope")).rejects.toThrowError(/moyasar_list_payments/);
  });
});

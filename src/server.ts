import { McpServer } from "skybridge/server";
import { z } from "zod";
import { resolveApiKey } from "./config.js";
import { MoyasarClient } from "./moyasar/client.js";
import {
  accountSummarySchema,
  slimInvoice,
  slimInvoiceSchema,
  slimPayment,
  slimPaymentSchema,
  summarizePayments,
} from "./moyasar/curate.js";
import { runTool } from "./tool-runner.js";

const client = () => new MoyasarClient(resolveApiKey());

const AMOUNT_DESC =
  "Amount as a positive integer in the smallest currency unit (halalas): 15000 = 150.00 SAR. Minimum 100.";
const listMetaSchema = z.object({ total_count: z.number(), page: z.number() });
const errorField = { error: z.string().optional() };

const server = new McpServer({ name: "moyasar", version: "0.1.0" }, {})
  .registerTool(
    {
      name: "moyasar_create_payment_link",
      title: "Create Payment Link",
      description:
        "Create a Moyasar hosted payment link (invoice) and get back a URL anyone can open to pay. Use this whenever a human needs to pay — never collect card numbers in chat. Returns the link URL, status and expiry. On failure, the result explains what to fix.",
      inputSchema: {
        amount: z.number().int().min(100).describe(AMOUNT_DESC),
        currency: z.string().length(3).default("SAR").describe("ISO-4217 code, e.g. SAR"),
        description: z.string().describe("Shown to the payer on the checkout page"),
        expires_in_hours: z.number().int().min(1).max(720).optional()
          .describe("Optional link expiry in hours from now"),
      },
      outputSchema: { invoice: slimInvoiceSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
      view: { component: "payment-link-create" },
    },
    async ({ amount, currency, description, expires_in_hours }) =>
      runTool(
        (d) => `Payment link created: ${d.invoice?.url} (${d.invoice?.amount_format}).`,
        async () => ({
          invoice: slimInvoice(
            await client().createInvoice({
              amount,
              currency,
              description,
              expired_at:
                expires_in_hours === undefined
                  ? undefined
                  : new Date(Date.now() + expires_in_hours * 3_600_000).toISOString(),
            }),
          ),
        }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_fetch_invoice",
      title: "Check Payment Link",
      description:
        "Fetch a payment link (invoice) by ID to check whether it has been paid. Status 'paid' means money was collected; 'initiated' means not paid yet. Use after moyasar_create_payment_link to poll for payment.",
      inputSchema: { invoice_id: z.string().describe("Invoice ID (UUID) from moyasar_create_payment_link") },
      outputSchema: { invoice: slimInvoiceSchema.optional(), ...errorField },
      annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
      view: { component: "payment-link-fetch" },
    },
    async ({ invoice_id }) =>
      runTool(
        (d) => `Invoice ${d.invoice?.id} is ${d.invoice?.status}.`,
        async () => ({ invoice: slimInvoice(await client().fetchInvoice(invoice_id)) }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_list_invoices",
      title: "List Payment Links",
      description:
        "List payment links (invoices) on the account, newest first, 20 per page. Use to find invoice IDs or review outstanding links.",
      inputSchema: { page: z.number().int().min(1).default(1) },
      outputSchema: { invoices: z.array(slimInvoiceSchema).optional(), meta: listMetaSchema.optional(), ...errorField },
      annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
      view: { component: "invoices" },
    },
    async ({ page }) =>
      runTool(
        (d) => `Found ${d.meta?.total_count ?? 0} payment links.`,
        async () => {
          const res = await client().listInvoices(page);
          return {
            invoices: res.invoices.map(slimInvoice),
            meta: { total_count: res.meta.total_count, page: res.meta.current_page },
          };
        },
      ),
  )
  .registerTool(
    {
      name: "moyasar_cancel_invoice",
      title: "Cancel Payment Link",
      description:
        "Cancel an unpaid payment link so it can no longer be paid. Only 'initiated' invoices can be canceled — if the invoice is already paid, refund its payment with moyasar_create_refund instead.",
      inputSchema: { invoice_id: z.string().describe("Invoice ID (UUID) to cancel") },
      outputSchema: { invoice: slimInvoiceSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: true },
      view: { component: "payment-link-cancel" },
    },
    async ({ invoice_id }) =>
      runTool(
        (d) => `Invoice ${d.invoice?.id} is now ${d.invoice?.status}.`,
        async () => ({ invoice: slimInvoice(await client().cancelInvoice(invoice_id)) }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_create_payment",
      title: "Create Card Payment",
      description:
        "Charge a card directly through the API. DEMO/TEST ONLY: use Moyasar test cards (e.g. 4111111111111111, any future expiry, any CVC) — real card numbers must never be sent through chat; for human payers use moyasar_create_payment_link instead. Set manual=true to authorize without capturing (then use moyasar_capture_payment or moyasar_void_payment). If the result status is 'initiated', 3-D Secure is pending at transaction_url.",
      inputSchema: {
        amount: z.number().int().min(100).describe(AMOUNT_DESC),
        currency: z.string().length(3).default("SAR"),
        description: z.string().optional(),
        card_name: z.string().describe("Cardholder name"),
        card_number: z.string().describe("Test card number, digits only"),
        card_month: z.string().describe("Expiry month, e.g. '12'"),
        card_year: z.string().describe("Expiry year, e.g. '2030'"),
        card_cvc: z.string().describe("3-4 digit CVC"),
        manual: z.boolean().default(false).describe("true = authorize only (hold funds)"),
      },
      outputSchema: { payment: slimPaymentSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
      view: { component: "payment-create" },
    },
    async (input) =>
      runTool(
        (d) => `Payment ${d.payment?.id}: ${d.payment?.status} (${d.payment?.amount_format}).`,
        async () => ({
          payment: slimPayment(
            await client().createPayment({
              amount: input.amount,
              currency: input.currency,
              description: input.description,
              callback_url: "https://moyasar-mcp-demo.invalid/callback",
              source: {
                type: "creditcard",
                name: input.card_name,
                number: input.card_number,
                month: input.card_month,
                year: input.card_year,
                cvc: input.card_cvc,
                manual: input.manual,
              },
            }),
          ),
        }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_fetch_payment",
      title: "Check Payment",
      description:
        "Fetch a single payment by ID to check its current status, amounts refunded/captured, and source. Use moyasar_list_payments first if you don't have an ID.",
      inputSchema: { payment_id: z.string().describe("Payment ID (UUID)") },
      outputSchema: { payment: slimPaymentSchema.optional(), ...errorField },
      annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
      view: { component: "payment-fetch" },
    },
    async ({ payment_id }) =>
      runTool(
        (d) => `Payment ${d.payment?.id} is ${d.payment?.status}.`,
        async () => ({ payment: slimPayment(await client().fetchPayment(payment_id)) }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_list_payments",
      title: "List Transactions",
      description:
        "List payments (transactions) newest first, 20 per page, optionally filtered by status and creation date. Statuses: initiated, paid, authorized, failed, refunded, captured, voided.",
      inputSchema: {
        page: z.number().int().min(1).default(1),
        status: z.enum(["initiated", "paid", "authorized", "failed", "refunded", "captured", "voided"]).optional(),
        created_after: z.string().optional().describe("ISO 8601 timestamp lower bound"),
        created_before: z.string().optional().describe("ISO 8601 timestamp upper bound"),
      },
      outputSchema: { payments: z.array(slimPaymentSchema).optional(), meta: listMetaSchema.optional(), ...errorField },
      annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
      view: { component: "transactions" },
    },
    async ({ page, status, created_after, created_before }) =>
      runTool(
        (d) => `Found ${d.meta?.total_count ?? 0} payments.`,
        async () => {
          const res = await client().listPayments({
            page,
            status,
            "created[gt]": created_after,
            "created[lt]": created_before,
          });
          return {
            payments: res.payments.map(slimPayment),
            meta: { total_count: res.meta.total_count, page: res.meta.current_page },
          };
        },
      ),
  )
  .registerTool(
    {
      name: "moyasar_create_refund",
      title: "Refund Payment",
      description:
        "Refund a paid or captured payment, fully (omit amount) or partially (amount in halalas). Only 'paid' or 'captured' payments can be refunded — check status with moyasar_fetch_payment first. For an unpaid link use moyasar_cancel_invoice; for an uncaptured authorization use moyasar_void_payment.",
      inputSchema: {
        payment_id: z.string().describe("Payment ID (UUID) to refund"),
        amount: z.number().int().min(100).optional().describe(`Partial refund. ${AMOUNT_DESC} Omit for full refund.`),
      },
      outputSchema: { payment: slimPaymentSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: true },
      view: { component: "payment-refund" },
    },
    async ({ payment_id, amount }) =>
      runTool(
        (d) => `Refund complete: payment ${d.payment?.id} is ${d.payment?.status}, refunded ${d.payment?.refunded_format}.`,
        async () => ({ payment: slimPayment(await client().refundPayment(payment_id, amount)) }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_capture_payment",
      title: "Capture Authorized Payment",
      description:
        "Capture funds held by a manual authorization (payment status 'authorized'). Omit amount to capture the full authorized amount (fetched automatically). Fails for payments in any other status.",
      inputSchema: {
        payment_id: z.string().describe("Authorized payment ID (UUID)"),
        amount: z.number().int().min(100).optional().describe(`Partial capture. ${AMOUNT_DESC} Omit for full capture.`),
      },
      outputSchema: { payment: slimPaymentSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
      view: { component: "payment-capture" },
    },
    async ({ payment_id, amount }) =>
      runTool(
        (d) => `Captured ${d.payment?.captured_format} on payment ${d.payment?.id}.`,
        async () => {
          const c = client();
          const captureAmount =
            amount ?? (await c.fetchPayment(payment_id)).amount;
          return { payment: slimPayment(await c.capturePayment(payment_id, captureAmount)) };
        },
      ),
  )
  .registerTool(
    {
      name: "moyasar_void_payment",
      title: "Void Authorized Payment",
      description:
        "Release a hold placed by a manual authorization without charging the customer (payment status 'authorized'). Use moyasar_create_refund instead if funds were already captured.",
      inputSchema: { payment_id: z.string().describe("Authorized payment ID (UUID)") },
      outputSchema: { payment: slimPaymentSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: true },
      view: { component: "payment-void" },
    },
    async ({ payment_id }) =>
      runTool(
        (d) => `Authorization released: payment ${d.payment?.id} is ${d.payment?.status}.`,
        async () => ({ payment: slimPayment(await client().voidPayment(payment_id)) }),
      ),
  )
  .registerTool(
    {
      name: "moyasar_get_account_summary",
      title: "Account Summary",
      description:
        "Summarize recent account activity: payment counts by status, total volume, and refund rate over the last N days (default 7, first page of results). Use for 'how is the account doing' style questions.",
      inputSchema: {
        days: z.number().int().min(1).max(90).default(7).describe("Look-back window in days"),
      },
      outputSchema: { summary: accountSummarySchema.optional(), ...errorField },
      annotations: { readOnlyHint: true, openWorldHint: true, destructiveHint: false },
      view: { component: "account-summary" },
    },
    async ({ days }) =>
      runTool(
        (d) =>
          `Last ${days} days: ${d.summary?.total_count} payments, ${d.summary?.total_volume_format} volume, ${d.summary?.refund_rate_pct}% refund rate.`,
        async () => {
          const since = new Date(Date.now() - days * 86_400_000).toISOString();
          const res = await client().listPayments({ "created[gt]": since });
          return { summary: summarizePayments(res.payments) };
        },
      ),
  );

export default await server.run();
export type AppType = typeof server;

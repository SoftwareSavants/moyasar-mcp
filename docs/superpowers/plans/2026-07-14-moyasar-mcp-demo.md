# Moyasar MCP Server Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Skybridge MCP app exposing 11 `moyasar_*` tools against Moyasar's sandbox API, each paired with a React widget, demo-ready in Claude via tunnel.

**Architecture:** Thin tool handlers in `server.ts` delegate to a hand-rolled typed Moyasar REST client (`src/moyasar/client.ts`). A curation layer strips raw API responses down to agent-relevant fields. Views in `views/` render structuredContent via Skybridge's generated `useToolInfo` hook.

**Tech Stack:** Skybridge (TypeScript, ESM), zod, React, `qrcode.react`, Vitest, tsx (for the smoke script).

**Spec:** `docs/superpowers/specs/2026-07-14-moyasar-mcp-demo-design.md` — read it before starting.

## Global Constraints

- TypeScript strict mode, no `any`, ESM-only, `.js` extensions on relative imports (Skybridge convention).
- All tool names prefixed `moyasar_`; total tool count stays at 11.
- Tool descriptions are agent prompts: state when to use the tool, argument formats, and what to do on failure.
- Never return raw Moyasar JSON from a tool — only curated shapes from `src/moyasar/curate.ts`.
- Errors are returned as guidance strings in tool output, never thrown to the MCP layer.
- API key: env `MOYASAR_SECRET_KEY`, format `sk_test_*`/`sk_live_*`; `sk_live_` refused unless `ALLOW_LIVE=true`. Never hardcode keys anywhere, including tests (use `sk_test_fake123` style fixtures).
- Amounts are integers in the smallest currency unit (halalas); every tool description for an amount field says so with an example (`15000 = 150.00 SAR`).
- Moyasar base URL: `https://api.moyasar.com/v1`, HTTP Basic auth (key as username, empty password).

## File Structure

```
moyasar-mcp/
  server.ts                  # McpServer + 11 registerTool calls (thin)
  helpers.ts                 # generateHelpers<AppType> (scaffold provides; verify)
  src/
    config.ts                # resolveApiKey: env + format + live-key guard
    moyasar/
      types.ts               # Moyasar API response types
      errors.ts              # MoyasarApiError + HTTP→guidance translation
      client.ts              # MoyasarClient: request core + 10 endpoint methods
      curate.ts              # SlimPayment/SlimInvoice/summary + zod schemas
  views/
    payment-link.tsx         # invoice card + QR (create/fetch invoice)
    payment-status.tsx       # payment card (create/fetch/refund/capture/void)
    transactions.tsx         # payments table
    invoices.tsx             # invoices table
    account-summary.tsx      # stat tiles
    ui.tsx                   # shared: StatusBadge, Card, colors
  tests/
    config.test.ts
    errors.test.ts
    client.test.ts
    curate.test.ts
  scripts/smoke.ts           # sandbox smoke script (skips without key)
  DEMO.md
  README.md
```

**Note on scaffold drift:** Task 1 scaffolds with `npm create skybridge@latest`. If the generated layout differs (e.g. `src/server.ts` instead of root `server.ts`), follow the scaffold's layout and adjust paths in later tasks accordingly — the module boundaries stay the same.

---

### Task 1: Scaffold Skybridge app

**Files:**
- Create: entire Skybridge scaffold (server.ts, views/, helpers.ts, package.json, tsconfig, vite config)
- Modify: `package.json` (add deps + test script)

**Interfaces:**
- Produces: a running Skybridge dev server; `npm test` runs Vitest; deps `zod`, `qrcode.react`, `vitest`, `tsx` installed.

- [ ] **Step 1: Scaffold into the existing repo**

The repo already exists at `OpenSource/moyasar-mcp` (contains `docs/` and `.git`). Scaffold in a sibling temp dir and merge:

```bash
cd /Users/abdulrahman/Desktop/SoftwareSavants/OpenSource
npm create skybridge@latest moyasar-mcp-scaffold -- --yes
# If the CLI is interactive: app name "moyasar-mcp", plain/starter template, npm.
rsync -a --exclude .git moyasar-mcp-scaffold/ moyasar-mcp/
rm -rf moyasar-mcp-scaffold
cd moyasar-mcp && npm install
```

- [ ] **Step 2: Verify dev server boots**

Run: `npm run dev` — expect the DevTools URL (http://localhost:3000) to be printed and reachable. Ctrl-C after confirming. Note the actual locations of `server.ts`, `helpers.ts`, `views/` for later tasks.

- [ ] **Step 3: Add dependencies and test script**

```bash
npm install qrcode.react
npm install -D vitest tsx
npm pkg set scripts.test="vitest run" scripts.smoke="tsx scripts/smoke.ts"
# zod ships with the scaffold; if missing: npm install zod
```

- [ ] **Step 4: Verify vitest runs**

Run: `npx vitest run` — expect "no test files found" (exit code may be non-zero; that's fine).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: scaffold skybridge app with vitest"
```

---

### Task 2: Config — API key resolution

**Files:**
- Create: `src/config.ts`
- Test: `tests/config.test.ts`

**Interfaces:**
- Produces: `resolveApiKey(override?: string, env?: Record<string, string | undefined>): string` and `class ConfigError extends Error`. Throws `ConfigError` with guidance text (these messages ARE the tool output on failure — write them for an agent to read).

- [ ] **Step 1: Write the failing test**

```ts
// tests/config.test.ts
import { describe, expect, it } from "vitest";
import { ConfigError, resolveApiKey } from "../src/config.js";

describe("resolveApiKey", () => {
  it("returns the env key when set", () => {
    expect(resolveApiKey(undefined, { MOYASAR_SECRET_KEY: "sk_test_abc123" })).toBe(
      "sk_test_abc123",
    );
  });

  it("prefers an explicit override over env", () => {
    expect(
      resolveApiKey("sk_test_override", { MOYASAR_SECRET_KEY: "sk_test_env" }),
    ).toBe("sk_test_override");
  });

  it("throws guidance when no key is configured", () => {
    expect(() => resolveApiKey(undefined, {})).toThrowError(ConfigError);
    expect(() => resolveApiKey(undefined, {})).toThrowError(/MOYASAR_SECRET_KEY/);
  });

  it("rejects malformed keys", () => {
    expect(() => resolveApiKey("pk_test_abc123", {})).toThrowError(/secret key/i);
  });

  it("rejects live keys without ALLOW_LIVE", () => {
    expect(() => resolveApiKey("sk_live_abc123", {})).toThrowError(/test mode/i);
  });

  it("allows live keys when ALLOW_LIVE=true", () => {
    expect(resolveApiKey("sk_live_abc123", { ALLOW_LIVE: "true" })).toBe(
      "sk_live_abc123",
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/config.test.ts` — expect FAIL: cannot find module `../src/config.js`.

- [ ] **Step 3: Implement**

```ts
// src/config.ts
export class ConfigError extends Error {}

const KEY_PATTERN = /^sk_(test|live)_[A-Za-z0-9]+$/;

export function resolveApiKey(
  override?: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const key = override ?? env.MOYASAR_SECRET_KEY;
  if (!key) {
    throw new ConfigError(
      "No Moyasar API key configured. Set the MOYASAR_SECRET_KEY environment variable to a sandbox secret key (sk_test_...) and restart the server.",
    );
  }
  if (!KEY_PATTERN.test(key)) {
    throw new ConfigError(
      "Invalid Moyasar API key format. Expected a secret key starting with sk_test_ (sandbox) or sk_live_ (production). Publishable keys (pk_...) cannot be used by this server.",
    );
  }
  if (key.startsWith("sk_live_") && env.ALLOW_LIVE !== "true") {
    throw new ConfigError(
      "Live key rejected: this demo only runs against Moyasar test mode so no real money can move. Use an sk_test_ key, or set ALLOW_LIVE=true to explicitly opt in.",
    );
  }
  return key;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/config.test.ts` — expect 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/config.ts tests/config.test.ts
git commit -m "feat: api key resolution with live-key guard"
```

---

### Task 3: Moyasar types + error translation

**Files:**
- Create: `src/moyasar/types.ts`, `src/moyasar/errors.ts`
- Test: `tests/errors.test.ts`

**Interfaces:**
- Produces: types `Payment`, `Invoice`, `PaymentListResponse`, `InvoiceListResponse`, `ListMeta`, `PaymentStatus`, `InvoiceStatus`; `class MoyasarApiError extends Error { status: number }`; `toApiError(status: number, body: unknown): MoyasarApiError`.

- [ ] **Step 1: Write the types (no test — pure declarations)**

```ts
// src/moyasar/types.ts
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
```

- [ ] **Step 2: Write the failing test for error translation**

```ts
// tests/errors.test.ts
import { describe, expect, it } from "vitest";
import { MoyasarApiError, toApiError } from "../src/moyasar/errors.js";

describe("toApiError", () => {
  it("translates 401 into key guidance", () => {
    const err = toApiError(401, { message: "Unauthorized" });
    expect(err).toBeInstanceOf(MoyasarApiError);
    expect(err.status).toBe(401);
    expect(err.message).toMatch(/API key is missing or invalid/);
    expect(err.message).toMatch(/MOYASAR_SECRET_KEY/);
  });

  it("translates 404 into lookup guidance", () => {
    const err = toApiError(404, { message: "Not found" });
    expect(err.message).toMatch(/not found/i);
    expect(err.message).toMatch(/moyasar_list_payments or moyasar_list_invoices/);
  });

  it("flattens validation errors into readable sentences", () => {
    const err = toApiError(400, {
      message: "Validation failed",
      errors: { amount: ["must be greater than or equal to 100"], currency: ["is invalid"] },
    });
    expect(err.message).toMatch(/amount must be greater than or equal to 100/);
    expect(err.message).toMatch(/currency is invalid/);
  });

  it("keeps Moyasar's message when there are no field errors", () => {
    const err = toApiError(400, { message: "Insufficient funds for refund" });
    expect(err.message).toMatch(/Insufficient funds for refund/);
  });

  it("handles 5xx and non-JSON bodies", () => {
    const err = toApiError(502, undefined);
    expect(err.message).toMatch(/temporarily unavailable/i);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/errors.test.ts` — expect FAIL: cannot find module `../src/moyasar/errors.js`.

- [ ] **Step 4: Implement**

```ts
// src/moyasar/errors.ts
export class MoyasarApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export function toApiError(status: number, body: unknown): MoyasarApiError {
  const parsed: ErrorBody =
    typeof body === "object" && body !== null ? (body as ErrorBody) : {};

  if (status === 401) {
    return new MoyasarApiError(
      status,
      "Authentication failed — the API key is missing or invalid. Set MOYASAR_SECRET_KEY to a valid sk_test_ key and restart the server.",
    );
  }
  if (status === 404) {
    return new MoyasarApiError(
      status,
      "Resource not found. Check the ID — use moyasar_list_payments or moyasar_list_invoices to find valid IDs.",
    );
  }
  if (status >= 500) {
    return new MoyasarApiError(
      status,
      "Moyasar's API is temporarily unavailable. Wait a moment and retry the same call.",
    );
  }

  const fieldErrors = Object.entries(parsed.errors ?? {}).map(
    ([field, messages]) => `${field} ${messages.join(" and ")}`,
  );
  const detail =
    fieldErrors.length > 0 ? fieldErrors.join("; ") : (parsed.message ?? "Request rejected");
  return new MoyasarApiError(status, `Moyasar rejected the request: ${detail}.`);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/errors.test.ts` — expect 5 passed.

- [ ] **Step 6: Commit**

```bash
git add src/moyasar/types.ts src/moyasar/errors.ts tests/errors.test.ts
git commit -m "feat: moyasar types and error-to-guidance translation"
```

---

### Task 4: Moyasar client

**Files:**
- Create: `src/moyasar/client.ts`
- Test: `tests/client.test.ts`

**Interfaces:**
- Consumes: `toApiError` (Task 3), types (Task 3).
- Produces: `class MoyasarClient` with constructor `(apiKey: string, fetchFn?: typeof fetch, baseUrl?: string)` and methods:
  - `createPayment(params: CreatePaymentParams): Promise<Payment>`
  - `fetchPayment(id: string): Promise<Payment>`
  - `listPayments(filters?: ListPaymentFilters): Promise<PaymentListResponse>`
  - `refundPayment(id: string, amount?: number): Promise<Payment>`
  - `capturePayment(id: string, amount?: number): Promise<Payment>`
  - `voidPayment(id: string): Promise<Payment>`
  - `createInvoice(params: CreateInvoiceParams): Promise<Invoice>`
  - `fetchInvoice(id: string): Promise<Invoice>`
  - `listInvoices(page?: number): Promise<InvoiceListResponse>`
  - `cancelInvoice(id: string): Promise<Invoice>`
  - Exported param types: `CreatePaymentParams { amount: number; currency: string; description?: string; callback_url: string; source: { type: "creditcard"; name: string; number: string; month: string; year: string; cvc: string; manual?: boolean } }`, `CreateInvoiceParams { amount: number; currency: string; description: string; success_url?: string; expired_at?: string }`, `ListPaymentFilters { page?: number; status?: string; "created[gt]"?: string; "created[lt]"?: string }`

- [ ] **Step 1: Write the failing test**

```ts
// tests/client.test.ts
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

  it("POSTs invoice cancel to /invoices/{id}/cancel", async () => {
    const fetchFn = mockFetch(200, { id: "inv_1", status: "canceled" });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await client.cancelInvoice("inv_1");
    const [url, init] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.moyasar.com/v1/invoices/inv_1/cancel");
    expect(init.method).toBe("POST");
  });

  it("throws MoyasarApiError with guidance on API errors", async () => {
    const fetchFn = mockFetch(404, { message: "not found" });
    const client = new MoyasarClient("sk_test_abc", fetchFn);
    await expect(client.fetchPayment("nope")).rejects.toThrowError(MoyasarApiError);
    await expect(client.fetchPayment("nope")).rejects.toThrowError(/moyasar_list_payments/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/client.test.ts` — expect FAIL: cannot find module `../src/moyasar/client.js`.

- [ ] **Step 3: Implement**

```ts
// src/moyasar/client.ts
import { toApiError } from "./errors.js";
import type {
  Invoice,
  InvoiceListResponse,
  Payment,
  PaymentListResponse,
} from "./types.js";

export interface CreatePaymentParams {
  amount: number;
  currency: string;
  description?: string;
  callback_url: string;
  source: {
    type: "creditcard";
    name: string;
    number: string;
    month: string;
    year: string;
    cvc: string;
    manual?: boolean;
  };
}

export interface CreateInvoiceParams {
  amount: number;
  currency: string;
  description: string;
  success_url?: string;
  expired_at?: string;
}

export interface ListPaymentFilters {
  page?: number;
  status?: string;
  "created[gt]"?: string;
  "created[lt]"?: string;
}

export class MoyasarClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly baseUrl: string = "https://api.moyasar.com/v1",
  ) {}

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    options: { query?: Record<string, string | number | undefined>; body?: unknown } = {},
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const response = await this.fetchFn(url.toString(), {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.apiKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) throw toApiError(response.status, body);
    return body as T;
  }

  createPayment(params: CreatePaymentParams): Promise<Payment> {
    return this.request("POST", "/payments", { body: params });
  }

  fetchPayment(id: string): Promise<Payment> {
    return this.request("GET", `/payments/${id}`);
  }

  listPayments(filters: ListPaymentFilters = {}): Promise<PaymentListResponse> {
    return this.request("GET", "/payments", { query: { ...filters } });
  }

  refundPayment(id: string, amount?: number): Promise<Payment> {
    return this.request("POST", `/payments/${id}/refund`, {
      body: amount === undefined ? {} : { amount },
    });
  }

  capturePayment(id: string, amount?: number): Promise<Payment> {
    return this.request("POST", `/payments/${id}/capture`, {
      body: amount === undefined ? {} : { amount },
    });
  }

  voidPayment(id: string): Promise<Payment> {
    return this.request("POST", `/payments/${id}/void`, { body: {} });
  }

  createInvoice(params: CreateInvoiceParams): Promise<Invoice> {
    return this.request("POST", "/invoices", { body: params });
  }

  fetchInvoice(id: string): Promise<Invoice> {
    return this.request("GET", `/invoices/${id}`);
  }

  listInvoices(page?: number): Promise<InvoiceListResponse> {
    return this.request("GET", "/invoices", { query: { page } });
  }

  cancelInvoice(id: string): Promise<Invoice> {
    return this.request("POST", `/invoices/${id}/cancel`, { body: {} });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/client.test.ts` — expect 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/moyasar/client.ts tests/client.test.ts
git commit -m "feat: typed moyasar rest client"
```

---

### Task 5: Curation layer

**Files:**
- Create: `src/moyasar/curate.ts`
- Test: `tests/curate.test.ts`

**Interfaces:**
- Consumes: `Payment`, `Invoice` types (Task 3).
- Produces:
  - `slimPayment(p: Payment): SlimPayment` — `{ id, status, amount, amount_format, currency, description, refunded_format, captured_format, source, transaction_url, invoice_id, created_at }` where `source` is a human string like `"visa •••• 1111"` and `transaction_url` only present when status is `initiated`.
  - `slimInvoice(i: Invoice): SlimInvoice` — `{ id, status, amount, amount_format, currency, description, url, expired_at, created_at, paid_payment_id }`.
  - `summarizePayments(payments: Payment[]): AccountSummary` — `{ total_count, total_volume_format, counts_by_status: Record<string, number>, refund_rate_pct, currency }`.
  - zod schemas for each shape, exported as `slimPaymentSchema`, `slimInvoiceSchema`, `accountSummarySchema` (used by server.ts outputSchema).

- [ ] **Step 1: Write the failing test**

```ts
// tests/curate.test.ts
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/curate.test.ts` — expect FAIL: cannot find module.

- [ ] **Step 3: Implement**

```ts
// src/moyasar/curate.ts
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
    volume += p.amount;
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/curate.test.ts` — expect 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/moyasar/curate.ts tests/curate.test.ts
git commit -m "feat: response curation layer"
```

---

### Task 6: Register the 11 tools

**Files:**
- Modify: `server.ts` (replace scaffold example tools)
- Test: `tests/tools.test.ts`

**Interfaces:**
- Consumes: `resolveApiKey` (Task 2), `MoyasarClient` (Task 4), curation (Task 5).
- Produces: `AppType` export consumed by `helpers.ts`; view component names consumed by Task 7: `payment-link`, `payment-status`, `transactions`, `invoices`, `account-summary`.

**Implementation notes for this task:**
- Keep the scaffold's `McpServer` construction/run pattern exactly; only replace the tools.
- Every handler follows one pattern: build client → call → curate → return; wrap in `runTool` so errors become `{ content: <guidance>, structuredContent: { error } }`.
- Output schemas wrap data as optional + `error` optional, so error returns still satisfy the schema.

- [ ] **Step 1: Write the failing test for the shared handler wrapper**

Extract the wrapper to `src/tool-runner.ts` so it's testable without an MCP host:

```ts
// tests/tools.test.ts
import { describe, expect, it } from "vitest";
import { runTool } from "../src/tool-runner.js";
import { MoyasarApiError } from "../src/moyasar/errors.js";

describe("runTool", () => {
  it("returns content and structuredContent on success", async () => {
    const result = await runTool("done", async () => ({ payment: { id: "pay_1" } }));
    expect(result.content).toBe("done");
    expect(result.structuredContent).toEqual({ payment: { id: "pay_1" } });
  });

  it("supports a content function derived from data", async () => {
    const result = await runTool(
      (data: { count: number }) => `Found ${data.count} payments.`,
      async () => ({ count: 3 }),
    );
    expect(result.content).toBe("Found 3 payments.");
  });

  it("converts MoyasarApiError into guidance output, never throws", async () => {
    const result = await runTool("unused", async () => {
      throw new MoyasarApiError(404, "Resource not found. Use moyasar_list_payments.");
    });
    expect(result.content).toMatch(/Resource not found/);
    expect(result.structuredContent).toEqual({
      error: "Resource not found. Use moyasar_list_payments.",
    });
  });

  it("converts unexpected errors into a generic guidance string", async () => {
    const result = await runTool("unused", async () => {
      throw new Error("boom");
    });
    expect(result.content).toMatch(/Unexpected error: boom/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/tools.test.ts` — expect FAIL: cannot find module.

- [ ] **Step 3: Implement the wrapper**

```ts
// src/tool-runner.ts
import { ConfigError } from "./config.js";
import { MoyasarApiError } from "./moyasar/errors.js";

export interface ToolResult<T extends Record<string, unknown>> {
  content: string;
  structuredContent: T | { error: string };
}

export async function runTool<T extends Record<string, unknown>>(
  content: string | ((data: T) => string),
  fn: () => Promise<T>,
): Promise<ToolResult<T>> {
  try {
    const data = await fn();
    return {
      content: typeof content === "function" ? content(data) : content,
      structuredContent: data,
    };
  } catch (error) {
    const message =
      error instanceof MoyasarApiError || error instanceof ConfigError
        ? error.message
        : `Unexpected error: ${error instanceof Error ? error.message : String(error)}`;
    return { content: message, structuredContent: { error: message } };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/tools.test.ts` — expect 4 passed.

- [ ] **Step 5: Replace scaffold tools in server.ts**

Adapt imports/boot to the scaffold's existing pattern (keep its `McpServer` options object and `server.run()` / export lines). The 11 registrations:

```ts
// server.ts
import { McpServer } from "skybridge/server"; // keep the scaffold's actual import path
import { z } from "zod";
import { resolveApiKey } from "./src/config.js";
import { MoyasarClient } from "./src/moyasar/client.js";
import {
  accountSummarySchema,
  slimInvoice,
  slimInvoiceSchema,
  slimPayment,
  slimPaymentSchema,
  summarizePayments,
} from "./src/moyasar/curate.js";
import { runTool } from "./src/tool-runner.js";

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
      view: { component: "payment-link" },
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
      view: { component: "payment-link" },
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
      view: { component: "payment-link" },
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
      view: { component: "payment-status" },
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
      view: { component: "payment-status" },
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
      view: { component: "payment-status" },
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
        "Capture funds held by a manual authorization (payment status 'authorized'). Omit amount to capture the full hold. Fails for payments in any other status.",
      inputSchema: {
        payment_id: z.string().describe("Authorized payment ID (UUID)"),
        amount: z.number().int().min(100).optional().describe(`Partial capture. ${AMOUNT_DESC} Omit for full capture.`),
      },
      outputSchema: { payment: slimPaymentSchema.optional(), ...errorField },
      annotations: { readOnlyHint: false, openWorldHint: true, destructiveHint: false },
      view: { component: "payment-status" },
    },
    async ({ payment_id, amount }) =>
      runTool(
        (d) => `Captured ${d.payment?.captured_format} on payment ${d.payment?.id}.`,
        async () => ({ payment: slimPayment(await client().capturePayment(payment_id, amount)) }),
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
      view: { component: "payment-status" },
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

server.run();
export type AppType = typeof server;
```

- [ ] **Step 6: Verify — typecheck, full test suite, tools appear in DevTools**

Run: `npx tsc --noEmit` (or the scaffold's typecheck script) — expect no errors.
Run: `npm test` — expect all suites pass.
Run: `npm run dev`, open DevTools, confirm all 11 `moyasar_*` tools are listed. If `MOYASAR_SECRET_KEY` is unset, invoke `moyasar_list_payments` and confirm it returns the ConfigError guidance text rather than crashing.

- [ ] **Step 7: Commit**

```bash
git add server.ts src/tool-runner.ts tests/tools.test.ts
git commit -m "feat: register 11 moyasar tools with curated outputs"
```

---

### Task 7: Views

> **AMENDMENT (discovered in Task 6):** Skybridge enforces one tool per view component, so views cannot be shared across tools. Each of the 11 tools gets its own component name — a thin wrapper that renders a shared card component. Mapping: `payment-link-create`/`payment-link-fetch`/`payment-link-cancel` wrap a shared PaymentLinkCard (this task's payment-link.tsx code); `payment-create`/`payment-fetch`/`payment-refund`/`payment-capture`/`payment-void` wrap a shared PaymentCard (this task's payment-status.tsx code); `transactions`, `invoices`, `account-summary` stay 1:1 as written. Shared cards live in `src/views/components/`; each wrapper calls `useToolInfo<"its-own-tool">()` and passes output to the shared card. The scaffold's layout puts views at `src/views/`, not `views/`.

**Files:**
- Create: `src/views/components/ui.tsx` (shared primitives), `src/views/components/payment-link-card.tsx`, `src/views/components/payment-card.tsx`, plus 11 thin wrapper views `src/views/<component-name>.tsx` per the amendment mapping (replacing Task 6's placeholders)
- Delete: scaffold example views no longer referenced (already removed in Task 6)

**Interfaces:**
- Consumes: `useToolInfo` from `helpers.ts` (scaffold generates via `generateHelpers<AppType>`); structuredContent shapes from Task 6 (`{ invoice }`, `{ payment }`, `{ payments, meta }`, `{ invoices, meta }`, `{ summary }`, each with optional `error`).

**Notes:** No unit tests for views (per spec) — verify visually in DevTools. All views handle three states: `isPending`, `output.error`, data. Inline styles only; status colors: paid/captured `#16a34a`, initiated/authorized `#d97706`, failed `#dc2626`, refunded/voided/canceled `#6b7280`.

- [ ] **Step 1: Shared UI primitives**

```tsx
// views/ui.tsx
import type { CSSProperties, ReactNode } from "react";

const STATUS_COLORS: Record<string, string> = {
  paid: "#16a34a",
  captured: "#16a34a",
  verified: "#16a34a",
  initiated: "#d97706",
  authorized: "#d97706",
  on_hold: "#d97706",
  failed: "#dc2626",
  expired: "#dc2626",
  refunded: "#6b7280",
  voided: "#6b7280",
  canceled: "#6b7280",
};

export function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] ?? "#6b7280";
  return (
    <span
      style={{
        color,
        border: `1px solid ${color}`,
        borderRadius: 999,
        padding: "2px 10px",
        fontSize: 12,
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
      }}
    >
      {status}
    </span>
  );
}

export const cardStyle: CSSProperties = {
  fontFamily: "system-ui, sans-serif",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 20,
  maxWidth: 480,
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

export function Card({ children }: { children: ReactNode }) {
  return <div style={cardStyle}>{children}</div>;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <Card>
      <strong style={{ color: "#dc2626" }}>Something went wrong</strong>
      <span style={{ fontSize: 14 }}>{message}</span>
    </Card>
  );
}

export function Pending({ label }: { label: string }) {
  return <Card>{label}…</Card>;
}
```

- [ ] **Step 2: Payment link card with QR**

```tsx
// views/payment-link.tsx
import { QRCodeSVG } from "qrcode.react";
import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export default function PaymentLink() {
  const { output, isPending } = useToolInfo<"moyasar_create_payment_link">();
  if (isPending) return <Pending label="Creating payment link" />;
  if (output.error !== undefined || output.invoice === undefined)
    return <ErrorNote message={output.error ?? "No invoice returned."} />;
  const invoice = output.invoice;
  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 22 }}>{invoice.amount_format}</strong>
        <StatusBadge status={invoice.status} />
      </div>
      {invoice.description !== null && (
        <span style={{ color: "#6b7280", fontSize: 14 }}>{invoice.description}</span>
      )}
      {invoice.status === "initiated" && (
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <QRCodeSVG value={invoice.url} size={128} />
          <span style={{ fontSize: 13, color: "#6b7280" }}>
            Scan to pay, or open the link below.
          </span>
        </div>
      )}
      <a href={invoice.url} style={{ fontSize: 13, wordBreak: "break-all" }}>
        {invoice.url}
      </a>
      {invoice.paid_payment_id !== undefined && (
        <span style={{ fontSize: 13 }}>Paid by payment {invoice.paid_payment_id}</span>
      )}
    </Card>
  );
}
```

- [ ] **Step 3: Payment status card**

```tsx
// views/payment-status.tsx
import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export default function PaymentStatus() {
  const { output, isPending } = useToolInfo<"moyasar_fetch_payment">();
  if (isPending) return <Pending label="Loading payment" />;
  if (output.error !== undefined || output.payment === undefined)
    return <ErrorNote message={output.error ?? "No payment returned."} />;
  const p = output.payment;
  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 22 }}>{p.amount_format}</strong>
        <StatusBadge status={p.status} />
      </div>
      {p.description !== null && (
        <span style={{ color: "#6b7280", fontSize: 14 }}>{p.description}</span>
      )}
      <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 16px", fontSize: 13, margin: 0 }}>
        <dt style={{ color: "#6b7280" }}>Source</dt>
        <dd style={{ margin: 0 }}>{p.source}</dd>
        <dt style={{ color: "#6b7280" }}>Refunded</dt>
        <dd style={{ margin: 0 }}>{p.refunded_format}</dd>
        <dt style={{ color: "#6b7280" }}>Captured</dt>
        <dd style={{ margin: 0 }}>{p.captured_format}</dd>
        <dt style={{ color: "#6b7280" }}>ID</dt>
        <dd style={{ margin: 0, fontFamily: "monospace" }}>{p.id}</dd>
      </dl>
      {p.transaction_url !== undefined && (
        <a href={p.transaction_url} style={{ fontSize: 13 }}>
          Complete 3-D Secure verification →
        </a>
      )}
    </Card>
  );
}
```

- [ ] **Step 4: Transactions table**

```tsx
// views/transactions.tsx
import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export default function Transactions() {
  const { output, isPending } = useToolInfo<"moyasar_list_payments">();
  if (isPending) return <Pending label="Loading transactions" />;
  if (output.error !== undefined || output.payments === undefined)
    return <ErrorNote message={output.error ?? "No payments returned."} />;
  return (
    <Card>
      <strong>
        {output.meta?.total_count ?? output.payments.length} transactions
      </strong>
      <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
        <thead>
          <tr style={{ textAlign: "left", color: "#6b7280" }}>
            <th style={{ padding: "6px 8px" }}>Date</th>
            <th style={{ padding: "6px 8px" }}>Description</th>
            <th style={{ padding: "6px 8px" }}>Source</th>
            <th style={{ padding: "6px 8px" }}>Amount</th>
            <th style={{ padding: "6px 8px" }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {output.payments.map((p) => (
            <tr key={p.id} style={{ borderTop: "1px solid #e5e7eb" }}>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                {p.created_at.slice(0, 10)}
              </td>
              <td style={{ padding: "6px 8px" }}>{p.description ?? "—"}</td>
              <td style={{ padding: "6px 8px" }}>{p.source}</td>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>{p.amount_format}</td>
              <td style={{ padding: "6px 8px" }}>
                <StatusBadge status={p.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
```

- [ ] **Step 5: Invoices table**

```tsx
// views/invoices.tsx
import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export default function Invoices() {
  const { output, isPending } = useToolInfo<"moyasar_list_invoices">();
  if (isPending) return <Pending label="Loading payment links" />;
  if (output.error !== undefined || output.invoices === undefined)
    return <ErrorNote message={output.error ?? "No invoices returned."} />;
  return (
    <Card>
      <strong>{output.meta?.total_count ?? output.invoices.length} payment links</strong>
      <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
        <thead>
          <tr style={{ textAlign: "left", color: "#6b7280" }}>
            <th style={{ padding: "6px 8px" }}>Created</th>
            <th style={{ padding: "6px 8px" }}>Description</th>
            <th style={{ padding: "6px 8px" }}>Amount</th>
            <th style={{ padding: "6px 8px" }}>Status</th>
            <th style={{ padding: "6px 8px" }}>Link</th>
          </tr>
        </thead>
        <tbody>
          {output.invoices.map((inv) => (
            <tr key={inv.id} style={{ borderTop: "1px solid #e5e7eb" }}>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                {inv.created_at.slice(0, 10)}
              </td>
              <td style={{ padding: "6px 8px" }}>{inv.description ?? "—"}</td>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>{inv.amount_format}</td>
              <td style={{ padding: "6px 8px" }}>
                <StatusBadge status={inv.status} />
              </td>
              <td style={{ padding: "6px 8px" }}>
                <a href={inv.url}>open</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
```

- [ ] **Step 6: Account summary tiles**

```tsx
// views/account-summary.tsx
import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending } from "./ui.js";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, minWidth: 120 }}>
      <div style={{ fontSize: 12, color: "#6b7280" }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

export default function AccountSummary() {
  const { output, isPending } = useToolInfo<"moyasar_get_account_summary">();
  if (isPending) return <Pending label="Summarizing account" />;
  if (output.error !== undefined || output.summary === undefined)
    return <ErrorNote message={output.error ?? "No summary returned."} />;
  const s = output.summary;
  return (
    <Card>
      <strong>Account activity</strong>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Tile label="Payments" value={String(s.total_count)} />
        <Tile label="Volume" value={s.total_volume_format} />
        <Tile label="Refund rate" value={`${s.refund_rate_pct}%`} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
        {Object.entries(s.counts_by_status).map(([status, count]) => (
          <span key={status} style={{ color: "#6b7280" }}>
            {status}: {count}
          </span>
        ))}
      </div>
    </Card>
  );
}
```

- [ ] **Step 7: Verify in DevTools**

Run: `npm run dev`. In DevTools, trigger each tool with sample data (mock or sandbox) and confirm each view renders: pending state, error state (call with no key set), and data state. Check the QR renders and scans (points at the invoice URL).

- [ ] **Step 8: Commit**

```bash
git add views/
git commit -m "feat: react views for all moyasar tools"
```

---

### Task 8: Smoke script, DEMO.md, README

**Files:**
- Create: `scripts/smoke.ts`, `DEMO.md`, `README.md`

**Interfaces:**
- Consumes: `MoyasarClient`, `resolveApiKey`, curation.

- [ ] **Step 1: Smoke script**

```ts
// scripts/smoke.ts
// Sandbox smoke test: create link → fetch → list → cancel → list payments.
// Skips cleanly when MOYASAR_SECRET_KEY is unset. Run: npm run smoke
import { resolveApiKey } from "../src/config.js";
import { MoyasarClient } from "../src/moyasar/client.js";
import { slimInvoice, slimPayment } from "../src/moyasar/curate.js";

async function main() {
  if (!process.env.MOYASAR_SECRET_KEY) {
    console.log("SKIP: MOYASAR_SECRET_KEY not set — smoke test needs a sandbox key.");
    return;
  }
  const client = new MoyasarClient(resolveApiKey());

  const invoice = await client.createInvoice({
    amount: 15000,
    currency: "SAR",
    description: "Smoke test — safe to ignore",
  });
  console.log("created invoice:", slimInvoice(invoice));

  const fetched = await client.fetchInvoice(invoice.id);
  console.log("fetched status:", fetched.status);

  const invoices = await client.listInvoices();
  console.log("invoice count:", invoices.meta.total_count);

  const canceled = await client.cancelInvoice(invoice.id);
  console.log("canceled status:", canceled.status);

  const payments = await client.listPayments();
  console.log("payment count:", payments.meta.total_count);
  for (const p of payments.payments.slice(0, 3)) console.log(slimPayment(p));

  console.log("SMOKE OK");
}

main().catch((error) => {
  console.error("SMOKE FAILED:", error);
  process.exitCode = 1;
});
```

- [ ] **Step 2: Run it both ways**

Run: `npm run smoke` without a key — expect the SKIP line, exit 0.
If a sandbox key is available: `MOYASAR_SECRET_KEY=sk_test_... npm run smoke` — expect "SMOKE OK".

- [ ] **Step 3: Write DEMO.md**

```markdown
# Moyasar MCP Demo Script

## Setup (before the pitch)
1. `MOYASAR_SECRET_KEY=sk_test_... npm run dev -- --tunnel`
2. Register the printed `https://<name>.alpic.dev/mcp` URL as a Claude custom connector.
3. Confirm the 11 moyasar_* tools appear, then run one warm-up call.
4. Have a phone ready that can open the Moyasar test checkout page.
   Test card: 4111 1111 1111 1111, any future expiry, any CVC.

## The 5 beats
1. **"Create a 150 SAR payment link for a consultation session."**
   → payment-link card with QR. Scan it, pay with the test card.
2. **"Has it been paid yet?"**
   → status flips to paid (agent uses moyasar_fetch_invoice).
3. **"Show me today's transactions."**
   → transactions table.
4. **"Refund that payment."**
   → refund confirmation card (agent finds the payment, calls moyasar_create_refund).
5. **"How is this account doing this week?"**
   → account summary tiles.

## Talking points
- Tool design follows our published MCP best practices: workflow-shaped tools,
  curated responses, errors that teach the agent what to do next.
- No card numbers ever transit the chat: the link flow is the AI-native pattern.
- This is a prototype: productization adds OAuth, webhooks, and the full
  Apple Pay / STC Pay source coverage.
```

- [ ] **Step 4: Write README.md**

```markdown
# Moyasar MCP Server (Demo)

A Stripe-style MCP server for [Moyasar](https://moyasar.com), built with
[Skybridge](https://www.skybridge.tech). 11 `moyasar_*` tools — payment links,
card payments, transactions, refunds, capture/void, account summary — each with
a React widget rendered inside Claude.

## Quick start

    npm install
    MOYASAR_SECRET_KEY=sk_test_xxx npm run dev        # DevTools on :3000
    MOYASAR_SECRET_KEY=sk_test_xxx npm run dev -- --tunnel   # public URL for Claude

The key is never hardcoded: set `MOYASAR_SECRET_KEY` (sandbox `sk_test_` keys
only; `sk_live_` is refused unless `ALLOW_LIVE=true`).

## Tests

    npm test        # unit tests (no network)
    npm run smoke   # sandbox round-trip; skips without a key

## Demo

See [DEMO.md](./DEMO.md) for the 5-beat pitch script.

## Productization next steps (out of scope for the demo)

OAuth per-merchant auth, webhook/callback handling, Apple Pay / Samsung Pay /
STC Pay sources, bulk invoices, hosting.
```

- [ ] **Step 5: Commit**

```bash
git add scripts/smoke.ts DEMO.md README.md
git commit -m "docs: demo script, readme, sandbox smoke test"
```

---

### Task 9: Final verification

**Files:** none new.

- [ ] **Step 1: Full suite**

Run: `npm test` — all pass. Run: `npx tsc --noEmit` — clean.

- [ ] **Step 2: End-to-end pass in DevTools**

`npm run dev` with a sandbox key if available: walk the 5 DEMO.md beats through DevTools (or the emulator's tool runner). Without a key: verify every tool returns the config guidance string and every view shows its error state.

- [ ] **Step 3: Tunnel check**

`npm run dev -- --tunnel` — confirm a public `.alpic.dev/mcp` URL is issued and the MCP endpoint responds.

- [ ] **Step 4: Commit any fixes, update Jira**

Mark CEO-88 with a comment linking the repo path, DEMO.md, and remaining manual steps (get sandbox key, register connector).

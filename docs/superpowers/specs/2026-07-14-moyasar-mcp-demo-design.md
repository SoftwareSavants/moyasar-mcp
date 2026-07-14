# Moyasar MCP Server Demo — Design

**Date:** 2026-07-14
**Ticket:** [CEO-88](https://software-savants.atlassian.net/browse/CEO-88)
**Goal:** A working Moyasar MCP server prototype, modeled on Stripe's MCP server, to demo live during the Moyasar pitch. Turns "AI-native payment infrastructure" from a claim into something Moyasar watches happen.

## Overview

A Skybridge (https://www.skybridge.tech/) TypeScript MCP app exposing 11 `moyasar_*` tools against Moyasar's public REST API (`https://api.moyasar.com/v1`), each paired with a React widget rendered inside Claude. Tool design follows the Software Savants article "MCP Server Design Mistakes": service-prefixed action names, 5–15 tools, curated (not raw) responses, docstrings written as agent instructions, and errors returned as recovery guidance instead of thrown exceptions.

## Architecture

- **Framework:** Skybridge (TypeScript). Tools + React views in one codebase; local dev server + emulator; tunneling to expose the server as a custom connector in claude.ai for the pitch — the same "remote MCP server" story Stripe tells, without hosting infra.
- **Repo:** `OpenSource/moyasar-mcp` (this repo), standalone git repository.
- **Moyasar client:** hand-rolled typed module `src/moyasar/client.ts` wrapping the REST API with HTTP Basic auth (secret key as username, empty password). No SDK dependency — the surface is small and we control response curation. All tools go through this client.

### Dynamic API keys (hard requirement)

The key is never hardcoded. Resolution order:

1. Per-connection config/header supplied by the MCP client (lets Moyasar plug in their own key live during the pitch).
2. `MOYASAR_SECRET_KEY` env var as local-dev fallback.

Validation: key must match `sk_test_*` or `sk_live_*`. Live keys are refused unless `ALLOW_LIVE=true` is explicitly set — the demo must never accidentally move real money.

## Tools

All tools: `moyasar_` prefix; docstrings state when to use the tool, argument formats, what success returns, and what to try on failure. Amounts returned raw (halalas) and formatted (`"150.00 SAR"`).

| Tool | Endpoint | Curated return | Widget |
|---|---|---|---|
| `moyasar_create_payment_link` | `POST /invoices` | id, url, amount_formatted, status, expires_at | Payment-link card + QR + copyable URL |
| `moyasar_list_invoices` | `GET /invoices` | slim rows {id, amount_formatted, status, url, created_at} | Links table |
| `moyasar_fetch_invoice` | `GET /invoices/{id}` | id, status, amount_formatted, url, paid payment id if any | Payment-link card |
| `moyasar_cancel_invoice` | `PUT /invoices/{id}` | id, status | Status card |
| `moyasar_create_payment` | `POST /payments` | id, status, amount_formatted, source summary (brand+last4), transaction_url if 3DS | Payment status card |
| `moyasar_fetch_payment` | `GET /payments/{id}` | id, status, amounts, refunded, captured, source summary, created_at | Payment status card |
| `moyasar_list_payments` | `GET /payments` + status/date filters, pagination | slim rows + count | Transactions table |
| `moyasar_create_refund` | `POST /payments/{id}/refund` | id, status, refunded_formatted, remaining | Refund confirmation card |
| `moyasar_capture_payment` | `POST /payments/{id}/capture` | id, status, captured_formatted | Status card |
| `moyasar_void_payment` | `POST /payments/{id}/void` | id, status | Status card |
| `moyasar_get_account_summary` | computed from `GET /payments` | totals by status, volume, refund rate for a period | Mini dashboard (stat tiles) |

Notes:

- `moyasar_create_payment` accepts test cards only by default (source `creditcard` with Moyasar's documented test numbers, or `token`). Its docstring steers agents toward payment links when a human payer is involved — card numbers shouldn't transit chat; stating this in the docstring is itself a pitch talking point.
- Widgets share one small design system: SAR formatting, status colors (paid=green, initiated=amber, failed=red, refunded=gray).
- QR codes are generated client-side in the widget (bundled QR lib, no external calls) so Moyasar can scan and pay a test invoice live mid-pitch.

## Error handling

Every Moyasar error becomes a plain-language tool result with a recovery hint:

- 401 → "Authentication failed — the API key is missing or invalid. Set MOYASAR_SECRET_KEY or provide a key in the connector config."
- 404 (refund) → "Payment not found. Use moyasar_list_payments to find valid payment IDs."
- 400 → Moyasar field errors flattened into readable sentences.
- Business rules → e.g. "This payment has status 'initiated' — only 'paid' payments can be refunded."

## Demo script (`DEMO.md` in repo)

1. "Create a 150 SAR payment link for a consultation" → QR card → scan and pay with a test card on Moyasar's hosted page.
2. "Has it been paid?" → status card flips to paid.
3. "Show me today's transactions" → table widget.
4. "Refund the last payment" → refund confirmation card.
5. "Summarize this account's activity" → mini dashboard.

## Testing

- **Unit (Vitest):** Moyasar client against mocked HTTP — key resolution order, live-key guard, error translation, response curation.
- **Integration smoke script:** runs the full flow (link → pay-status poll → list → refund) against the real sandbox when `sk_test_` key is present; skips cleanly when absent.
- **Widgets:** visual pass in Skybridge's emulator; no automated UI tests (demo code, YAGNI).

## Out of scope (noted in README as productization next steps)

Webhooks/callback handling; Apple Pay, Samsung Pay, STC Pay sources; bulk invoices; persistence; production hosting; OAuth (Stripe-style) — the demo uses API-key auth, and OAuth is named as the productization path.

## References

- Stripe MCP server: https://docs.stripe.com/mcp (tool shape reference)
- MCP design practices: https://www.software-savants.com/news/mcp-server-design-mistakes
- Moyasar API: https://docs.moyasar.com/api/api-introduction — payments, invoices, authentication
- Skybridge: https://www.skybridge.tech/

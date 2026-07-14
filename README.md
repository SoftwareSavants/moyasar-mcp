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

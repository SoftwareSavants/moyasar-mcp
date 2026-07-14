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

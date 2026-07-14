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

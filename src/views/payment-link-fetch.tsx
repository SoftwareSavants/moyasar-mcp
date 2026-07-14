import { useToolInfo } from "../helpers.js";
import { PaymentLinkCard } from "./components/payment-link-card.js";

export default function PaymentLinkFetch() {
  const { output, isPending } = useToolInfo<"moyasar_fetch_invoice">();
  return (
    <PaymentLinkCard
      invoice={output?.invoice}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Checking payment link"
    />
  );
}

import { useToolInfo } from "../helpers.js";
import { PaymentLinkCard } from "./components/payment-link-card.js";

export default function PaymentLinkCancel() {
  const { output, isPending } = useToolInfo<"moyasar_cancel_invoice">();
  return (
    <PaymentLinkCard
      invoice={output?.invoice}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Canceling payment link"
    />
  );
}

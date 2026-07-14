import { useToolInfo } from "../helpers.js";
import { PaymentLinkCard } from "./components/payment-link-card.js";

export default function PaymentLinkCreate() {
  const { output, isPending } = useToolInfo<"moyasar_create_payment_link">();
  return (
    <PaymentLinkCard
      invoice={output?.invoice}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Creating payment link"
    />
  );
}

import { useToolInfo } from "../helpers.js";
import { PaymentCard } from "./components/payment-card.js";

export default function PaymentRefund() {
  const { output, isPending } = useToolInfo<"moyasar_create_refund">();
  return (
    <PaymentCard
      payment={output?.payment}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Processing refund"
    />
  );
}

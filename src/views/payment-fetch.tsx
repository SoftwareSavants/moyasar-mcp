import { useToolInfo } from "../helpers.js";
import { PaymentCard } from "./components/payment-card.js";

export default function PaymentFetch() {
  const { output, isPending } = useToolInfo<"moyasar_fetch_payment">();
  return (
    <PaymentCard
      payment={output?.payment}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Loading payment"
    />
  );
}

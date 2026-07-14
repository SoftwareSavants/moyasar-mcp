import { useToolInfo } from "../helpers.js";
import { PaymentCard } from "./components/payment-card.js";

export default function PaymentVoid() {
  const { output, isPending } = useToolInfo<"moyasar_void_payment">();
  return (
    <PaymentCard
      payment={output?.payment}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Releasing authorization"
    />
  );
}

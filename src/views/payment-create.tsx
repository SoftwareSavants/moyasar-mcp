import { useToolInfo } from "../helpers.js";
import { PaymentCard } from "./components/payment-card.js";

export default function PaymentCreate() {
  const { output, isPending } = useToolInfo<"moyasar_create_payment">();
  return (
    <PaymentCard
      payment={output?.payment}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Processing payment"
    />
  );
}

import { useToolInfo } from "../helpers.js";
import { PaymentCard } from "./components/payment-card.js";

export default function PaymentCapture() {
  const { output, isPending } = useToolInfo<"moyasar_capture_payment">();
  return (
    <PaymentCard
      payment={output?.payment}
      error={output?.error}
      isPending={isPending || output === undefined}
      pendingLabel="Capturing payment"
    />
  );
}

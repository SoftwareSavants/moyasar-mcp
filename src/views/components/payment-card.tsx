import type { SlimPayment } from "../../moyasar/curate.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export type PaymentCardProps = {
  payment: SlimPayment | undefined;
  error: string | undefined;
  isPending: boolean;
  pendingLabel: string;
};

export function PaymentCard({ payment, error, isPending, pendingLabel }: PaymentCardProps) {
  if (isPending) return <Pending label={pendingLabel} />;
  if (error !== undefined || payment === undefined)
    return <ErrorNote message={error ?? "No payment returned."} />;
  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 22 }}>{payment.amount_format}</strong>
        <StatusBadge status={payment.status} />
      </div>
      {payment.description !== null && (
        <span style={{ color: "#6b7280", fontSize: 14 }}>{payment.description}</span>
      )}
      <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 16px", fontSize: 13, margin: 0 }}>
        <dt style={{ color: "#6b7280" }}>Source</dt>
        <dd style={{ margin: 0 }}>{payment.source}</dd>
        <dt style={{ color: "#6b7280" }}>Refunded</dt>
        <dd style={{ margin: 0 }}>{payment.refunded_format}</dd>
        <dt style={{ color: "#6b7280" }}>Captured</dt>
        <dd style={{ margin: 0 }}>{payment.captured_format}</dd>
        <dt style={{ color: "#6b7280" }}>ID</dt>
        <dd style={{ margin: 0, fontFamily: "monospace" }}>{payment.id}</dd>
      </dl>
      {payment.transaction_url !== undefined && (
        <a href={payment.transaction_url} style={{ fontSize: 13 }}>
          Complete 3-D Secure verification →
        </a>
      )}
    </Card>
  );
}

import { QRCodeSVG } from "qrcode.react";
import type { SlimInvoice } from "../../moyasar/curate.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export type PaymentLinkCardProps = {
  invoice: SlimInvoice | undefined;
  error: string | undefined;
  isPending: boolean;
  pendingLabel: string;
};

export function PaymentLinkCard({ invoice, error, isPending, pendingLabel }: PaymentLinkCardProps) {
  if (isPending) return <Pending label={pendingLabel} />;
  if (error !== undefined || invoice === undefined)
    return <ErrorNote message={error ?? "No invoice returned."} />;
  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 22 }}>{invoice.amount_format}</strong>
        <StatusBadge status={invoice.status} />
      </div>
      {invoice.description !== null && (
        <span style={{ color: "#6b7280", fontSize: 14 }}>{invoice.description}</span>
      )}
      {invoice.status === "initiated" && (
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <QRCodeSVG value={invoice.url} size={128} />
          <span style={{ fontSize: 13, color: "#6b7280" }}>
            Scan to pay, or open the link below.
          </span>
        </div>
      )}
      <a href={invoice.url} style={{ fontSize: 13, wordBreak: "break-all" }}>
        {invoice.url}
      </a>
      {invoice.paid_payment_id !== undefined && (
        <span style={{ fontSize: 13 }}>Paid by payment {invoice.paid_payment_id}</span>
      )}
    </Card>
  );
}

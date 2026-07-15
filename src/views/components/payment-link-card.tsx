import { QRCodeSVG } from "qrcode.react";
import type { SlimInvoice } from "../../moyasar/curate.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./ui.js";

export type PaymentLinkCardProps = {
  invoice: SlimInvoice | undefined;
  error: string | undefined;
  isPending: boolean;
  pendingLabel: string;
};

function PayLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      style={{
        alignSelf: "flex-start",
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "9px 16px",
        borderRadius: 999,
        border: "1px solid #2563eb55",
        color: "#2563eb",
        fontSize: 13,
        fontWeight: 600,
        textDecoration: "none",
      }}
    >
      Open payment page <span aria-hidden="true">↗</span>
    </a>
  );
}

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
      {invoice.status === "initiated" ? (
        <div style={{ display: "flex", gap: 24, alignItems: "stretch" }}>
          <QRCodeSVG value={invoice.url} size={128} style={{ flexShrink: 0 }} />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 12,
              flex: 1,
              minWidth: 0,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {invoice.description !== null && (
                <span style={{ fontSize: 19, fontWeight: 600 }}>{invoice.description}</span>
              )}
              <span style={{ fontSize: 13, color: "#6b7280" }}>
                Scan the code to pay, or open the payment page.
              </span>
            </div>
            <PayLink url={invoice.url} />
          </div>
        </div>
      ) : (
        <>
          {invoice.description !== null && (
            <span style={{ fontSize: 16, fontWeight: 600 }}>{invoice.description}</span>
          )}
          <PayLink url={invoice.url} />
        </>
      )}
      {invoice.paid_payment_id !== undefined && (
        <span style={{ fontSize: 13, color: "#6b7280" }}>
          Paid by payment {invoice.paid_payment_id}
        </span>
      )}
    </Card>
  );
}

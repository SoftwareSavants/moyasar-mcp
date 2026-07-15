import type { CSSProperties, ReactNode } from "react";

const STATUS_COLORS: Record<string, string> = {
  paid: "#16a34a",
  captured: "#16a34a",
  verified: "#16a34a",
  initiated: "#d97706",
  authorized: "#d97706",
  on_hold: "#d97706",
  failed: "#dc2626",
  expired: "#dc2626",
  refunded: "#6b7280",
  voided: "#6b7280",
  canceled: "#6b7280",
};

export function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] ?? "#6b7280";
  return (
    <span
      style={{
        color,
        border: `1px solid ${color}`,
        borderRadius: 999,
        padding: "2px 10px",
        fontSize: 12,
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
      }}
    >
      {status}
    </span>
  );
}

export const cardStyle: CSSProperties = {
  fontFamily: "system-ui, sans-serif",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 20,
  width: "100%",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 12,
  background: "Canvas",
  color: "CanvasText",
  colorScheme: "light dark",
};

export function Card({ children }: { children: ReactNode }) {
  return <div style={cardStyle}>{children}</div>;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <Card>
      <strong style={{ color: "#dc2626" }}>Something went wrong</strong>
      <span style={{ fontSize: 14 }}>{message}</span>
    </Card>
  );
}

export function Pending({ label }: { label: string }) {
  return <Card>{label}…</Card>;
}

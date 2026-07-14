import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending } from "./components/ui.js";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, minWidth: 120 }}>
      <div style={{ fontSize: 12, color: "#6b7280" }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

export default function AccountSummary() {
  const { output, isPending } = useToolInfo<"moyasar_get_account_summary">();
  if (isPending || output === undefined) return <Pending label="Summarizing account" />;
  if (output.error !== undefined || output.summary === undefined)
    return <ErrorNote message={output.error ?? "No summary returned."} />;
  const s = output.summary;
  return (
    <Card>
      <strong>Account activity</strong>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Tile label="Payments" value={String(s.total_count)} />
        <Tile label="Volume" value={s.total_volume_format} />
        <Tile label="Refund rate" value={`${s.refund_rate_pct}%`} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
        {Object.entries(s.counts_by_status).map(([status, count]) => (
          <span key={status} style={{ color: "#6b7280" }}>
            {status}: {count}
          </span>
        ))}
      </div>
    </Card>
  );
}

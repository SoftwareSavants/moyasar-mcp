import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./components/ui.js";

export default function Transactions() {
  const { output, isPending } = useToolInfo<"moyasar_list_payments">();
  if (isPending || output === undefined) return <Pending label="Loading transactions" />;
  if (output.error !== undefined || output.payments === undefined)
    return <ErrorNote message={output.error ?? "No payments returned."} />;
  return (
    <Card>
      <strong>
        {output.meta?.total_count ?? output.payments.length} transactions
      </strong>
      <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
        <thead>
          <tr style={{ textAlign: "left", color: "#6b7280" }}>
            <th style={{ padding: "6px 8px" }}>Date</th>
            <th style={{ padding: "6px 8px" }}>Description</th>
            <th style={{ padding: "6px 8px" }}>Source</th>
            <th style={{ padding: "6px 8px" }}>Amount</th>
            <th style={{ padding: "6px 8px" }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {output.payments.map((p) => (
            <tr key={p.id} style={{ borderTop: "1px solid #e5e7eb" }}>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                {p.created_at.slice(0, 10)}
              </td>
              <td style={{ padding: "6px 8px" }}>{p.description ?? "—"}</td>
              <td style={{ padding: "6px 8px" }}>{p.source}</td>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>{p.amount_format}</td>
              <td style={{ padding: "6px 8px" }}>
                <StatusBadge status={p.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

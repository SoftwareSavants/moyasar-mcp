import { useToolInfo } from "../helpers.js";
import { Card, ErrorNote, Pending, StatusBadge } from "./components/ui.js";

export default function Invoices() {
  const { output, isPending } = useToolInfo<"moyasar_list_invoices">();
  if (isPending || output === undefined) return <Pending label="Loading payment links" />;
  if (output.error !== undefined || output.invoices === undefined)
    return <ErrorNote message={output.error ?? "No invoices returned."} />;
  return (
    <Card>
      <strong>{output.meta?.total_count ?? output.invoices.length} payment links</strong>
      <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
        <thead>
          <tr style={{ textAlign: "left", color: "#6b7280" }}>
            <th style={{ padding: "6px 8px" }}>Created</th>
            <th style={{ padding: "6px 8px" }}>Description</th>
            <th style={{ padding: "6px 8px" }}>Amount</th>
            <th style={{ padding: "6px 8px" }}>Status</th>
            <th style={{ padding: "6px 8px" }}>Link</th>
          </tr>
        </thead>
        <tbody>
          {output.invoices.map((inv) => (
            <tr key={inv.id} style={{ borderTop: "1px solid #e5e7eb" }}>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>
                {inv.created_at.slice(0, 10)}
              </td>
              <td style={{ padding: "6px 8px" }}>{inv.description ?? "—"}</td>
              <td style={{ padding: "6px 8px", whiteSpace: "nowrap" }}>{inv.amount_format}</td>
              <td style={{ padding: "6px 8px" }}>
                <StatusBadge status={inv.status} />
              </td>
              <td style={{ padding: "6px 8px" }}>
                <a href={inv.url}>open</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

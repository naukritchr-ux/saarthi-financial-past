import { Bar, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const COLORS = ["#12263f", "#c9a227", "#8fa6bd", "#2f7d5b", "#a32d2d", "#765a18"];
const money = (v) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const amount = (value) => Number(value) || 0;

// Percentages sit inside the slices. Slices under 8% are too thin, so the list below names them.
function sliceLabel({ cx, cy, midAngle, outerRadius, percent }) {
  if (percent < 0.08) return null;
  const angle = (-midAngle * Math.PI) / 180;
  const radius = outerRadius * 0.65;
  return (
    <text x={cx + radius * Math.cos(angle)} y={cy + radius * Math.sin(angle)} fill="#fff" stroke="#12263f" strokeWidth={3} paintOrder="stroke" fontSize={12} fontWeight={700} textAnchor="middle" dominantBaseline="central">
      {`${(percent * 100).toFixed(1)}%`}
    </text>
  );
}

export default function ExtraCharts({ rows, allRows, expenditure, expenditureRows }) {
  const latest = rows[rows.length - 1];
  const previous = latest.index > 0 ? allRows[latest.index - 1] : null;

  const categories = expenditureRows.map((name, i) => {
    const total = rows.reduce((sum, r) => sum + amount(expenditure[name]?.[r.year]), 0);
    const now = amount(expenditure[name]?.[latest.year]);
    const before = previous ? amount(expenditure[name]?.[previous.year]) : 0;
    return {
      name: name.replace(" Expenditure", ""),
      total,
      color: COLORS[i % COLORS.length],
      change: before > 0 ? ((now - before) / before) * 100 : null,
    };
  });
  const sum = categories.reduce((total, c) => total + c.total, 0);
  const share = (v) => (sum > 0 ? `${((v / sum) * 100).toFixed(1)}%` : "—");

  return (
    <div className="rvd-row" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
      <article className="rvd-card">
        <span className="rvd-eyebrow">MARGIN</span>
        <h2>Profit and margin trend</h2>
        <p className="rvd-sub">Bars show net income. The line shows net margin.</p>
        <ResponsiveContainer width="100%" height={240}>
          <ComposedChart data={rows}>
            <XAxis dataKey="short" fontSize={11} />
            <YAxis yAxisId="net" fontSize={11} tickFormatter={(v) => `${(v / 1e7).toFixed(1)} Cr`} />
            <YAxis yAxisId="margin" orientation="right" fontSize={11} tickFormatter={(v) => `${Math.round(v)}%`} />
            <Tooltip formatter={(v, name) => (name === "Net margin" ? `${Number(v).toFixed(1)}%` : money(v))} />
            <Bar yAxisId="net" dataKey="net" name="Net income" barSize={28}>
              {rows.map((r) => <Cell key={r.year} fill={r.net < 0 ? "#a32d2d" : "#12263f"} />)}
            </Bar>
            <Line yAxisId="margin" dataKey="margin" name="Net margin" stroke="#c9a227" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </article>

      <article className="rvd-card">
        <span className="rvd-eyebrow">SPEND</span>
        <h2>Expenditure breakdown</h2>
        <p className="rvd-sub">Total {money(sum)} for the selected view.</p>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={categories}
              dataKey="total"
              nameKey="name"
              outerRadius={90}
              isAnimationActive={false}
              labelLine={false}
              label={sliceLabel}
            >
              {categories.map((c) => <Cell key={c.name} fill={c.color} />)}
            </Pie>
            <Tooltip formatter={(v) => money(v)} />
          </PieChart>
        </ResponsiveContainer>
        <ul style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "6px 14px", listStyle: "none", padding: 0, fontSize: 12 }}>
          {categories.map((c) => (
            <li key={c.name}>
              <span style={{ display: "inline-block", width: 10, height: 10, marginRight: 6, background: c.color }} />
              {c.name} <b>{share(c.total)}</b>
            </li>
          ))}
        </ul>
      </article>

      <article className="rvd-card">
        <span className="rvd-eyebrow">TOP COSTS</span>
        <h2>Top expense categories</h2>
        <p className="rvd-sub">
          {previous ? `Change compares ${latest.year} with ${previous.year}.` : "No earlier year to compare."}
        </p>
        <div className="rvd-table-wrap">
          <table className="rvd-table">
            <thead><tr><th>Category</th><th className="r">Share</th><th className="r">Change</th></tr></thead>
            <tbody>
              {[...categories].sort((a, b) => b.total - a.total).map((c) => (
                <tr key={c.name}>
                  <td><span style={{ display: "inline-block", width: 10, height: 10, marginRight: 8, background: c.color }} />{c.name}</td>
                  <td className="r">{share(c.total)}</td>
                  <td className="r" style={{ color: c.change > 0 ? "#a32d2d" : "#2f7d5b" }}>
                    {c.change === null ? "—" : `${c.change > 0 ? "▲" : "▼"} ${Math.abs(c.change).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
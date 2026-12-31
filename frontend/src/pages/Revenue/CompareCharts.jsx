import React from "react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const short = (n) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} L`;
  return `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
};
const tick = { fill: "#718096", fontSize: 11 };

// yearly: [{ year, revenue, costs, net, margin }] for every financial year
function CompareCharts({ from, to, yearly }) {
  const a = yearly.find((y) => y.year === from);
  const b = yearly.find((y) => y.year === to);

  const card = (label, key, isCost) => {
    const change = b[key] - a[key];
    const tone = !change ? "" : (isCost ? change < 0 : change > 0) ? "up" : "down";
    const word = change > 0 ? "Up" : change < 0 ? "Down" : "No change";
    // Net income can cross zero, so show rupees there instead of a percentage.
    const size = !change ? "" : key === "net" || a[key] <= 0 ? short(Math.abs(change)) : `${Math.abs((change / a[key]) * 100).toFixed(1)}%`;
    return { label, value: short(b[key]), sub: `${word} ${size}`, tone };
  };
  const marginChange = a.margin === null || b.margin === null ? null : b.margin - a.margin;
  const cards = [
    card("Net income", "net"),
    card("Total revenue", "revenue"),
    card("Total costs", "costs", true),
    {
      label: "Net margin",
      value: b.margin === null ? "—" : `${b.margin.toFixed(1)}%`,
      sub: marginChange === null ? "—" : `${marginChange >= 0 ? "Up" : "Down"} ${Math.abs(marginChange).toFixed(1)} points`,
      tone: marginChange === null ? "" : marginChange >= 0 ? "up" : "down",
    },
  ];

  return (
    <>
      <div className="rvd-kpi-grid">
        {cards.map((c) => (
          <article className="rvd-kpi" key={c.label}>
            <div className="rvd-kpi-head"><span>{c.label}</span></div>
            <strong>{c.value}</strong>
            <small className={c.tone}>{c.sub}</small>
          </article>
        ))}
      </div>

      <article className="rvd-card">
        <h2>Trend across all years</h2>
        <p className="rvd-sub">Your two selected years are shaded.</p>
        <div style={{ height: 320 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={yearly} margin={{ top: 12, right: 16 }}>
              <CartesianGrid stroke="#eee9dc" vertical={false} />
              {[from, to].map((year) => (
                <ReferenceArea key={year} x1={year} x2={year} fill="#fbf0cc" ifOverflow="visible" />
              ))}
              <XAxis dataKey="year" scale="band" tick={tick} tickLine={false} />
              <YAxis tick={tick} tickFormatter={short} axisLine={false} tickLine={false} width={72} />
              <ReferenceLine y={0} stroke="#8a8272" />
              <Tooltip formatter={(value) => short(value)} />
              <Legend />
              <Line dataKey="revenue" name="Revenue" stroke="#12263f" strokeWidth={2.5} isAnimationActive={false} />
              <Line dataKey="costs" name="Total costs" stroke="#c9a227" strokeWidth={2.5} isAnimationActive={false} />
              <Line dataKey="net" name="Net income" stroke="#2f7d5b" strokeWidth={2.5} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </article>
    </>
  );
}

export default CompareCharts;

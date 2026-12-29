import React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const full = (n) => `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const short = (n) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(1)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(1)} L`;
  return full(n);
};
const tick = { fill: "#718096", fontSize: 11 };

// totals: [{ name, [from]: amount, [to]: amount }]; effects: [{ name, effect }]
function CompareCharts({ from, to, totals, effects }) {
  return (
    <>
      <article className="rvd-card">
        <h2>Totals side by side</h2>
        <div style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={totals} margin={{ top: 12, right: 8 }}>
              <CartesianGrid stroke="#eee9dc" vertical={false} />
              <XAxis dataKey="name" tick={tick} tickLine={false} />
              <YAxis tick={tick} tickFormatter={short} axisLine={false} tickLine={false} width={64} />
              <ReferenceLine y={0} stroke="#cfc6ad" />
              <Tooltip formatter={(value) => full(value)} />
              <Legend />
              <Bar dataKey={from} fill="#12263f" maxBarSize={36} isAnimationActive={false} />
              <Bar dataKey={to} fill="#c9a227" maxBarSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>

      {effects.length > 0 && (
        <article className="rvd-card">
          <h2>What changed net income</h2>
          <p className="rvd-sub">Green bars raised net income. Red bars lowered it.</p>
          <div style={{ height: effects.length * 32 + 40 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={effects} layout="vertical" margin={{ right: 16 }}>
                <CartesianGrid stroke="#eee9dc" horizontal={false} />
                <XAxis type="number" tick={tick} tickFormatter={short} />
                <YAxis type="category" dataKey="name" tick={tick} width={170} interval={0} tickLine={false} />
                <ReferenceLine x={0} stroke="#8a8272" />
                <Tooltip formatter={(value) => [full(value), "Effect on net income"]} />
                <Bar dataKey="effect" maxBarSize={20} isAnimationActive={false}>
                  {effects.map((e) => <Cell key={e.name} fill={e.effect > 0 ? "#2f7d5b" : "#b64d43"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      )}
    </>
  );
}

export default CompareCharts;

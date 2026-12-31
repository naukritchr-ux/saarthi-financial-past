import React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const short = (n) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(1)} L`;
  return `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
};
const tick = { fill: "#718096", fontSize: 11 };
const LINES = ["Recruitment", "Franchisee", "Job portal"];

function Chart({ title, note, height, children }) {
  return (
    <article className="rvd-card">
      <h2>{title}</h2>
      <p className="rvd-sub">{note}</p>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </article>
  );
}

function CompareBreakdown({ from, to, groups, yearly }) {
  const rowsOf = (title) => groups.find((g) => g.title === title)?.rows || {};
  const value = (title, row, year) => num(rowsOf(title)[row]?.[year]);
  const netOf = (year) => yearly.find((y) => y.year === year).net;

  // Bridge: earlier net income, the five largest changes, the rest, later net income.
  const effects = groups
    .flatMap((g) => Object.entries(g.rows).map(([name, row]) => ({ name, effect: (g.isCost ? -1 : 1) * (num(row?.[to]) - num(row?.[from])) })))
    .filter((e) => e.effect !== 0)
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
  const steps = effects.slice(0, 5);
  const rest = effects.slice(5).reduce((sum, e) => sum + e.effect, 0);
  if (rest !== 0) steps.push({ name: "All other items", effect: rest });
  let running = netOf(from);
  const bridge = [
    { name: from, range: [0, running], amount: running, total: true },
    ...steps.map((s) => {
      const start = running;
      running += s.effect;
      return { name: s.name, range: [start, running], amount: s.effect };
    }),
    { name: to, range: [0, netOf(to)], amount: netOf(to), total: true },
  ];

  const profit = (line, year) =>
    value("revenue", `${line} Revenue`, year) - value("expenditure", `${line} Expenditure`, year) - value("salary", `${line} Salary`, year);
  const lines = LINES.map((name) => ({ name, [from]: profit(name, from), [to]: profit(name, to) }));

  const costs = ["expenditure", "salary"]
    .flatMap((title) => Object.keys(rowsOf(title)).map((name) => ({ name, [from]: value(title, name, from), [to]: value(title, name, to) })))
    .filter((c) => c[from] || c[to])
    .sort((a, b) => b[to] - a[to]);

  const pair = [
    <Bar key={from} dataKey={from} fill="#12263f" maxBarSize={34} isAnimationActive={false} />,
    <Bar key={to} dataKey={to} fill="#c9a227" maxBarSize={34} isAnimationActive={false} />,
  ];

  return (
    <>
      <Chart title="How net income moved" note="Green raised net income, red lowered it. Blue bars are each year's net income." height={340}>
        <BarChart data={bridge} margin={{ top: 8, right: 8 }}>
          <CartesianGrid stroke="#eee9dc" vertical={false} />
          <XAxis dataKey="name" tick={{ ...tick, fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={64} />
          <YAxis tick={tick} tickFormatter={short} width={72} />
          <ReferenceLine y={0} stroke="#8a8272" />
          <Tooltip formatter={(_, __, item) => [short(item.payload.amount), item.payload.total ? "Net income" : "Effect"]} />
          <Bar dataKey="range" isAnimationActive={false}>
            {bridge.map((b) => <Cell key={b.name} fill={b.total ? "#12263f" : b.amount > 0 ? "#2f7d5b" : "#b64d43"} />)}
          </Bar>
        </BarChart>
      </Chart>

      <Chart title="Profit by business line" note="Revenue less the line's own expenditure and salary." height={280}>
        <BarChart data={lines} margin={{ top: 8, right: 8 }}>
          <CartesianGrid stroke="#eee9dc" vertical={false} />
          <XAxis dataKey="name" tick={tick} />
          <YAxis tick={tick} tickFormatter={short} width={72} />
          <ReferenceLine y={0} stroke="#8a8272" />
          <Tooltip formatter={(v) => short(v)} />
          <Legend />
          {pair}
        </BarChart>
      </Chart>

      <Chart title="Cost by item" note="Sorted by the later year." height={costs.length * 46 + 60}>
        <BarChart data={costs} layout="vertical" margin={{ right: 16 }}>
          <CartesianGrid stroke="#eee9dc" horizontal={false} />
          <XAxis type="number" tick={tick} tickFormatter={short} />
          <YAxis type="category" dataKey="name" tick={tick} width={170} interval={0} />
          <Tooltip formatter={(v) => short(v)} />
          <Legend />
          {pair}
        </BarChart>
      </Chart>
    </>
  );
}

export default CompareBreakdown;

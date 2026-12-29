import React, { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import "./CompareYears.css";

const NAVY = "#12263f";
const GOLD = "#c9a227";
const COLORS = ["#12263f", "#c9a227", "#8fa6bd", "#2f7d5b", "#b64d43", "#8b6a20"];
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const money = (n) => `${n < 0 ? "-" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
const short = (n) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} L`;
  return money(n);
};
const title = (s) => s[0].toUpperCase() + s.slice(1);
const percent = (a, b) => (a > 0 ? ((b - a) / a) * 100 : null);

function Change({ value, isCost, unit = "%" }) {
  if (value === null || value === 0) return <span className="cmpx-muted">—</span>;
  const good = isCost ? value < 0 : value > 0;
  return <span className={good ? "cmpx-good" : "cmpx-bad"}>{value > 0 ? "▲" : "▼"} {Math.abs(value).toFixed(1)}{unit}</span>;
}

// groups: [{ title, isCost, rows: { rowName: { year: amount } } }]
function CompareYears({ financialYears, groups }) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  // Start with the two latest years, so the page is not empty when it opens.
  const a = first || financialYears[financialYears.length - 2] || "";
  const b = second || financialYears[financialYears.length - 1] || "";
  const ready = a && b && a !== b;
  // Always compare the earlier year with the later one.
  const [from, to] = [a, b].sort((x, y) => financialYears.indexOf(x) - financialYears.indexOf(y));

  const total = (group, year) => Object.values(group.rows).reduce((sum, row) => sum + num(row?.[year]), 0);
  const netIncome = (year) => groups.reduce((sum, g) => sum + (g.isCost ? -1 : 1) * total(g, year), 0);
  const income = (year) => groups.filter((g) => !g.isCost).reduce((sum, g) => sum + total(g, year), 0);
  const margin = (year) => (income(year) > 0 ? (netIncome(year) / income(year)) * 100 : null);

  const picker = (id, label, value, onChange, other) => (
    <label className="cmpx-pick" htmlFor={id}>
      {label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {financialYears.map((y) => <option key={y} value={y} disabled={y === other}>{y}</option>)}
      </select>
    </label>
  );

  const header = (
    <div className="cmpx-header">
      <div>
        <h2>Compare two financial years</h2>
        <p>{financialYears.length < 2 ? "Add a second financial year to compare." : "Change either year to update the page."}</p>
      </div>
      <div className="cmpx-pickers">
        {picker("compare-first", "First year", a, setFirst, b)}
        {picker("compare-second", "Second year", b, setSecond, a)}
      </div>
    </div>
  );

  if (!ready) return <section className="cmpx">{header}</section>;

  const totals = groups.map((g) => ({ name: title(g.title), isCost: g.isCost, [from]: total(g, from), [to]: total(g, to) }));
  totals.push({ name: "Net income", [from]: netIncome(from), [to]: netIncome(to) });
  const marginChange = margin(from) === null || margin(to) === null ? null : margin(to) - margin(from);

  const items = groups.flatMap((g) => Object.entries(g.rows).map(([name, row]) => {
    const before = num(row?.[from]);
    const after = num(row?.[to]);
    return { name, isCost: g.isCost, before, after, effect: (g.isCost ? -1 : 1) * (after - before) };
  }));
  const movers = items.filter((m) => m.effect !== 0).sort((x, y) => Math.abs(y.effect) - Math.abs(x.effect)).slice(0, 5);
  const alerts = items
    .filter((m) => m.isCost && percent(m.before, m.after) > 25)
    .sort((x, y) => x.effect - y.effect)
    .slice(0, 4);

  const expense = groups.find((g) => g.title === "expenditure");
  const slices = (year) => Object.entries(expense?.rows || {}).map(([name, row], i) => ({
    name: name.replace(" Expenditure", ""), value: num(row?.[year]), color: COLORS[i % COLORS.length],
  }));

  return (
    <section className="cmpx">
      {header}

      <div className="cmpx-kpis">
        {totals.map((t) => (
          <article className="cmpx-card" key={t.name}>
            <span className="cmpx-label">{t.name}</span>
            <strong>{short(t[to])}</strong>
            <small>{from}: {short(t[from])}</small>
            {t[from] > 0
              ? <Change value={percent(t[from], t[to])} isCost={t.isCost} />
              : <span className={t[to] > t[from] ? "cmpx-good" : "cmpx-muted"}>{t[to] === t[from] ? "No change" : `${t[to] > t[from] ? "Up" : "Down"} ${short(Math.abs(t[to] - t[from]))}`}</span>}
          </article>
        ))}
        <article className="cmpx-card">
          <span className="cmpx-label">Net margin</span>
          <strong>{margin(to) === null ? "—" : `${margin(to).toFixed(1)}%`}</strong>
          <small>{from}: {margin(from) === null ? "—" : `${margin(from).toFixed(1)}%`}</small>
          <Change value={marginChange} unit=" points" />
        </article>
      </div>

      <div className="cmpx-grid">
        <article className="cmpx-card">
          <h3>Totals side by side</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={totals}>
              <CartesianGrid stroke="#eee9dc" vertical={false} />
              <XAxis dataKey="name" fontSize={11} tickLine={false} />
              <YAxis fontSize={11} tickFormatter={short} width={70} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => money(v)} />
              <Legend />
              <Bar dataKey={from} fill={NAVY} maxBarSize={30} isAnimationActive={false} />
              <Bar dataKey={to} fill={GOLD} maxBarSize={30} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </article>

        <article className="cmpx-card">
          <h3>Expenditure breakdown</h3>
          <div className="cmpx-donuts">
            {[from, to].map((year) => (
              <div key={year}>
                <ResponsiveContainer width="100%" height={170}>
                  <PieChart>
                    <Pie data={slices(year)} dataKey="value" nameKey="name" innerRadius={48} outerRadius={75} isAnimationActive={false}>
                      {slices(year).map((s) => <Cell key={s.name} fill={s.color} />)}
                    </Pie>
                    <Tooltip formatter={(v) => money(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <b>{year}</b>
                <small>{short(total(expense || { rows: {} }, year))}</small>
              </div>
            ))}
          </div>
          <ul className="cmpx-legend">
            {slices(to).map((s) => <li key={s.name}><i style={{ background: s.color }} />{s.name}</li>)}
          </ul>
        </article>
      </div>

      <div className="cmpx-grid">
        <article className="cmpx-card">
          <h3>Biggest effects on net income</h3>
          <table>
            <thead><tr><th>Item</th><th>Effect</th><th>Change</th></tr></thead>
            <tbody>
              {movers.map((m) => (
                <tr key={m.name}>
                  <td>{m.name}</td>
                  <td className={m.effect > 0 ? "cmpx-good" : "cmpx-bad"}>{m.effect > 0 ? "+" : ""}{short(m.effect)}</td>
                  <td><Change value={percent(m.before, m.after)} isCost={m.isCost} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>

        <article className="cmpx-card">
          <h3>Costs up more than 25%</h3>
          {alerts.length === 0 && <p className="cmpx-muted">No cost rose by more than 25%.</p>}
          {alerts.map((m) => (
            <div className="cmpx-alert" key={m.name}>
              <span aria-hidden="true">⚠</span>
              <span>{m.name}</span>
              <b>{short(m.before)} to {short(m.after)}</b>
            </div>
          ))}
        </article>
      </div>

      <article className="cmpx-card">
        <h3>All items</h3>
        <div className="cmpx-scroll">
          <table>
            <thead><tr><th>Item</th><th>{from}</th><th>{to}</th><th>Change</th><th>Change %</th></tr></thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.name}>
                  <td>{m.name}</td>
                  <td>{money(m.before)}</td>
                  <td>{money(m.after)}</td>
                  <td>{m.after > m.before ? "+" : ""}{money(m.after - m.before)}</td>
                  <td><Change value={percent(m.before, m.after)} isCost={m.isCost} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}

export default CompareYears;
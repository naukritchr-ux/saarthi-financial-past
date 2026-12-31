import React, { useState } from "react";
import "./RevenueReport.css";
import CompareCharts from "./CompareCharts";
import CompareBreakdown from "./CompareBreakdown";

const money = (n) => `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// groups: [{ title, isCost, rows: { rowName: { year: amount } } }]
function CompareYears({ financialYears, groups }) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const ready = first && second && first !== second;
  // Always compare the earlier year with the later one.
  const [from, to] = ready
    ? [first, second].sort((a, b) => financialYears.indexOf(a) - financialYears.indexOf(b))
    : ["", ""];

  const total = (group, year) => Object.values(group.rows).reduce((sum, row) => sum + num(row?.[year]), 0);
  const netIncome = (year) => groups.reduce((sum, g) => sum + (g.isCost ? -1 : 1) * total(g, year), 0);

  const line = (label, a, b, isCost, strong) => {
    const change = b - a;
    const good = isCost ? change < 0 : change > 0;
    return (
      <tr key={label}>
        <td className={strong ? "strong" : ""}>{label}</td>
        <td className="r">{money(a)}</td>
        <td className="r">{money(b)}</td>
        <td className={`r ${change && !good ? "bad" : ""}`}>{change > 0 ? "+" : ""}{money(change)}</td>
        <td className="r">{a > 0 ? `${((change / a) * 100).toFixed(1)}%` : "—"}</td>
      </tr>
    );
  };

  // Every item that moved net income, largest effect first.
  const movers = ready
    ? groups
        .flatMap((g) => Object.entries(g.rows).map(([name, row]) => ({ name, effect: (g.isCost ? -1 : 1) * (num(row?.[to]) - num(row?.[from])) })))
        .filter((m) => m.effect !== 0)
        .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
    : [];

  const yearly = financialYears.map((year) => {
    const sum = (title) => total(groups.find((g) => g.title === title), year);
    const revenue = sum("revenue");
    const income = revenue + sum("interest");
    const net = netIncome(year);
    return { year, revenue, costs: sum("expenditure") + sum("salary"), net, margin: income > 0 ? (net / income) * 100 : null };
  });

  const picker = (id, label, value, onChange, other) => (
    <>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select year</option>
        {financialYears.map((y) => <option key={y} value={y} disabled={y === other}>{y}</option>)}
      </select>
    </>
  );

  return (
    <section className="rvd-screen">
      <div className="rvr-download">
        <div className="rvr-download-text">
          <strong>Compare two years</strong>
          <small>{financialYears.length < 2 ? "Add a second financial year to compare." : "Select two financial years."}</small>
        </div>
        <div className="rvr-download-actions">
          {picker("compare-first", "First year", first, setFirst, second)}
          {picker("compare-second", "Second year", second, setSecond, first)}
        </div>
      </div>

      {ready && <CompareCharts from={from} to={to} yearly={yearly} />}
      {ready && <CompareBreakdown from={from} to={to} groups={groups} yearly={yearly} />}

      {ready && (
        <article className="rvd-card">
          <h2>{from} compared with {to}</h2>
          <p className="rvd-sub">
            Net income {netIncome(to) >= netIncome(from) ? "rose" : "fell"} by {money(Math.abs(netIncome(to) - netIncome(from)))}.
            {movers.length > 0 && ` Biggest effects: ${movers.slice(0, 3).map((m) => `${m.name} (${m.effect > 0 ? "+" : ""}${money(m.effect)})`).join(", ")}.`}
          </p>
          <div className="rvd-table-wrap">
            <table className="rvd-table">
              <thead><tr><th>Item</th><th className="r">{from}</th><th className="r">{to}</th><th className="r">Change</th><th className="r">Change %</th></tr></thead>
              {groups.map((g) => (
                <tbody key={g.title}>
                  {Object.entries(g.rows).map(([name, row]) => line(name, num(row?.[from]), num(row?.[to]), g.isCost))}
                  {line(`Total ${g.title}`, total(g, from), total(g, to), g.isCost, true)}
                </tbody>
              ))}
              <tfoot>{line("Net income", netIncome(from), netIncome(to), false, true)}</tfoot>
            </table>
          </div>
        </article>
      )}
    </section>
  );
}

export default CompareYears;

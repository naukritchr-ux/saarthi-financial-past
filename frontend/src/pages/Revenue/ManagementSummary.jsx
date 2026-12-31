import React from "react";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const short = (n) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(1)} L`;
  return `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
};

// Plain sentences comparing one year with the year before it.
function ManagementSummary({ financialYears, year, revenue, expenditure, salary, interestReceived }) {
  const index = year === "all" ? financialYears.length - 1 : financialYears.indexOf(year);
  if (index < 1) return null;
  const now = financialYears[index];
  const before = financialYears[index - 1];

  const groups = [[revenue, 1], [expenditure, -1], [salary, -1], [interestReceived, 1]];
  const net = (y) => groups.reduce((sum, [rows, sign]) => sum + sign * Object.values(rows).reduce((t, r) => t + num(r?.[y]), 0), 0);
  const change = net(now) - net(before);

  const reasons = groups
    .flatMap(([rows, sign]) => Object.entries(rows).map(([name, r]) => ({ name, diff: num(r?.[now]) - num(r?.[before]), sign })))
    // Only items that pushed net income in the same direction as the total change.
    .filter((m) => m.diff * m.sign * change > 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, 3);

  const checks = [];
  ["Recruitment", "Franchisee", "Job portal"].forEach((line) => {
    const rev = (y) => num(revenue[`${line} Revenue`]?.[y]);
    const cost = (y) => num(expenditure[`${line} Expenditure`]?.[y]) + num(salary[`${line} Salary`]?.[y]);
    if (!rev(before) || !cost(before)) return;
    const revPct = (rev(now) / rev(before) - 1) * 100;
    const costPct = (cost(now) / cost(before) - 1) * 100;
    if (revPct < -50) checks.push(`${line} revenue is down ${Math.abs(revPct).toFixed(0)}%. Check that the figures for ${now} are complete.`);
    else if (costPct > 0 && costPct - revPct > 10) checks.push(`${line} costs rose ${costPct.toFixed(0)}% while its revenue ${revPct < 0 ? "fell" : "rose"} ${Math.abs(revPct).toFixed(0)}%. Check what drove the spending.`);
  });
  if (net(now) < 0) checks.unshift(`${now} made a loss of ${short(Math.abs(net(now)))}. Review the largest costs.`);

  return (
    <article className="rvd-card">
      <h2>Management summary: {now}</h2>
      <p><b>What changed:</b> net income {change >= 0 ? "rose" : "fell"} by {short(Math.abs(change))} from {before}, to {short(net(now))}.</p>
      {reasons.length > 0 && (
        <p><b>Why:</b> {reasons.map((r) => `${r.name} ${r.diff > 0 ? "up" : "down"} ${short(Math.abs(r.diff))}`).join(", ")}.</p>
      )}
      <p><b>What to check:</b></p>
      <ul>
        {(checks.length ? checks : ["No loss, and no business line's costs grew much faster than its revenue."]).map((c) => <li key={c}>{c}</li>)}
      </ul>
    </article>
  );
}

export default ManagementSummary;

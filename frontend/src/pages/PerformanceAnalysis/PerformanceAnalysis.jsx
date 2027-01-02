import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "../../context/DataContext";
import { PERIODS, ROLES, financialYear, inPeriod, key, performance, salaryLookup, salaryMap, summarise } from "./analyse";
import { exportExcel, exportPdf } from "./exportReport";
import PersonView from "./PersonView";
import { CLIENT_COLUMNS, COLUMNS, money, show } from "./columns";
import { clientList } from "./clientList";
import "../Revenue/revenue.css";
import "../Revenue/revenueDashboard.css";
import "./PerformanceAnalysis.css";
import Picker from "./Picker";

function PerformanceAnalysis() {
  const { rows = [], loading, error } = useData();
  const [role, setRole] = useState("BD Member");
  const [person, setPerson] = useState("All");
  const [year, setYear] = useState("All");
  const [period, setPeriod] = useState("All");
  const [measure, setMeasure] = useState("profit");
  const [salaries, setSalaries] = useState({});
  const [salaryError, setSalaryError] = useState(false);

  useEffect(() => {
    fetch("/api/expenses")
      .then((r) => r.json())
      .then((r) => (r.success ? setSalaries(salaryMap(r.data || [])) : setSalaryError(true)))
      .catch(() => setSalaryError(true));
  }, []);

  const franchisee = role === "Franchisee";
  const years = [...new Set(rows.map(financialYear).filter(Boolean))].sort();
  const chosen = year === "All" ? years : [year];
  const columns = COLUMNS.filter(([k]) => !(franchisee && k === "salary"));

  const byName = new Map();
  const periodRows = rows.filter((r) => inPeriod(r, period));
  const options = { salaryFor: salaryLookup(rows, salaries, role), franchisee, period };
  periodRows.forEach((r) => {
    const k = key(r[ROLES[role]]);
    if (k) byName.set(k, [...(byName.get(k) || []), r]);
  });
  const people = [...byName.values()]
    .filter((list) => list.some((r) => chosen.includes(financialYear(r))))
    .map((list) => performance(list, String(list[0][ROLES[role]]).trim(), chosen, options))
    .sort((a, b) => (b[measure] ?? -Infinity) - (a[measure] ?? -Infinity));

  const single = person !== "All";
  const mine = single ? byName.get(key(person)) || [] : [];
  const yearly = chosen
    .filter((y) => mine.some((r) => financialYear(r) === y))
    .map((y) => ({ year: `FY ${y}`, ...performance(mine, person, [y], options) }));
  const me = people.find((p) => key(p.name) === key(person));
  const total = (k) => (single ? me?.[k] || 0 : people.reduce((sum, p) => sum + p[k], 0));
  const missing = !franchisee && (single ? yearly : people).some((p) => p.missing > 0);

  // Whole team, year by year: money is the sum of every member; clients are counted once.
  const members = [...byName.values()].filter((list) => list.some((r) => chosen.includes(financialYear(r))));
  const team = chosen.map((y) => {
    const all = [...byName.values()].flat();
    const each = [...byName.values()]
      .filter((list) => list.some((r) => financialYear(r) === y))
      .map((list) => performance(list, String(list[0][ROLES[role]]).trim(), [y], options));
    const sum = (k) => each.reduce((t, p) => t + p[k], 0);
    // Rates and growth come from the team's records, not from adding up percentages.
    const whole = performance(all, "", [y], { ...options, franchisee: true });
    return {
      ...summarise(all.filter((r) => financialYear(r) === y)),
      salary: sum("salary"),
      profit: sum("profit"),
      missing: sum("missing"),
      growth: whole.growth,
      year: `FY ${y}`,
    };
  });

  const clientRows = mine.filter((r) => chosen.includes(financialYear(r)));
  const periodName = PERIODS.find(([v]) => v === period)[1];
  const title = `${single ? person : `${role} ranking`} - ${year === "All" ? "All years" : `FY ${year}`} - ${periodName}`;
  const sections = () => {
    const table = (name, first, list, label, cols = columns) => ({
      name,
      head: [first, ...cols.map(([, text]) => text)],
      rows: list.map((p) => [label(p), ...cols.map(([k]) => p[k])]),
      kinds: ["text", ...cols.map(([k]) => k)],
    });
    return single
      ? [
          table("By year", "Financial year", yearly, (p) => p.year),
          table("Clients", "Client", clientList(clientRows), (c) => c.name, CLIENT_COLUMNS),
        ]
      : [
          table("Ranking", role, people, (p) => p.name),
          table("Team by year", "Financial year", team, (p) => p.year),
        ];
  };

  const head = (first) => (
    <thead><tr><th>{first}</th>{columns.map(([k, label]) => <th className="r" key={k}>{label}</th>)}</tr></thead>
  );
  const cells = (p) => columns.map(([k]) => (
    <td className={`r${k === "profit" ? (p.profit < 0 ? " pa-loss" : " pa-gain") : ""}`} key={k}>
      {show(k, p[k])}{k === "profit" && p.missing > 0 ? " *" : ""}
    </td>
  ));

  return (
    <div className="revenue-page analysis-page">
      <header className="rvd-banner">
        <div className="rvd-banner-top">
          <div>
            <h1>Performance Analysis</h1>
            <p>Year-wise results and profit for BD members, team leaders and franchisees.</p>
          </div>
        </div>
      </header>

      <div className="rvd-screen">
        <article className="rvd-card pa-filters">
          <Picker label="View" value={role} options={Object.keys(ROLES).map((r) => [r, r])} onChange={(r) => { setRole(r); setPerson("All"); }} />
          <Picker key={role} searchable label={role} value={person} options={[["All", "All"], ...[...byName.values()].map((l) => String(l[0][ROLES[role]]).trim()).sort().map((n) => [n, n])]} onChange={setPerson} />
          <Picker label="Financial year" value={year} options={[["All", "All years"], ...[...years].reverse().map((y) => [y, y])]} onChange={setYear} />
          <Picker label="Quarter or month" value={period} options={PERIODS.map(([v, text]) => [v, text])} onChange={setPeriod} />
          {!single && <Picker label="Rank by" value={measure} options={columns} onChange={setMeasure} />}
          <div className="pa-export">
            <button type="button" disabled={loading || Boolean(error)} onClick={() => exportExcel(title, sections())}>Export Excel</button>
            <button type="button" disabled={loading || Boolean(error)} onClick={() => exportPdf(title, sections())}>Export PDF</button>
          </div>
        </article>

        {loading && <div className="rvd-card">Loading client records…</div>}
        {error && <div className="rvd-card" role="alert">{String(error)}</div>}
        {salaryError && !franchisee && <div className="rvd-card" role="alert">Salary could not be loaded from Expenses, so profit is shown before salary.</div>}

        {!loading && !error && (
          <>
            <div className="rvd-kpi-grid">
              {["billing", "received", "outstanding", "creditNote", "profit"].map((k) => (
                <article className="rvd-kpi" key={k}>
                  <div className="rvd-kpi-head"><span>{COLUMNS.find((c) => c[0] === k)[1]}</span></div>
                  <strong>{money(total(k))}</strong>
                  {k === "received" && <small>Collection {show("collection", total("billing") ? (total("received") / total("billing")) * 100 : null)}</small>}
                </article>
              ))}
            </div>

            <article className="rvd-card">
              <h2>{single ? `${person}: year by year` : `Whole team: year by year (all ${role.toLowerCase()}s)`}</h2>
              <div style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={single ? yearly : team} margin={{ top: 8, right: 16 }}>
                    <CartesianGrid stroke="#eee9dc" vertical={false} />
                    <XAxis dataKey="year" />
                    <YAxis width={110} tickFormatter={money} />
                    <ReferenceLine y={0} stroke="#8a8272" />
                    <Tooltip formatter={money} />
                    <Legend />
                    <Bar dataKey="billing" name="Total billing" fill="#12263f" maxBarSize={32} />
                    <Bar dataKey="received" name="Received" fill="#c9a227" maxBarSize={32} />
                    <Bar dataKey="profit" name="Profit" fill="#2f7d5b" maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {!single && (
                <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
                  <table className="rvd-table">
                    {head("Financial year")}
                    <tbody>{team.map((p) => <tr key={p.year}><td>{p.year}</td>{cells(p)}</tr>)}</tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="rvd-card">
              <h2>{single ? `${person}: performance by financial year` : `${role} profit ranking`}</h2>
              <p className="rvd-sub">Profit = received − franchisee share on received{franchisee ? "" : " − salary"}. A blank franchisee share is taken as 75% of the service charge amount. Other office costs are not deducted.{role === "Team Leader" ? " Team Leader salary includes their BD members' salaries; a member under several leaders is split by record count." : ""}{period !== "All" ? " Salary is the yearly figure divided for the period." : ""} Collection % = received ÷ total billing. Billing change compares the same period of the previous year, so a year still in progress reads low. Placements are records whose joining date has passed, excluding credit notes.{missing ? " * Salary missing for at least one year, so profit is overstated." : ""}</p>
              <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
                <table className="rvd-table">
                  {head(single ? "Financial year" : role)}
                  <tbody>
                    {single
                      ? yearly.map((p) => <tr key={p.year}><td>{p.year}</td>{cells(p)}</tr>)
                      : people.map((p) => <tr key={p.name}><td>{p.name}</td>{cells(p)}</tr>)}
                    {!(single ? yearly : people).length && <tr><td colSpan={columns.length + 1}>No records for this selection.</td></tr>}
                  </tbody>
                  {single && me && <tfoot><tr><td className="strong">Total</td>{cells(me)}</tr></tfoot>}
                </table>
              </div>
            </article>

            {single && <PersonView key={`${role}|${person}`} rows={clientRows} person={person} />}
          </>
        )}
      </div>
    </div>
  );
}

export default PerformanceAnalysis;

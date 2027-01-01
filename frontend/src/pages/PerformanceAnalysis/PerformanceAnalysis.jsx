import React, { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "../../context/DataContext";
import { ROLES, STATUSES, analyse, financialYear, monthlyByYear, pastYears, previousYear } from "./analyse";
import "../Revenue/revenue.css";
import "../Revenue/revenueDashboard.css";
import "./PerformanceAnalysis.css";
import PersonView from "./PersonView";

const money = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const MEASURES = { clients: "Acquired clients", enquiries: "Enquiries", billing: "Total billing", net: "Net amount" };
const show = (key, v) => (key === "enquiries" || key === "clients" ? v : money(v));

function PerformanceAnalysis() {
  const { rows = [], loading, error } = useData();
  const [role, setRole] = useState("BD Member");
  const [year, setYear] = useState("All");
  const [measure, setMeasure] = useState("clients");
  const [person, setPerson] = useState("All");
  const [info, setInfo] = useState("ALL");
  const [rate, setRate] = useState("");
  const [team, setTeam] = useState("All");

  const years = pastYears();
  const recent = rows.filter((r) => years.includes(financialYear(r)));
  const teams = [...new Set(recent.map((r) => String(r["Team Leader"] || "").trim()).filter(Boolean))].sort();
  const teamRows = team === "All" ? rows : rows.filter((r) => String(r["Team Leader"] || "").trim() === team);
  // Everyone in the current view, used for the selector and the rank.
  const everyone = analyse(teamRows.filter((r) => years.includes(financialYear(r))), role, year, info).sort((a, b) => b[measure] - a[measure]);
  const rank = everyone.findIndex((p) => p.name.toLowerCase() === person.toLowerCase()) + 1;
  const single = person !== "All";
  const scoped = single ? teamRows.filter((r) => String(r[ROLES[role]] || "").trim().replace(/\s+/g, " ").toLowerCase() === person.toLowerCase()) : teamRows;
  const chartYear = year === "All" ? years[0] : year;
  const trend = monthlyByYear(scoped, years, info);
  const recentScoped = scoped.filter((r) => years.includes(financialYear(r)));
  const people = analyse(year === "All" ? recentScoped : scoped, role, year, info, rate).sort((a, b) => b[measure] - a[measure]);
  const total = (key) => people.reduce((sum, p) => sum + p[key], 0);

  const billingIn = (fy) => analyse(scoped, role, fy, info).reduce((sum, p) => sum + p.billing, 0);
  const before = chartYear ? billingIn(previousYear(chartYear)) : 0;
  const growth = before > 0 ? ((billingIn(chartYear) - before) / before) * 100 : null;


  const topNet = [...people].sort((a, b) => b.net - a.net)[0];
  const insights = [
    !single && people[0] && `${people[0].name} leads on ${MEASURES[measure].toLowerCase()} with ${show(measure, people[0][measure])}.`,
    growth !== null && `Billing in FY ${chartYear} is ${growth >= 0 ? "up" : "down"} ${Math.abs(growth).toFixed(1)}% on the year before.`,
    !single && topNet && topNet.net > 0 && `${topNet.name} has the highest net amount, ${money(topNet.net)}.`,
  ].filter(Boolean);

  const cards = [
    ...(single
      ? [[`Rank by ${MEASURES[measure].toLowerCase()}`, rank ? `${rank} of ${everyone.length}` : "—"], ["Acquired clients", total("clients")]]
      : [[`${role}s`, people.length], [`Top by ${MEASURES[measure].toLowerCase()}`, people[0]?.name || "—"]]),
    ["Total billing", money(total("billing"))],
    ["Net amount", money(total("net"))],
    [`Billing growth${chartYear ? `, FY ${chartYear}` : ""}`, growth === null ? "—" : `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%`],
  ];

  return (
    <div className="revenue-page analysis-page">
      <header className="rvd-banner">
        <div className="rvd-banner-top">
          <div>
            <h1>Performance Analysis</h1>
            <p>Compare BD members, team leaders and franchisees using client master records.</p>
          </div>
        </div>
      </header>

      <div className="rvd-screen">
        <article className="rvd-card pa-filters">
          <label>View<select value={role} onChange={(e) => { setRole(e.target.value); setPerson("All"); }}>{Object.keys(ROLES).map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>{role}<select value={person} onChange={(e) => setPerson(e.target.value)}><option value="All">All</option>{everyone.map((p) => p.name).sort().map((n) => <option key={n}>{n}</option>)}</select></label>
          <label>Financial year<select value={year} onChange={(e) => setYear(e.target.value)}><option value="All">Last 3 years</option>{years.map((y) => <option key={y}>{y}</option>)}</select></label>
          <label>Team<select value={team} onChange={(e) => { setTeam(e.target.value); setPerson("All"); }}><option>All</option>{teams.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Rank by<select value={measure} onChange={(e) => setMeasure(e.target.value)}>{Object.entries(MEASURES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Info status<select value={info} onChange={(e) => setInfo(e.target.value)}>{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Expenditure %<input type="number" min="0" max="100" placeholder="Optional" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
        </article>

        {loading && <div className="rvd-card">Loading client records…</div>}
        {error && <div className="rvd-card" role="alert">{String(error)}</div>}

        {!loading && !error && (
          <>
            <div className="rvd-kpi-grid">
              {cards.map(([label, value]) => (
                <article className="rvd-kpi" key={label}>
                  <div className="rvd-kpi-head"><span>{label}</span></div>
                  <strong>{value}</strong>
                </article>
              ))}
            </div>

            {!single && (
            <article className="rvd-card">
              <h2>Top 10 by {MEASURES[measure].toLowerCase()}</h2>
              <div style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={people.slice(0, 10)} layout="vertical" margin={{ right: 24 }}>
                    <CartesianGrid stroke="#eee9dc" horizontal={false} />
                    <XAxis type="number" tickFormatter={(v) => show(measure, v)} />
                    <YAxis type="category" dataKey="name" width={170} interval={0} />
                    <Tooltip formatter={(v) => [show(measure, v), MEASURES[measure]]} />
                    <Bar dataKey={measure} fill="#c9a227" maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
            )}

            <div className="pa-grid">
              <article className="rvd-card">
                <h2>Monthly billing, last 3 years</h2>
                <p className="rvd-sub">By month the client was acquired.</p>
                <div style={{ height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend}>
                      <CartesianGrid stroke="#eee9dc" vertical={false} />
                      <XAxis dataKey="month" />
                      <YAxis width={90} tickFormatter={money} />
                      <Tooltip formatter={money} />
                      <Legend />
                      {years.map((y, i) => <Line key={y} dataKey={y} name={`FY ${y}`} stroke={["#12263f", "#c9a227", "#2f7d5b"][i]} strokeWidth={2} />)}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="rvd-card">
                <h2>Key insights</h2>
                <ul className="pa-insights">{insights.map((i) => <li key={i}>{i}</li>)}</ul>
              </article>
            </div>

            {single ? (
              <PersonView rows={teamRows} role={role} person={person} years={years} year={year} info={info} />
            ) : (
            <article className="rvd-card">
              <h2>{role} ranking</h2>
              <p className="rvd-sub">Same measures and rules as the report pages. Net amount = billing − franchisee share.</p>
              <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
                <table className="rvd-table">
                  <thead><tr><th>Rank</th><th>{role}</th>{["Acquired clients", "Enquiries", "Franchisees", "Total billing", "Net amount", ...(rate ? ["Expenditure"] : [])].map((h) => <th className="r" key={h}>{h}</th>)}</tr></thead>
                  <tbody>
                    {!people.length && <tr><td colSpan={rate ? 8 : 7}>No records for this selection.</td></tr>}
                    {people.map((p, i) => (
                      <tr key={p.name}>
                        <td>{i + 1}</td><td>{p.name}</td><td className="r">{p.clients}</td><td className="r">{p.enquiries}</td><td className="r">{p.franchisees}</td>
                        <td className="r">{money(p.billing)}</td><td className="r">{money(p.net)}</td>
                        {rate && <td className="r">{money(p.expenditure)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default PerformanceAnalysis;

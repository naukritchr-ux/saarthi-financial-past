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
import { editId, withEdits } from "./edits";

// Table format: these rows, in this order, with one column per financial year.
const TL_COLUMNS = [
  ["clients", "Acquired clients"],
  ["placements", "Placements"],
  ["billing", "Total billing"],
  ["received", "Received"],
  ["outstanding", "Outstanding"],
  ["creditNote", "Credit note"],
  ["share", "Franchisee share"],
  ["bdSalary", "BD's salary"],
  ["tlSalary", "TL salary"],
  ["tax", "Tax (GST)"],
  ["profit", "Net income"],
];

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

  const [edits, setEdits] = useState({});
  const [draft, setDraft] = useState(null); // { id, values } while the table is being edited
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    fetch("/api/performance-adjustments")
      .then((r) => r.json())
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        setEdits(Object.fromEntries(r.data.map((e) => [editId(e.view, e.person, e.financial_year), e.amounts])));
      })
      .catch(() => setEditError("Saved edits could not be loaded, so calculated figures are shown. Check that 002_performance_adjustments.sql has been run."));
  }, []);

  const franchisee = role === "Franchisee";
  const years = [...new Set(rows.map(financialYear).filter(Boolean))].sort();
  const chosen = year === "All" ? years : [year];
  // The same format for all three views; only the salary rows differ.
  const columns = role === "Team Leader"
    ? TL_COLUMNS
    : TL_COLUMNS.filter(([k]) => k !== "tlSalary" && !(franchisee && k === "bdSalary"))
      .map((c) => (c[0] === "bdSalary" ? ["salary", "BD's salary"] : c));

  const byName = new Map();
  const periodRows = rows.filter((r) => inPeriod(r, period));
  const options = { salaryFor: salaryLookup(rows, salaries, role), franchisee, period };
  periodRows.forEach((r) => {
    const k = key(r[ROLES[role]]);
    if (k) byName.set(k, [...(byName.get(k) || []), r]);
  });
  const adjusted = (list, name, ys) => withEdits(list, name, ys, options, edits, role);
  const people = [...byName.values()]
    .filter((list) => list.some((r) => chosen.includes(financialYear(r))))
    .map((list) => adjusted(list, String(list[0][ROLES[role]]).trim(), chosen))
    .sort((a, b) => (b[measure] ?? -Infinity) - (a[measure] ?? -Infinity));

  const single = person !== "All";
  const mine = single ? byName.get(key(person)) || [] : [];
  const yearly = chosen
    .filter((y) => mine.some((r) => financialYear(r) === y))
    .map((y) => ({ year: `FY ${y}`, ...adjusted(mine, person, [y]) }));
  const me = people.find((p) => key(p.name) === key(person));
  const total = (k) => (single ? me?.[k] || 0 : people.reduce((sum, p) => sum + p[k], 0));
  const missing = !franchisee && (single ? yearly : people).some((p) => p.missing > 0);

  // Whole team, year by year: money is the sum of every member; clients are counted once.
  const members = [...byName.values()].filter((list) => list.some((r) => chosen.includes(financialYear(r))));
  const team = chosen.map((y) => {
    const all = [...byName.values()].flat();
    const each = [...byName.values()]
      .filter((list) => list.some((r) => financialYear(r) === y))
      .map((list) => adjusted(list, String(list[0][ROLES[role]]).trim(), [y]));
    const sum = (k) => each.reduce((t, p) => t + p[k], 0);
    // Rates and growth come from the team's records, not from adding up percentages.
    const whole = performance(all, "", [y], { ...options, franchisee: true });
    const counted = summarise(all.filter((r) => financialYear(r) === y));
    ["clients", "placements", "billing", "received", "outstanding", "creditNote", "share", "tax"]
      .forEach((k) => { counted[k] += each.reduce((t, p) => t + (p.delta[k] || 0), 0); });
    return {
      ...counted,
      salary: sum("salary"),
      ...Object.fromEntries(["tlSalary", "tlMissing", "bdSalary", "bdMissing"].map((k) => [k, sum(k)])),
      profit: sum("profit"),
      missing: sum("missing"),
      growth: whole.growth,
      year: `FY ${y}`,
    };
  });

  const clientRows = mine.filter((r) => chosen.includes(financialYear(r)));
  const periodName = PERIODS.find(([v]) => v === period)[1];
  const heading = role === "Team Leader" ? "TL" : role === "BD Member" ? "BD" : "Franchisee";
  const title = `${single ? `${heading} ${person}` : `${role} ranking`} - ${year === "All" ? "All years" : `FY ${year}`} - ${periodName}`;
  const sections = () => {
    const table = (name, first, list, label, cols = columns) => ({
      name,
      head: [first, ...cols.map(([, text]) => text)],
      rows: list.map((p) => [label(p), ...cols.map(([k]) => valueOf(k, p))]),
      kinds: ["text", ...cols.map(([k]) => k)],
    });
    const years = (name) => ({
      name,
      head: ["Measure", ...yearColumns.map((p) => p.year)],
      rows: columns.map(([k, label]) => [label, ...yearColumns.map((p) => valueOf(k, p))]),
      rowKinds: columns.map(([k]) => k),
    });
    return single
      ? [
          years("By year"),
          table("Clients", "Client", clientList(clientRows), (c) => c.name, CLIENT_COLUMNS),
        ]
      : [
          table("Ranking", role, people, (p) => p.name),
          years("Team by year"),
        ];
  };

  // A missing salary reads "Not entered", not ₹0.
  const missingFor = { salary: "missing", tlSalary: "tlMissing", bdSalary: "bdMissing" };
  const valueOf = (k, p) => (p[missingFor[k]] > 0 && !p[k] ? "Not entered" : p[k]);
  // Editing: one person, full years. Net income is always calculated.
  const draftId = `${role}|${person}|${year}`;
  const editable = single && period === "All" && yearly.length > 0;
  const editing = editable && draft?.id === draftId;
  const round = (n) => Math.round(n * 100) / 100;
  const startEdit = () => {
    const values = {};
    yearly.forEach((p) => columns.forEach(([k]) => {
      const v = valueOf(k, p);
      values[`${p.year}|${k}`] = typeof v === "number" ? String(round(v)) : "";
    }));
    setEditError("");
    setDraft({ id: draftId, values });
  };
  const saveEdit = async () => {
    setSaving(true);
    setEditError("");
    try {
      for (const p of yearly) {
        const y = p.year.slice(3);
        const calculated = performance(mine, person, [y], options);
        const amounts = {};
        columns.filter(([k]) => k !== "profit").forEach(([k]) => {
          const typed = draft.values[`${p.year}|${k}`].trim();
          if (typed === "") return; // an empty box goes back to the calculated figure
          const auto = valueOf(k, calculated);
          if (typeof auto !== "number" || round(Number(typed)) !== round(auto)) amounts[k] = Number(typed);
        });
        const id = editId(role, person, y);
        if (!edits[id] && !Object.keys(amounts).length) continue;
        const response = await fetch("/api/performance-adjustments", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ view: role, person: key(person), financial_year: y, amounts }),
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.message);
        setEdits((now) => ({ ...now, [id]: Object.keys(amounts).length ? amounts : undefined }));
      }
      setDraft(null);
    } catch (e) {
      setEditError(`Could not save: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const byYear = single ? yearly : team;
  const yearColumns = byYear;
  const yearTable = (
    <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
      <table className="rvd-table">
        <thead><tr><th>Measure</th>{yearColumns.map((p) => <th className="r" key={p.year}>{p.year}</th>)}</tr></thead>
        <tbody>
          {!yearColumns.length && <tr><td>No records for this selection.</td></tr>}
          {yearColumns.length > 0 && columns.map(([k, label]) => (
            <tr key={k} className={k === "profit" ? "pa-net" : undefined}>
              <td className="strong">{label}</td>
              {yearColumns.map((p) => (
                <td className={`r${k === "profit" ? (p.profit < 0 ? " pa-loss" : " pa-gain") : ""}`} key={p.year}>
                  {editing && k !== "profit" ? (
                    <input className="pa-input" type="number" min="0" step="any" aria-label={`${label}, ${p.year}`} value={draft.values[`${p.year}|${k}`] ?? ""}
                      onChange={(e) => setDraft({ ...draft, values: { ...draft.values, [`${p.year}|${k}`]: e.target.value } })} />
                  ) : (
                    <>
                      {show(k, valueOf(k, p))}{k === "profit" && p.missing > 0 ? " *" : ""}
                      {single && p.edited.includes(k) && <span className="pa-edited" title="Edited by hand"> ✎</span>}
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const noSalary = single && !franchisee ? yearly.filter((p) => p.tlMissing > 0).map((p) => p.year) : [];

  const head = (first) => (
    <thead><tr><th>{first}</th>{columns.map(([k, label]) => <th className="r" key={k}>{label}</th>)}</tr></thead>
  );
  const cells = (p) => columns.map(([k]) => (
    <td className={`r${k === "profit" ? (p.profit < 0 ? " pa-loss" : " pa-gain") : ""}`} key={k}>
      {show(k, valueOf(k, p))}{k === "profit" && p.missing > 0 ? " *" : ""}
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
        {salaryError && !franchisee && <div className="rvd-card" role="alert">Salary could not be loaded from Expenses, so net income is shown before salary.</div>}

        {!loading && !error && (
          <>
            <div className="rvd-kpi-grid">
              {["billing", "received", "outstanding", "creditNote", ...(single && !franchisee ? ["salary"] : []), "profit"].map((k) => (
                <article className="rvd-kpi" key={k}>
                  <div className="rvd-kpi-head"><span>{columns.find((c) => c[0] === k)?.[1] ?? COLUMNS.find((c) => c[0] === k)[1]}</span></div>
                  <strong>{k === "salary" && me ? show(k, valueOf(k, me)) : money(total(k))}</strong>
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
                    <Bar dataKey="profit" name="Net income" fill="#2f7d5b" maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {!single && yearTable}
            </article>

            <article className="rvd-card">
              <h2>{single ? `${heading}: ${person}` : `${role} net income ranking`}</h2>
              {single && (
                <div className="pa-actions">
                  {editing ? (
                    <>
                      <button type="button" className="rvd-btn rvd-btn-gold" disabled={saving} onClick={saveEdit}>{saving ? "Saving…" : "Save changes"}</button>
                      <button type="button" className="rvd-btn exp-secondary" disabled={saving} onClick={() => setDraft(null)}>Cancel</button>
                      <span className="rvd-sub">Clear a box to go back to the calculated figure.</span>
                    </>
                  ) : (
                    <button type="button" className="rvd-btn rvd-btn-gold" disabled={!editable} onClick={startEdit}>Edit table</button>
                  )}
                  {period !== "All" && <span className="rvd-sub">Choose Full year to edit.</span>}
                </div>
              )}
              {editError && <p className="rvd-sub pa-loss" role="alert">{editError}</p>}
              {single ? yearTable : (
                <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
                  <table className="rvd-table">
                    {head(role)}
                    <tbody>
                      {people.map((p) => <tr key={p.name}><td>{p.name}</td>{cells(p)}</tr>)}
                      {!people.length && <tr><td colSpan={columns.length + 1}>No records for this selection.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="rvd-sub">Net income = received − GST on received − franchisee share on received{franchisee ? "" : " − salary"}. A blank franchisee share is taken as 75% of the service charge amount. Other office costs are not deducted.{role === "Team Leader" ? " Team Leader salary includes their BD members' salaries; a member under several leaders is split by record count." : ""}{period !== "All" ? " Salary is the yearly figure divided for the period." : ""} Placements are records whose joining date has passed, excluding credit notes. ✎ marks a figure edited by hand; the client list below is not changed by edits.{missing ? " * Salary missing for at least one year, so net income is overstated." : ""}</p>
              {noSalary.length > 0 && <p className="rvd-sub" role="status">No salary found for {person} in {noSalary.join(", ")}. In Expenses, add a Salary entry for each year using this exact name.</p>}
            </article>

            {single && <PersonView key={`${role}|${person}`} rows={clientRows} person={person} />}
          </>
        )}
      </div>
    </div>
  );
}

export default PerformanceAnalysis;

import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MdBolt, MdHomeWork, MdPayments } from "react-icons/md";
import "../Revenue/revenue.css";
import "../Revenue/revenueDashboard.css";
import "./Expenses.css";

const CATEGORIES = ["Salary", "Rent", "Electricity"];
const COLORS = ["#12263f", "#c9a227", "#2f7d5b", "#8fa3bf"];
const EMPTY = { financial_year: "", category: "Salary", employee_name: "", position: "", location: "", reference: "", amount: "", note: "" };
const ICONS = { Salary: MdPayments, Rent: MdHomeWork, Electricity: MdBolt };
const AMOUNT_LABEL = { Salary: "Annual salary", Rent: "Annual rent", Electricity: "Annual bill amount" };
const toForm = (r) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, String(r[k] ?? "")]));
// FY 2021-2022 up to the current financial year (April to March).
const now = new Date();
const LAST_START = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
const YEARS = Array.from({ length: LAST_START - 2020 }, (_, i) => `FY ${2021 + i}-${2022 + i}`);
const person = (r) => String(r.employee_name || "").trim().toLowerCase().replace(/\s+/g, " ");
const NEW = "__new__";
const clean = (v) => String(v || "").trim().toLowerCase().replace(/\s+/g, " ");
const TABLES = {
  Salary: { title: "Salary by employee", key: "employee_name", label: "Employee", extra: "position", extraLabel: "Position" },
  Rent: { title: "Rent by office", key: "location", label: "Office / location", extra: "reference", extraLabel: "Landlord" },
  Electricity: { title: "Electricity bills by office", key: "location", label: "Office / location" },
};

// Dropdown of saved values, with "+ Add new" switching to a text box.
function Pick({ label, value, options, onChange, placeholder }) {
  const [adding, setAdding] = useState(false);
  if (adding) {
    return (
      <span className="exp-pick">
        <input autoFocus aria-label={`New ${label}`} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="rvd-btn exp-secondary" aria-label={`Back to ${label} list`} onClick={() => { setAdding(false); onChange(""); }}>✕</button>
      </span>
    );
  }
  return (
    <select aria-label={label} value={value} onChange={(e) => (e.target.value === NEW ? (setAdding(true), onChange("")) : onChange(e.target.value))}>
      <option value="">{label}</option>
      {[...new Set(value ? [...options, value] : options)].map((o) => <option key={o}>{o}</option>)}
      <option value={NEW}>+ Add new</option>
    </select>
  );
}
const money = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

async function api(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || "Request failed.");
  return result;
}

function Expenses() {
  const [rows, setRows] = useState([]);
  const [revenueSalary, setRevenueSalary] = useState({});
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false); // popup form
  const [formKey, setFormKey] = useState(0); // remounts the dropdowns after a reset
  const [yearFilter, setYearFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");

  const load = () => api("/api/expenses").then((r) => setRows((r.data || []).filter((row) => CATEGORIES.includes(row.category)))).catch((e) => setMessage(e.message));

  useEffect(() => {
    load();
    // Salary already entered in Revenue, used only for the comparison warning.
    api("/api/revenue")
      .then((r) => {
        const totals = {};
        Object.values(r.data?.salary || {}).forEach((row) =>
          Object.entries(row).forEach(([year, v]) => { totals[year] = (totals[year] || 0) + (Number(v) || 0); })
        );
        setRevenueSalary(totals);
      })
      .catch(() => {});
  }, []);

  const years = [...new Set(rows.map((r) => r.financial_year))].sort();
  const sum = (year, category) =>
    rows.filter((r) => r.financial_year === year && (!category || r.category === category))
      .reduce((total, r) => total + Number(r.amount), 0);
  const latest = years[years.length - 1];
  const mismatches = years.filter((y) => sum(y, "Salary") && revenueSalary[y] && Math.abs(sum(y, "Salary") - revenueSalary[y]) > 1);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const salaryRows = rows.filter((r) => r.category === "Salary");
  // Latest year wins, so each row shows the employee's current position.
  const byYear = [...salaryRows].sort((a, b) => a.financial_year.localeCompare(b.financial_year));
  const employees = [...new Map(byYear.map((r) => [person(r), r])).values()]
    .sort((a, b) => a.employee_name.localeCompare(b.employee_name));
  const allYears = [...new Set([...YEARS, ...years])].sort();
  const positions = [...new Set(salaryRows.map((r) => r.position).filter(Boolean))].sort();
  const pickEmployee = (name) => {
    const known = employees.find((r) => person(r) === person({ employee_name: name }));
    setForm((f) => ({ ...f, employee_name: name, position: known ? known.position : f.position }));
  };
  const setValue = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  // Picking a known office for rent also fills in its current landlord.
  const pickLocation = (location) => {
    const known = form.category === "Rent" && rowsFor("Rent").find((r) => clean(r.location) === clean(location));
    setForm((f) => ({ ...f, location, reference: known ? known.reference : f.reference }));
    if (known) setFormKey((k) => k + 1);
  };

  const edit = (r) => {
    setFormKey((k) => k + 1);
    setEditId(r.id);
    setForm(toForm(r));
    setOpen(true);
    setMessage("");
      };
  // One row per employee, office or expense name; the latest year supplies the extra column.
  const rowsFor = (category) => {
    const { key } = TABLES[category];
    const list = rows.filter((r) => r.category === category).sort((a, b) => a.financial_year.localeCompare(b.financial_year));
    return [...new Map(list.map((r) => [clean(r[key]), r])).values()].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
  };
  // Filters affect the cards, chart, tables and CSV. Forms and warnings use all rows.
  const query = clean(search);
  const matches = (r) =>
    !query || [r.employee_name, r.position, r.location, r.reference, r.note].some((v) => clean(v).includes(query));
  const filtered = rows.filter((r) =>
    (!yearFilter || r.financial_year === yearFilter) && (!categoryFilter || r.category === categoryFilter) && matches(r)
  );
  const total = (list, category, year) =>
    list.filter((r) => r.category === category && (!year || r.financial_year === year))
      .reduce((t, r) => t + Number(r.amount), 0);
  const shownCategories = categoryFilter ? [categoryFilter] : CATEGORIES;
  const columns = yearFilter ? [yearFilter] : allYears;
  const chartYears = yearFilter ? [yearFilter] : years;
  const isFiltered = Boolean(yearFilter || categoryFilter || search);
  const clearFilters = () => { setYearFilter(""); setCategoryFilter(""); setSearch(""); };

  // Under a card: change from the year before, when one year is selected.
  const cardNote = (category) => {
    if (!yearFilter) return "All financial years";
    const start = Number(yearFilter.slice(3, 7));
    const before = total(rows.filter(matches), category, `FY ${start - 1}-${start}`);
    if (!before) return yearFilter;
    const change = ((total(filtered, category) - before) / before) * 100;
    return `${change >= 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)}% from previous year`;
  };

  const grandTotal = shownCategories.reduce((t, c) => t + total(filtered, c), 0);
  const share = (c) => (grandTotal ? (total(filtered, c) / grandTotal) * 100 : 0);
  const slices = shownCategories.map((c) => ({ name: c, value: total(filtered, c) })).filter((x) => x.value > 0);
  const biggest = [...slices].sort((a, b) => b.value - a.value)[0];

  const changeCategory = (e) => {
    const category = e.target.value;
    setForm((f) => ({ ...EMPTY, category, financial_year: f.financial_year, amount: f.amount, note: f.note }));
    setFormKey((k) => k + 1);
    setMessage("");
  };

  const saved = (category, key) => [...new Set(rows.filter((r) => r.category === category).map((r) => r[key]).filter(Boolean))].sort();

  const addNew = (category) => {
    setEditId(null);
    setForm({ ...EMPTY, category });
    setFormKey((k) => k + 1);
    setMessage("");
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setEditId(null);
    setForm(EMPTY);
    setMessage("");
  };

  async function save() {
    const { key } = TABLES[form.category];
    const repeated = rows.some(
      (r) => r.id !== editId && r.category === form.category && r.financial_year === form.financial_year && clean(r[key]) === clean(form[key])
    );
    if (repeated) {
      setMessage("An amount is already entered for that year. Click it in the table to edit it.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await api(editId ? `/api/expenses/${editId}` : "/api/expenses", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setForm(EMPTY);
      setFormKey((k) => k + 1);
      setEditId(null);
      setOpen(false);
      clearFilters(); // so the saved entry is visible
      setMessage("Saved.");
      await load();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    // A leading quote stops spreadsheet programs from running a note as a formula.
    const cell = (v) => `"${String(v ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const text = [["Financial year", "Category", "Employee", "Position", "Location", "Landlord", "Amount", "Note"], ...filtered.map((r) => [r.financial_year, r.category, r.employee_name, r.position, r.location, r.reference, r.amount, r.note])]
      .map((line) => line.map(cell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv" }));
    link.download = "expenses.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="revenue-page expenses-page">
      <header className="rvd-banner">
        <div className="rvd-banner-top">
          <div>
            <h1>Expenses Dashboard</h1>
            <p>Track salary, rent and electricity across every financial year.</p>
          </div>
          <div className="rvd-banner-actions">
            <button type="button" className="rvd-btn rvd-btn-gold" onClick={() => addNew(categoryFilter || "Salary")}>+ Add new entry</button>
            {filtered.length > 0 && <button type="button" className="rvd-btn rvd-btn-ghost" onClick={exportCsv}>Download CSV</button>}
          </div>
        </div>
        <div className="rvd-banner-meta">
          <span>Company <b>Talent Corner HR Services Pvt. Ltd.</b></span>
          <span>Period <b>{latest ? `${years[0]} to ${latest}` : "—"}</b></span>
          <span>Financial years <b>{years.length}</b></span>
        </div>
      </header>

      <div className="rvd-screen">
      {!open && message && <p role="status">{message}</p>}
      {mismatches.map((y) => (
        <p key={y} role="alert" style={{ color: "#a23b32" }}>
          ⚠ {y}: salary here is {money(sum(y, "Salary"))}, but Revenue shows {money(revenueSalary[y])}.
        </p>
      ))}

      <div className="exp-filters">
        <label>Financial year
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
            <option value="">All years</option>
            {allYears.map((y) => <option key={y}>{y}</option>)}
          </select>
        </label>
        <label>Category
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="exp-search">Search
          <input type="search" placeholder="Employee, position, office, landlord or note" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {isFiltered && <button type="button" className="rvd-btn exp-secondary" onClick={clearFilters}>Clear filters</button>}
      </div>

      <div className="rvd-kpi-grid exp-kpis">
        {CATEGORIES.map((c, i) => {
          const Icon = ICONS[c];
          const hidden = categoryFilter && categoryFilter !== c;
          return (
            <article className="rvd-kpi exp-kpi" key={c} style={{ "--accent": COLORS[i] }}>
              <span className="exp-icon" aria-hidden="true"><Icon /></span>
              <div className="rvd-kpi-head"><span>{c === "Electricity" ? "Electricity bill" : c} total</span></div>
              <strong>{money(total(filtered, c))}</strong>
              <small>{hidden ? "Hidden by category filter" : cardNote(c)}</small>
              <div className="exp-meter" aria-hidden="true"><i style={{ width: `${hidden ? 0 : share(c)}%` }} /></div>
              <small>{hidden ? "\u00a0" : `${share(c).toFixed(1)}% of shown spending`}</small>
            </article>
          );
        })}
      </div>

      {biggest && !categoryFilter && (
        <p className="exp-insight">
          <b>{biggest.name}</b> is the largest cost: about <b>₹{Math.round((biggest.value / grandTotal) * 100)}</b> of every ₹100 shown.
        </p>
      )}

      {filtered.length > 0 && (
        <>
          <div className="exp-charts">
          <article className="rvd-card">
            <h2>Expenses by category</h2>
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartYears.map((year) => ({ year, ...Object.fromEntries(shownCategories.map((c) => [c, total(filtered, c, year)])) }))}>
                  <CartesianGrid stroke="#eee9dc" vertical={false} />
                  <XAxis dataKey="year" />
                  <YAxis width={90} tickFormatter={money} />
                  <Tooltip formatter={money} />
                  <Legend />
                  {shownCategories.map((c) => <Bar key={c} dataKey={c} fill={COLORS[CATEGORIES.indexOf(c)]} maxBarSize={48} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
          <article className="rvd-card">
            <h2>Where the money goes</h2>
            <div className="exp-donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={slices} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={2} isAnimationActive={false}>
                    {slices.map((x) => <Cell key={x.name} fill={COLORS[CATEGORIES.indexOf(x.name)]} />)}
                  </Pie>
                  <Tooltip formatter={money} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </article>
          </div>

        </>
      )}

      {Object.entries(TABLES).filter(([category]) => shownCategories.includes(category)).map(([category, t]) => {
        const keys = new Set(filtered.filter((r) => r.category === category).map((r) => clean(r[t.key])));
        const list = rowsFor(category).filter((r) => (yearFilter || search ? keys.has(clean(r[t.key])) : true));
        return (
          <article className="rvd-card" key={category}>
            <div className="rvd-card-head">
              <div>
                <h2>{t.title}</h2>
                <p className="rvd-sub">Click an amount to edit it.</p>
              </div>
            </div>
            <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
              <table className="rvd-table">
                <thead><tr><th>{t.label}</th>{t.extra && <th>{t.extraLabel}</th>}{columns.map((y) => <th className="r" key={y}>{y}</th>)}</tr></thead>
                <tbody>
                  {!list.length && <tr><td colSpan={columns.length + (t.extra ? 2 : 1)}>{isFiltered ? "No entries match these filters." : "No entries yet."}</td></tr>}
                  {list.map((row) => (
                    <tr key={clean(row[t.key])}>
                      <td>{row[t.key]}</td>
                      {t.extra && <td>{row[t.extra] || "—"}</td>}
                      {columns.map((y) => {
                        const entry = rows.find((r) => r.category === category && r.financial_year === y && clean(r[t.key]) === clean(row[t.key]));
                        return (
                          <td className="r" key={y}>
                            {entry ? (
                              <button type="button" className="exp-cell" title={entry.note || undefined} onClick={() => edit(entry)}>{money(entry.amount)}</button>
                            ) : "-"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td className="strong">Total</td>{t.extra && <td />}{columns.map((y) => <td className="r strong" key={y}>{money(total(filtered, category, y))}</td>)}</tr>
                </tfoot>
              </table>
            </div>
          </article>
        );
      })}

      </div>

      {open && (
        <div className="exp-overlay">
          <div role="dialog" aria-modal="true" aria-label={editId ? "Edit entry" : "Add new entry"} className="exp-dialog">
            <header><h2>{editId ? "Edit entry" : "Add new entry"}</h2></header>
            <div className="exp-body">
          <select aria-label="Category" value={form.category} onChange={changeCategory} disabled={Boolean(editId)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <Pick key={`y${formKey}`} label="Financial year" placeholder="FY 2027-2028" value={form.financial_year} options={allYears} onChange={setValue("financial_year")} />
          {form.category === "Salary" && (
            <>
              <Pick key={`n${formKey}`} label="Employee name" placeholder="New employee name" value={form.employee_name} options={employees.map((e) => e.employee_name)} onChange={pickEmployee} />
              <Pick key={`p${formKey}`} label="Position" placeholder="New position" value={form.position} options={positions} onChange={setValue("position")} />
            </>
          )}
          {(form.category === "Rent" || form.category === "Electricity") && (
            <>
              <Pick key={`l${form.category}${formKey}`} label="Office / location" placeholder="New office or location" value={form.location} options={saved(form.category, "location")} onChange={pickLocation} />
              {form.category === "Rent" && (
                <Pick key={`r${formKey}`} label="Landlord name" placeholder="New landlord name" value={form.reference} options={saved("Rent", "reference")} onChange={setValue("reference")} />
              )}
            </>
          )}
          <input aria-label="Amount" type="number" min="0" placeholder={AMOUNT_LABEL[form.category]} value={form.amount} onChange={set("amount")} />
          <input aria-label="Note" placeholder="Note (optional)" value={form.note} onChange={set("note")} />
            {message && <p role="alert" style={{ color: "#a23b32" }}>{message}</p>}
              <div className="exp-actions">
                <button type="button" className="rvd-btn exp-secondary" onClick={close} disabled={busy}>Cancel</button>
                <button type="button" className="rvd-btn rvd-btn-gold" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Expenses;

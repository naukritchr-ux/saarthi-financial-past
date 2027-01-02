export const ROLES = { "BD Member": "BD Member", "Team Leader": "Team Leader", Franchisee: "Franchise Name" };
const text = (v) => String(v ?? "").trim().replace(/\s+/g, " ");
export const key = (v) => text(v).toLowerCase();
export const amount = (v) => {
  const n = Number(String(v ?? "").replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
// April to March, by date client acquired (same basis as the existing reports).
export function financialYear(row) {
  const d = new Date(row["Date Client Acquired"] || "");
  const y = Number.isNaN(d.getTime()) ? Number(row["Aquired Year"]) : d.getFullYear() - (d.getMonth() < 3 ? 1 : 0);
  return y > 1900 ? `${y}-${String(y + 1).slice(-2)}` : "";
}

// A blank franchisee share falls back to 75% of the service charge amount, for
// franchise records only. A typed 0 is kept. Values that look like a rate
// ("8.33%" or under 100) are not amounts, so they are not used.
export function franchiseeShare(row) {
  if (text(row["Franchisee Share"]) !== "") return amount(row["Franchisee Share"]);
  const charge = text(row["Service Charges"]);
  if (!key(row["Franchise Name"]) || charge.includes("%") || amount(charge) < 100) return 0;
  return amount(charge) * 0.75;
}

// Salary entries from the Expenses module, as { "name|2025-26": amount }.
export function salaryMap(entries) {
  const map = {};
  entries.filter((e) => e.category === "Salary").forEach((e) => {
    const y = Number(String(e.financial_year).slice(3, 7));
    const k = `${key(e.employee_name)}|${y}-${String(y + 1).slice(-2)}`;
    map[k] = (map[k] || 0) + amount(e.amount);
  });
  return map;
}

export const PERIODS = [
  ["All", "Full year", null],
  ["Q1", "Q1 (Apr–Jun)", [3, 4, 5]],
  ["Q2", "Q2 (Jul–Sep)", [6, 7, 8]],
  ["Q3", "Q3 (Oct–Dec)", [9, 10, 11]],
  ["Q4", "Q4 (Jan–Mar)", [0, 1, 2]],
  ...["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"]
    .map((name, i) => [name, name, [(i + 3) % 12]]),
];

// Quarter and month use the same date as the financial year: date client acquired.
export function inPeriod(row, period) {
  const months = PERIODS.find(([v]) => v === period)?.[2];
  return !months || months.includes(new Date(row["Date Client Acquired"] || "").getMonth());
}

export const previousYear = (y) => `${Number(y.slice(0, 4)) - 1}-${y.slice(2, 4)}`;
const ratio = (a, b) => (b ? (a / b) * 100 : null);
export const change = (now, before) => (before ? ((now - before) / before) * 100 : null);

// Placement = joining date reached and the bill was not reversed by a credit note.
const placed = (row) => {
  const joined = new Date(row["Date of Joining"] || "");
  return !Number.isNaN(joined.getTime()) && joined <= new Date() && text(row.Info).toUpperCase() !== "CN";
};

// Totals for one set of records. Info: R = received, C = outstanding, CN = credit note.
export function summarise(rows) {
  const clients = new Set();
  const t = { enquiries: 0, placements: 0, billing: 0, received: 0, outstanding: 0, creditNote: 0, share: 0 };
  rows.forEach((row) => {
    if (key(row["Company Name"])) {
      clients.add(key(row["Company Name"]));
      t.enquiries += 1;
      if (placed(row)) t.placements += 1;
    }
    const billing = amount(row["Total Bill Amount"]);
    const info = text(row.Info).toUpperCase();
    t.billing += billing;
    if (info === "R") {
      t.received += billing;
      t.share += franchiseeShare(row);
    }
    if (info === "C") t.outstanding += billing;
    if (info === "CN") t.creditNote += billing;
  });
  return withRates({ ...t, clients: clients.size });
}

export const withRates = (t) => ({
  ...t,
  conversion: ratio(t.placements, t.enquiries),
  collection: ratio(t.received, t.billing),
});

// Returns (name, year) => { salary, missing }.
// A team leader carries their own salary plus their BD members' salaries. A member who
// worked under several leaders is split by their number of records under each one.
export function salaryLookup(rows, salaries, role) {
  const own = (name, y) => salaries[`${key(name)}|${y}`];
  const teams = new Map(); // year -> { leaders, records: member -> count, under: leader -> member -> count }
  if (role === "Team Leader") {
    rows.forEach((r) => {
      const y = financialYear(r);
      if (!teams.has(y)) teams.set(y, { leaders: new Set(), records: new Map(), under: new Map() });
      const t = teams.get(y);
      const leader = key(r["Team Leader"]);
      const member = key(r["BD Member"]);
      if (leader) t.leaders.add(leader);
      if (!member) return;
      t.records.set(member, (t.records.get(member) || 0) + 1);
      if (!leader) return;
      if (!t.under.has(leader)) t.under.set(leader, new Map());
      const mine = t.under.get(leader);
      mine.set(member, (mine.get(member) || 0) + 1);
    });
  }
  return (name, y) => {
    let salary = own(name, y) ?? 0;
    let missing = own(name, y) === undefined;
    const t = teams.get(y);
    t?.under.get(key(name))?.forEach((count, member) => {
      // Anyone who leads a team that year is counted once, under their own name.
      if (t.leaders.has(member)) return;
      const paid = own(member, y);
      if (paid === undefined) missing = true;
      else salary += (paid * count) / t.records.get(member);
    });
    return { salary, missing };
  };
}

// Profit = received billing - franchisee share on it - salary (not for franchisees).
// For a quarter or month, salary is the yearly figure / 4 or / 12.
export function performance(rows, name, years, { salaryFor, franchisee, period }) {
  const t = summarise(rows.filter((r) => years.includes(financialYear(r))));
  const months = PERIODS.find(([v]) => v === period)?.[2]?.length || 12;
  let salary = 0;
  let missing = 0;
  if (!franchisee) {
    years.forEach((y) => {
      const cost = salaryFor(name, y);
      salary += (cost.salary * months) / 12;
      if (cost.missing && rows.some((r) => financialYear(r) === y)) missing += 1;
    });
  }
  const before = years.length === 1 ? summarise(rows.filter((r) => financialYear(r) === previousYear(years[0]))).billing : 0;
  return { ...t, name, salary, missing, growth: change(t.billing, before), profit: t.received - t.share - salary };
}

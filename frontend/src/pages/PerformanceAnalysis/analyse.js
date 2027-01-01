export const ROLES = { "BD Member": "BD Member", "Team Leader": "Team Leader", Franchisee: "Franchise Name" };
const text = (v) => String(v ?? "").trim().replace(/\s+/g, " ");
export const amount = (v) => {
  const n = Number(String(v ?? "").replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
// April to March, by date client acquired (same basis as the existing reports).
export function financialYear(row) {
  const d = new Date(row["Date Client Acquired"] || "");
  let y = Number.isNaN(d.getTime()) ? Number(row["Aquired Year"]) : d.getFullYear() - (d.getMonth() < 3 ? 1 : 0);
  return y > 1900 ? `${y}-${String(y + 1).slice(-2)}` : "";
}
// Info status codes, as filtered on the existing report pages.
export const STATUSES = { ALL: "All", R: "Reallocation", RV: "Revised", C: "Closed", CN: "Credit note" };
const matches = (row, info) => info === "ALL" || text(row.Info).toUpperCase() === info;
// Same rule as the reports: All and Reallocation earn a net amount; other statuses show billing only.
const earns = (info) => info === "ALL" || info === "R";

export function analyse(rows, role, year, info = "ALL", rate = 0) {
  const groups = new Map();
  rows.forEach((row) => {
    const name = text(row[ROLES[role]]);
    if (!name || (year !== "All" && financialYear(row) !== year)) return;
    if (!matches(row, info)) return;
    const key = name.toLowerCase();
    const g = groups.get(key) || { name, clients: new Set(), franchisees: new Set(), enquiries: 0, billing: 0, share: 0, net: 0, expenditure: 0 };
    const company = text(row["Company Name"]).toLowerCase();
    if (company) g.clients.add(company);
    g.enquiries += 1;
    const franchise = text(row["Franchise Name"]).toLowerCase();
    if (franchise) g.franchisees.add(franchise);
    const billing = amount(row["Total Bill Amount"]);
    g.billing += billing;
    if (earns(info)) {
      g.share += amount(row["Franchisee Share"]);
      g.net += billing - amount(row["Franchisee Share"]);
      g.expenditure += billing * (Math.max(Number(rate) || 0, 0) / 100);
    }
    groups.set(key, g);
  });
  return [...groups.values()].map((g) => ({
    ...g,
    clients: g.clients.size,
    franchisees: g.franchisees.size,
  }));
}

const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
export const previousYear = (fy) => `${Number(fy.slice(0, 4)) - 1}-${fy.slice(2, 4)}`;

// Billing by month of client acquisition, selected year against the year before.
export function monthly(rows, year, info = "ALL") {
  const data = MONTHS.map((month) => ({ month, current: 0, previous: 0 }));
  const before = previousYear(year);
  rows.forEach((row) => {
    const fy = financialYear(row);
    const d = new Date(row["Date Client Acquired"] || "");
    if ((fy !== year && fy !== before) || Number.isNaN(d.getTime())) return;
    if (!matches(row, info)) return;
    data[(d.getMonth() + 9) % 12][fy === year ? "current" : "previous"] += amount(row["Total Bill Amount"]);
  });
  return data;
}

// The three most recently completed financial years, newest first (e.g. "2025-26").
export function pastYears(today = new Date()) {
  const current = today.getFullYear() - (today.getMonth() < 3 ? 1 : 0);
  return [1, 2, 3].map((back) => `${current - back}-${String(current - back + 1).slice(-2)}`);
}

// Billing by acquisition month, one series per year.
export function monthlyByYear(rows, years, info) {
  const series = years.map((y) => monthly(rows, y, info));
  return MONTHS.map((month, i) => ({ month, ...Object.fromEntries(years.map((y, k) => [y, series[k][i].current])) }));
}

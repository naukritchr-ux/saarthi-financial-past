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

// Totals for one set of records. Info: R = received, C = outstanding, CN = credit note.
export function summarise(rows) {
  const clients = new Set();
  const t = { billing: 0, received: 0, outstanding: 0, creditNote: 0, share: 0 };
  rows.forEach((row) => {
    if (key(row["Company Name"])) clients.add(key(row["Company Name"]));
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
  return { ...t, clients: clients.size };
}

// Profit = received billing - franchisee share on it - salary (not for franchisees).
export function performance(rows, name, years, salaries, franchisee) {
  const t = summarise(rows.filter((r) => years.includes(financialYear(r))));
  let salary = 0;
  let missing = 0;
  if (!franchisee) {
    years.forEach((y) => {
      const paid = salaries[`${key(name)}|${y}`];
      if (paid !== undefined) salary += paid;
      else if (rows.some((r) => financialYear(r) === y)) missing += 1;
    });
  }
  return { ...t, name, salary, missing, profit: t.received - t.share - salary };
}

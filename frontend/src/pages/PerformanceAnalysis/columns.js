export const money = (n) => `${n < 0 ? "−" : ""}₹${Math.abs(Number(n)).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export const COLUMNS = [
  ["clients", "Acquired clients"],
  ["enquiries", "Enquiries"],
  ["placements", "Placements"],
  ["conversion", "Conversion %"],
  ["billing", "Total billing"],
  ["growth", "Billing change"],
  ["received", "Received (R)"],
  ["collection", "Collection %"],
  ["outstanding", "Outstanding (C)"],
  ["creditNote", "Credit note (CN)"],
  ["tax", "GST on received"],
  ["share", "Franchisee share"],
  ["salary", "Salary"],
  ["profit", "Profit"],
];

export const CLIENT_COLUMNS = COLUMNS.filter(([k]) => !["clients", "growth", "salary", "profit"].includes(k));

export const COUNTS = ["clients", "enquiries", "placements"];
export const PERCENTS = ["conversion", "growth", "collection"];

export const show = (k, v) => {
  if (typeof v === "string") return v;
  if (COUNTS.includes(k)) return v;
  if (PERCENTS.includes(k)) return v === null ? "—" : `${k === "growth" && v > 0 ? "+" : ""}${v.toFixed(1)}%`;
  return money(v);
};

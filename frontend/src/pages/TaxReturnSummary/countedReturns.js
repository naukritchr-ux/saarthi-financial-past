// One counted return per taxpayer per financial year:
// a revised return replaces the original; among equals, the latest filed wins.
const key = (r) =>
  [r.dataCategory, r.pan?.trim().toUpperCase() || String(r.name || "").trim().toLowerCase().replace(/\s+/g, " "), r.financialYear].join("|");
const revised = (r) => /revis/i.test(String(r.filingStatus || ""));
const time = (r) => new Date(r.itrFilingDate || r.updatedAt || r.createdAt || 0).getTime() || 0;

export function countedReturns(list) {
  const best = new Map();
  list.forEach((r) => {
    const current = best.get(key(r));
    if (!current || (revised(r) && !revised(current)) || (revised(r) === revised(current) && time(r) >= time(current))) {
      best.set(key(r), r);
    }
  });
  return list.filter((r) => best.get(key(r)) === r);
}

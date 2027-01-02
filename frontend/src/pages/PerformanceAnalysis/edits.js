import { key, performance, withRates } from "./analyse";

export const editId = (view, name, year) => `${view}|${key(name)}|${year}`;

// performance() with the saved manual amounts applied. Saved amounts are for
// full years, so quarter and month views stay as calculated. `delta` is how far
// each figure moved, for adding to team totals.
export function withEdits(list, name, years, options, edits, view) {
  const base = performance(list, name, years, options);
  const out = { ...base };
  const delta = {};
  const edited = [];
  if (options.period === "All") {
    years.forEach((y) => {
      const amounts = edits[editId(view, name, y)];
      if (!amounts) return;
      const one = performance(list, name, [y], options);
      Object.entries(amounts).forEach(([k, v]) => {
        const diff = v - one[k];
        out[k] += diff;
        delta[k] = (delta[k] || 0) + diff;
        if (k === "tlSalary" || k === "bdSalary") out.salary += diff;
        edited.push(k);
      });
      if ("tlSalary" in amounts) out.tlMissing -= one.tlMissing;
      if ("bdSalary" in amounts) out.bdMissing -= one.bdMissing;
      const stillMissing = (!("tlSalary" in amounts) && one.tlMissing) || (!("bdSalary" in amounts) && one.bdMissing);
      const salaryEntered = "salary" in amounts || (("tlSalary" in amounts || "bdSalary" in amounts) && !stillMissing);
      if (salaryEntered) {
        out.missing -= one.missing;
        if ("salary" in amounts) out.tlMissing -= one.tlMissing;
      }
    });
  }
  out.profit = out.received - out.tax - out.share - out.salary;
  return { ...withRates(out), delta, edited };
}

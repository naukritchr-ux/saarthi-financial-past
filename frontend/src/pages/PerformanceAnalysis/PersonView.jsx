import React from "react";
import { ROLES, analyse, financialYear } from "./analyse";

const money = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const clean = (v) => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase();

// One person's results: year by year, then client by client.
function PersonView({ rows, role, person, years, year, info }) {
  const mine = rows.filter((r) => clean(r[ROLES[role]]) === clean(person));
  const byYear = [...years].reverse().map((y) => ({ year: y, ...analyse(mine, role, y, info)[0] }));

  const selected = mine.filter((r) => (year === "All" ? years.includes(financialYear(r)) : financialYear(r) === year));
  const clients = [...new Set(selected.map((r) => clean(r["Company Name"])).filter(Boolean))]
    .map((key) => {
      const own = selected.filter((r) => clean(r["Company Name"]) === key);
      return { ...analyse(own, role, "All", info)[0], name: own[0]["Company Name"] };
    })
    .filter((c) => c.enquiries)
    .sort((a, b) => b.billing - a.billing);

  const table = (title, first, list, label) => (
    <article className="rvd-card">
      <h2>{title}</h2>
      <div className="rvd-table-wrap" style={{ overflowX: "auto" }}>
        <table className="rvd-table">
          <thead><tr><th>{first}</th><th className="r">Enquiries</th><th className="r">Total billing</th><th className="r">Net amount</th></tr></thead>
          <tbody>
            {!list.length && <tr><td colSpan={4}>No records for this selection.</td></tr>}
            {list.map((item) => (
              <tr key={label(item)}>
                <td>{label(item)}</td><td className="r">{item.enquiries || 0}</td>
                <td className="r">{money(item.billing || 0)}</td><td className="r">{money(item.net || 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );

  return (
    <>
      {table(`${person}: year by year`, "Financial year", byYear, (i) => `FY ${i.year}`)}
      {table(`${person}: clients`, "Client", clients, (i) => i.name)}
    </>
  );
}

export default PersonView;

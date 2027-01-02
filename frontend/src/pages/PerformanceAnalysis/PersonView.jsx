import React, { useState } from "react";
import { clientList } from "./clientList";
import { CLIENT_COLUMNS, show } from "./columns";

// The selected person's results client by client, for the chosen year and period.
function PersonView({ rows, person }) {
  const [search, setSearch] = useState("");
  const clients = clientList(rows).filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <article className="rvd-card">
      <h2>{person}: client by client</h2>
      <input className="pa-search" type="search" aria-label="Search clients" placeholder="Search client…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="rvd-table-wrap pa-scroll">
        <table className="rvd-table">
          <thead><tr><th>Client</th>{CLIENT_COLUMNS.map(([k, label]) => <th className="r" key={k}>{label}</th>)}</tr></thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.name}><td>{c.name}</td>{CLIENT_COLUMNS.map(([k]) => <td className="r" key={k}>{show(k, c[k])}</td>)}</tr>
            ))}
            {!clients.length && <tr><td colSpan={CLIENT_COLUMNS.length + 1}>No clients for this selection.</td></tr>}
          </tbody>
        </table>
      </div>
    </article>
  );
}

export default PersonView;

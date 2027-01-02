import React, { useState } from "react";

// The one dropdown used by every filter. options: [[value, text]].
function Picker({ label, value, options, onChange, searchable }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const found = options.filter(([, text]) => text.toLowerCase().includes(search.trim().toLowerCase()));
  const current = options.find(([v]) => v === value)?.[1] ?? value;

  const choose = (next) => {
    onChange(next);
    setOpen(false);
    setSearch("");
  };

  return (
    <div
      className="pa-picker"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
    >
      <span className="pa-picker-label">{label}</span>
      <button type="button" className="pa-picker-button" aria-label={`${label}: ${current}`} aria-expanded={open} title={current} onClick={() => { setOpen(!open); setSearch(""); }}>
        <span className="pa-picker-value">{current}</span><span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="pa-panel" tabIndex={-1}>
          {searchable && (
            <input
              autoFocus
              type="search"
              aria-label={`Search ${label}`}
              placeholder="Search name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && found.length) choose(found[0][0]); }}
            />
          )}
          <ul>
            {found.map(([v, text]) => (
              <li key={v}>
                <button type="button" className={v === value ? "selected" : ""} onClick={() => choose(v)}>{text}</button>
              </li>
            ))}
            {!found.length && <li className="pa-none">No matching name</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

export default Picker;

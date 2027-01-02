import { key, summarise } from "./analyse";

// One row per company, biggest billing first.
export function clientList(rows) {
  const byClient = new Map();
  rows.forEach((r) => {
    const k = key(r["Company Name"]);
    if (!k) return;
    if (!byClient.has(k)) byClient.set(k, []);
    byClient.get(k).push(r);
  });
  return [...byClient.values()]
    .map((own) => ({ ...summarise(own), name: String(own[0]["Company Name"]).trim() }))
    .sort((a, b) => b.billing - a.billing);
}

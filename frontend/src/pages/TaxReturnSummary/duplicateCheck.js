const clean = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();

// Warnings to show before saving. records are the saved, normalized records.
export function findSaveWarnings(records, form, category, recordId) {
  const section = form.dataCategory || category;
  const pan = clean(form.pan);
  const name = clean(form.name);
  const others = records.filter(
    (r) => r.dataCategory === section && !(recordId && String(r.id) === String(recordId))
  );
  const warnings = [];

  // Same year and same PAN. If either PAN is blank, compare names instead.
  const duplicate = others.find((r) => {
    if (r.financialYear !== form.financialYear) return false;
    const saved = clean(r.pan);
    return pan && saved ? pan === saved : name !== "" && name === clean(r.name);
  });
  if (duplicate) {
    warnings.push(
      `A return for FY ${form.financialYear} already exists for ${duplicate.name}` +
        `${duplicate.pan ? ` (PAN ${duplicate.pan})` : ""}. Saving will create a second record.`
    );
  }

  // Same name already saved with another PAN, in any year.
  const otherPan = pan && others.find((r) => clean(r.name) === name && clean(r.pan) && clean(r.pan) !== pan);
  if (otherPan) {
    warnings.push(`${otherPan.name} is already saved with a different PAN (${otherPan.pan}). Please check it.`);
  }

  return warnings;
}

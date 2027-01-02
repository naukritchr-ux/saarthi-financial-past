const express = require("express");
const { createClient } = require("@supabase/supabase-js");

const router = express.Router();
const TABLE = "performance_adjustments";
const VIEWS = ["BD Member", "Team Leader", "Franchisee"];
const FIELDS = ["clients", "placements", "billing", "received", "outstanding", "creditNote", "share", "salary", "bdSalary", "tlSalary", "tax"];
const db = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const fail = (res, status, message) => res.status(status).json({ success: false, message });

router.get("/", async (req, res) => {
  const all = [];
  // Supabase returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from(TABLE).select("*")
      .order("view").order("person").order("financial_year").range(from, from + 999);
    if (error) return fail(res, 500, error.message);
    all.push(...data);
    if (data.length < 1000) break;
  }
  return res.json({ success: true, data: all });
});

// Saves one person's edited amounts for one year. No amounts removes the saved edit.
router.put("/", async (req, res) => {
  const { view, person, financial_year, amounts } = req.body || {};
  const name = String(person || "").trim().slice(0, 150);
  if (!VIEWS.includes(view) || !name) return fail(res, 400, "Choose a view and a person.");
  if (!/^\d{4}-\d{2}$/.test(String(financial_year))) return fail(res, 400, "Financial year must look like 2025-26.");
  const entries = Object.entries(amounts || {});
  if (entries.some(([k, v]) => !FIELDS.includes(k) || typeof v !== "number" || !Number.isFinite(v) || v < 0)) {
    return fail(res, 400, "Amounts must be numbers of 0 or more.");
  }
  const match = { view, person: name, financial_year };
  const { error } = entries.length
    ? await db().from(TABLE).upsert({ ...match, amounts, updated_at: new Date().toISOString() })
    : await db().from(TABLE).delete().match(match);
  return error ? fail(res, 500, error.message) : res.json({ success: true });
});

module.exports = router;

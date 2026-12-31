const express = require("express");
const { createClient } = require("@supabase/supabase-js");

const router = express.Router();
const CATEGORIES = ["Salary", "Rent", "Electricity"];
const db = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);

function read(body = {}) {
  const year = String(body.financial_year || "").trim();
  const match = /^FY (\d{4})-(\d{4})$/.exec(year);
  if (!match || Number(match[2]) !== Number(match[1]) + 1) return { error: "Financial year must look like FY 2025-2026." };
  if (!CATEGORIES.includes(body.category)) return { error: "Choose a category." };
  const amount = Number(body.amount);
  if (String(body.amount ?? "").trim() === "" || !Number.isFinite(amount) || amount < 0) return { error: "Enter an amount of 0 or more." };
  const salary = body.category === "Salary";
  const employee_name = salary ? String(body.employee_name || "").trim().slice(0, 100) : "";
  const position = salary ? String(body.position || "").trim().slice(0, 100) : "";
  if (salary && (!employee_name || !position)) return { error: "Enter the employee name and position." };
  if (Number(match[1]) < 2021) return { error: "Financial years start from FY 2021-2022." };
  const text = (v) => String(v || "").trim().slice(0, 100);
  const premises = body.category === "Rent" || body.category === "Electricity";
  const location = premises ? text(body.location) : "";
  const reference = body.category === "Rent" ? text(body.reference) : "";
  if (premises && !location) return { error: "Enter the office or location." };
  return { row: { location, reference, employee_name, position, financial_year: year, category: body.category, amount, note: String(body.note || "").trim().slice(0, 200), updated_at: new Date().toISOString() } };
}

const reply = (res, status, { data, error }) =>
  error
    ? res.status(500).json({ success: false, message: error.message })
    : res.status(status).json({ success: true, data });

router.get("/", async (req, res) => reply(res, 200, await db().from("expenses").select("*").order("financial_year")));

router.post("/", async (req, res) => {
  const { row, error } = read(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  return reply(res, 201, await db().from("expenses").insert(row).select().single());
});

router.put("/:id", async (req, res) => {
  const { row, error } = read(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  return reply(res, 200, await db().from("expenses").update(row).eq("id", req.params.id).select().single());
});

module.exports = router;

const { createClient } = require("@supabase/supabase-js");

/* =========================================================
   SUPABASE CONFIGURATION
========================================================= */

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

const supabase =
  supabaseUrl && supabaseSecretKey
    ? createClient(supabaseUrl, supabaseSecretKey)
    : null;

/* =========================================================
   CONSTANTS
========================================================= */

const TABLE_NAME = "revenue";

// Financial years are read from the existing revenue table.
// Do not maintain a second hardcoded year list in the application.
function sortFinancialYears(years) {
  return [...new Set((years || []).filter(Boolean))].sort((a, b) => {
    const startA = Number(String(a).match(/\d{4}/)?.[0] || 0);
    const startB = Number(String(b).match(/\d{4}/)?.[0] || 0);
    return startA - startB;
  });
}

const REVENUE_ROWS = [
  "Recruitment Revenue",
  "Franchisee Revenue",
  "Job portal Revenue",
];

const EXPENDITURE_ROWS = [
  "Recruitment Expenditure",
  "Franchisee Expenditure",
  "Job portal Expenditure",
  "Other Expenditure",
  "Depreciation",
  "Income Tax",
];

const SALARY_ROWS = [
  "Recruitment Salary",
  "Franchisee Salary",
  "Director Salary",
  "Key Executive Salary",
];

const INCOME_ROWS = ["Interest Received"];

/* =========================================================
   HELPERS
========================================================= */

function getNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function getValue(object, row, year) {
  return getNumber(object?.[row]?.[year]);
}

function roundToTwo(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function createInitialRowData(rows, financialYears = []) {
  const result = {};

  rows.forEach((row) => {
    result[row] = {};

    financialYears.forEach((year) => {
      result[row][year] = "";
    });
  });

  return result;
}

// Years that cannot be changed until they are unlocked.
function lockedYearsOf(rows) {
  return sortFinancialYears(
    (rows || []).filter((row) => row.is_locked !== false).map((row) => row.financial_year)
  );
}

function createYearValues(financialYears = []) {
  const result = {};

  financialYears.forEach((year) => {
    result[year] = "";
  });

  return result;
}

function createEmptyRevenueData(financialYears = []) {
  return {
    revenue: createInitialRowData(REVENUE_ROWS, financialYears),
    expenditure: createInitialRowData(EXPENDITURE_ROWS, financialYears),
    salary: createInitialRowData(SALARY_ROWS, financialYears),
    interestReceived: createInitialRowData(INCOME_ROWS, financialYears),

    netIncomeBreakdown: {
      Director: createYearValues(financialYears),
      "Key Expenses": createYearValues(financialYears),
      "Lead Generation": createYearValues(financialYears),
    },

    tds: createYearValues(financialYears),
    netAmount: createYearValues(financialYears),
    isSaved: false,
  };
}

function isAmount(value) {
  if (value === null || value === undefined || String(value).trim() === "") return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0;
}

const REQUIRED_SECTIONS = {
  revenue: REVENUE_ROWS,
  expenditure: EXPENDITURE_ROWS,
  salary: SALARY_ROWS,
};

// Required amounts must be present; optional ones may be blank but not negative or text.
function findInvalidAmounts(data, years) {
  const invalid = [];
  const optional = (value, label) => {
    if (value !== "" && value !== null && value !== undefined && !isAmount(value)) invalid.push(label);
  };
  years.forEach((year) => {
    Object.entries(REQUIRED_SECTIONS).forEach(([section, rows]) => {
      rows.forEach((row) => {
        if (!isAmount(data?.[section]?.[row]?.[year])) invalid.push(`${row}, ${year}`);
      });
    });
    optional(data?.interestReceived?.["Interest Received"]?.[year], `Interest Received, ${year}`);
    optional(data?.tds?.[year], `TDS, ${year}`);
    ["Director", "Key Expenses", "Lead Generation"].forEach((row) => {
      optional(data?.netIncomeBreakdown?.[row]?.[year], `${row}, ${year}`);
    });
  });
  return invalid;
}

/* =========================================================
   CALCULATIONS
========================================================= */

function calculateNetIncomeForYear(
  year,
  revenue,
  expenditure,
  salary,
  interestReceived
) {
  const recruitment =
    getValue(revenue, "Recruitment Revenue", year) -
    getValue(expenditure, "Recruitment Expenditure", year) -
    getValue(salary, "Recruitment Salary", year);

  const franchisee =
    getValue(revenue, "Franchisee Revenue", year) -
    getValue(expenditure, "Franchisee Expenditure", year) -
    getValue(salary, "Franchisee Salary", year);

  const jobPortal =
    getValue(revenue, "Job portal Revenue", year) -
    getValue(expenditure, "Job portal Expenditure", year);

  const additionalIncome = getValue(
    interestReceived,
    "Interest Received",
    year
  );

  const otherExpenditure = getValue(
    expenditure,
    "Other Expenditure",
    year
  );

  const depreciation = getValue(
    expenditure,
    "Depreciation",
    year
  );

  // Income Tax is a fixed amount.
  const incomeTax = getValue(
    expenditure,
    "Income Tax",
    year
  );

  const directorSalary = getValue(
    salary,
    "Director Salary",
    year
  );

  const keyExecutiveSalary = getValue(
    salary,
    "Key Executive Salary",
    year
  );

  const overallRevenue =
    recruitment +
    franchisee +
    jobPortal +
    additionalIncome -
    otherExpenditure -
    depreciation -
    incomeTax -
    directorSalary -
    keyExecutiveSalary;

  return {
    recruitment: roundToTwo(recruitment),
    franchisee: roundToTwo(franchisee),
    jobPortal: roundToTwo(jobPortal),
    additionalIncome: roundToTwo(additionalIncome),
    otherExpenditure: roundToTwo(otherExpenditure),
    depreciation: roundToTwo(depreciation),
    incomeTax: roundToTwo(incomeTax),
    directorSalary: roundToTwo(directorSalary),
    keyExecutiveSalary: roundToTwo(keyExecutiveSalary),
    overallRevenue: roundToTwo(overallRevenue),
    netIncome: roundToTwo(overallRevenue),
  };
}

/* =========================================================
   DATABASE ROWS -> FRONTEND DATA
========================================================= */

function convertDatabaseRowsToFrontend(rows, financialYears) {
  const result = createEmptyRevenueData(financialYears);

  if (!Array.isArray(rows)) {
    return result;
  }

  rows.forEach((row) => {
    const year = row.financial_year;

    if (!financialYears.includes(year)) {
      return;
    }

    // Revenue
    result.revenue["Recruitment Revenue"][year] =
      String(row.recruitment_revenue ?? "");

    result.revenue["Franchisee Revenue"][year] =
      String(row.franchisee_revenue ?? "");

    result.revenue["Job portal Revenue"][year] =
      String(row.job_portal_revenue ?? "");

    // Expenditure
    result.expenditure["Recruitment Expenditure"][year] =
      String(row.recruitment_expenditure ?? "");

    result.expenditure["Franchisee Expenditure"][year] =
      String(row.franchisee_expenditure ?? "");

    result.expenditure["Job portal Expenditure"][year] =
      String(row.job_portal_expenditure ?? "");

    // Frontend Other Expenditure maps to other_expenses.
    result.expenditure["Other Expenditure"][year] =
      String(row.other_expenses ?? "");

    result.expenditure["Depreciation"][year] =
      String(row.depreciation ?? "");

    result.expenditure["Income Tax"][year] =
      String(row.income_tax_amount ?? "");

    // Salary
    result.salary["Recruitment Salary"][year] =
      String(row.recruitment_salary ?? "");

    result.salary["Franchisee Salary"][year] =
      String(row.franchisee_salary ?? "");

    result.salary["Director Salary"][year] =
      String(row.director_salary ?? "");

    result.salary["Key Executive Salary"][year] =
      String(row.key_executive_salary ?? "");

    // Additional income
    result.interestReceived["Interest Received"][year] =
      String(row.interest_received ?? "");

    // Net Income Breakdown
    result.netIncomeBreakdown.Director[year] =
      row.director == null ? "" : String(row.director);

    result.netIncomeBreakdown["Key Expenses"][year] =
      row.key_expenses == null ? "" : String(row.key_expenses);

    result.netIncomeBreakdown["Lead Generation"][year] =
      row.lead_generation == null
        ? ""
        : String(row.lead_generation);

    // TDS and Net Amount
    result.tds[year] =
      row.tds == null ? "" : String(row.tds);

    result.netAmount[year] =
      row.net_amount == null ? "" : String(row.net_amount);
  });

  // A year is considered saved only if all main financial fields
  // are populated. Zero is a valid value.
  const requiredSections = [
    result.revenue,
    result.expenditure,
    result.salary,
    result.interestReceived,
  ];

  const allRequiredValues = [];

  requiredSections.forEach((section) => {
    Object.values(section).forEach((row) => {
      financialYears.forEach((year) => {
        allRequiredValues.push(row[year]);
      });
    });
  });

  result.isSaved =
    rows.length > 0 &&
    allRequiredValues.every(
      (value) => value !== "" && value !== null && value !== undefined
    );

  return result;
}

/* =========================================================
   GET REVENUE DATA
   GET /api/revenue
========================================================= */

async function getRevenueData(req, res) {
  try {
    if (!supabase) {
      return res.status(500).json({
        success: false,
        message: "Supabase configuration is missing.",
        error: "Check SUPABASE_URL and SUPABASE_SECRET_KEY.",
      });
    }

    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      console.error("GET REVENUE SUPABASE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load Revenue data.",
        error: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }

    const rows = data || [];
    const financialYears = sortFinancialYears(rows.map((row) => row.financial_year));

    return res.status(200).json({
      success: true,
      exists: rows.length > 0,
      years: financialYears,
      data: convertDatabaseRowsToFrontend(rows, financialYears),
      lockedYears: lockedYearsOf(rows),
      count: rows.length,
    });
  } catch (error) {
    console.error("GET REVENUE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unexpected error while loading Revenue data.",
      error: error.message,
    });
  }
}

/* =========================================================
   SAVE REVENUE DATA
   POST /api/revenue
========================================================= */

async function saveRevenueData(req, res) {
  try {
    if (!supabase) {
      return res.status(500).json({
        success: false,
        message: "Supabase configuration is missing.",
        error: "Check SUPABASE_URL and SUPABASE_SECRET_KEY.",
      });
    }

    let incomingData = req.body;

    // Support payloads wrapped in { data: {...} }.
    if (
      incomingData &&
      !Array.isArray(incomingData) &&
      incomingData.data &&
      typeof incomingData.data === "object" &&
      !Array.isArray(incomingData.data)
    ) {
      incomingData = incomingData.data;
    }

    if (
      !incomingData ||
      typeof incomingData !== "object" ||
      Array.isArray(incomingData)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Revenue request body.",
      });
    }

    const revenue = incomingData.revenue || {};
    const expenditure = incomingData.expenditure || {};
    const salary = incomingData.salary || {};
    const interestReceived = incomingData.interestReceived || {};

    const breakdown = incomingData.netIncomeBreakdown || {};
    const incomingTds = incomingData.tds || {};

    // Only unlocked years are written. Locked years are never touched.
    const { data: existingRows, error: existingError } = await supabase
      .from(TABLE_NAME)
      .select("id, financial_year, is_locked");

    if (existingError) {
      console.error("READ EXISTING REVENUE ERROR:", existingError);

      return res.status(500).json({
        success: false,
        message:
          "Unable to read existing Revenue records. Check that backend/sql/001_safe_revenue_records.sql has been run.",
        error: existingError.message,
      });
    }

    const financialYears = sortFinancialYears(
      (existingRows || []).filter((row) => row.is_locked === false).map((row) => row.financial_year)
    );

    // Validate every unlocked year before writing anything, so that an empty or
    // partial request can never overwrite stored figures with zero.
    const invalid = findInvalidAmounts(incomingData, financialYears);
    if (financialYears.length === 0 || invalid.length > 0) {
      return res.status(400).json({
        success: false,
        message: invalid.length
          ? `Nothing was saved. Missing or invalid amount: ${invalid[0]}.`
          : "Nothing was saved. No year is unlocked. Press Edit first.",
      });
    }
    const rowsToSave = [];

    for (const year of financialYears) {
      const calculated = calculateNetIncomeForYear(
        year,
        revenue,
        expenditure,
        salary,
        interestReceived
      );

      const tds = roundToTwo(getNumber(incomingTds[year]));

      const director = getValue(
        breakdown,
        "Director",
        year
      );

      const keyExpenses = getValue(
        breakdown,
        "Key Expenses",
        year
      );

      const leadGeneration = getValue(
        breakdown,
        "Lead Generation",
        year
      );

      const netAmount = roundToTwo(
        tds + director + keyExpenses + leadGeneration
      );

      const rowData = {
        financial_year: year,

        // Revenue
        recruitment_revenue: getValue(
          revenue,
          "Recruitment Revenue",
          year
        ),

        franchisee_revenue: getValue(
          revenue,
          "Franchisee Revenue",
          year
        ),

        job_portal_revenue: getValue(
          revenue,
          "Job portal Revenue",
          year
        ),

        // Expenditure
        recruitment_expenditure: getValue(
          expenditure,
          "Recruitment Expenditure",
          year
        ),

        franchisee_expenditure: getValue(
          expenditure,
          "Franchisee Expenditure",
          year
        ),

        job_portal_expenditure: getValue(
          expenditure,
          "Job portal Expenditure",
          year
        ),

        other_expenses: calculated.otherExpenditure,
        depreciation: calculated.depreciation,
        income_tax_amount: calculated.incomeTax,

        // Salary
        recruitment_salary: getValue(
          salary,
          "Recruitment Salary",
          year
        ),

        franchisee_salary: getValue(
          salary,
          "Franchisee Salary",
          year
        ),

        director_salary: calculated.directorSalary,
        key_executive_salary: calculated.keyExecutiveSalary,

        // Additional income
        interest_received: calculated.additionalIncome,

        // Net Income Breakdown
        tds,
        director,
        key_expenses: keyExpenses,
        lead_generation: leadGeneration,
        net_amount: netAmount,
      };

      rowsToSave.push(rowData);
    }

    // One database call, one transaction.
    const { error: saveError } = await supabase.rpc("save_revenue_rows", {
      p_rows: rowsToSave,
    });

    if (saveError) {
      console.error("SUPABASE REVENUE SAVE ERROR:", saveError);

      return res.status(500).json({
        success: false,
        message: saveError.message || "Nothing was saved.",
        code: saveError.code,
      });
    }

    // Read back saved records.
    const {
      data: savedRows,
      error: readBackError,
    } = await supabase
      .from(TABLE_NAME)
      .select("*")
      .order("id", { ascending: true });

    if (readBackError) {
      console.error("REVENUE READ-BACK ERROR:", readBackError);

      return res.status(500).json({
        success: false,
        message: "Saved data could not be reloaded.",
        error: readBackError.message,
        code: readBackError.code,
        details: readBackError.details,
        hint: readBackError.hint,
      });
    }

    const rows = savedRows || [];

    return res.status(200).json({
      success: true,
      message: "Revenue data saved successfully.",
      years: sortFinancialYears(rows.map((row) => row.financial_year)),
      data: convertDatabaseRowsToFrontend(rows, sortFinancialYears(rows.map((row) => row.financial_year))),
      lockedYears: lockedYearsOf(rows),
      count: rows.length,
    });
  } catch (error) {
    console.error("UNEXPECTED REVENUE SAVE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unexpected error while saving Revenue data.",
      error: error.message,
    });
  }
}

/* =========================================================
   ADD FINANCIAL YEAR
   POST /api/revenue/years
   Creates a zero-initialized row in the existing revenue table.
========================================================= */
async function addFinancialYear(req, res) {
  try {
    if (!supabase) {
      return res.status(500).json({ success: false, message: "Supabase configuration is missing." });
    }

    const financialYear = String(req.body?.financial_year || "").trim();
    const match = financialYear.match(/^FY\s*(\d{4})-(\d{4})$/i);
    if (!match || Number(match[2]) !== Number(match[1]) + 1) {
      return res.status(400).json({ success: false, message: "Enter a valid financial year, for example FY 2026-2027." });
    }

    const { data: existing, error: lookupError } = await supabase
      .from(TABLE_NAME).select("id, financial_year").eq("financial_year", `FY ${match[1]}-${match[2]}`).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) {
      return res.status(409).json({ success: false, message: "This financial year already exists." });
    }

    const year = `FY ${match[1]}-${match[2]}`;
    const now = new Date().toISOString();

    // The Add Entry form sends the year's figures in req.body.data.
    // Read them instead of always inserting zeros.
    const entry = req.body?.data || {};
    const amount = (value, label) => {
      if (value === "" || value === null || value === undefined) return 0;
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0) {
        const error = new Error(`${label} must be a number of zero or more.`);
        error.status = 400;
        throw error;
      }
      return roundToTwo(number);
    };
    const field = (section, row) => amount(entry?.[section]?.[row], row);

    const missing = Object.entries(REQUIRED_SECTIONS)
      .flatMap(([section, rows]) => rows.filter((row) => !isAmount(entry?.[section]?.[row])));
    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Fill all Revenue, Expenditure and Salary fields (enter 0 if none). First problem: ${missing[0]}.`,
      });
    }

    const tds = amount(entry.tds, "TDS");
    const director = amount(entry.netIncomeBreakdown?.Director, "Director");
    const keyExpenses = amount(entry.netIncomeBreakdown?.["Key Expenses"], "Key Expenses");
    const leadGeneration = amount(entry.netIncomeBreakdown?.["Lead Generation"], "Lead Generation");

    const newRow = {
      financial_year: year,
      recruitment_revenue: field("revenue", "Recruitment Revenue"),
      franchisee_revenue: field("revenue", "Franchisee Revenue"),
      job_portal_revenue: field("revenue", "Job portal Revenue"),
      recruitment_expenditure: field("expenditure", "Recruitment Expenditure"),
      franchisee_expenditure: field("expenditure", "Franchisee Expenditure"),
      job_portal_expenditure: field("expenditure", "Job portal Expenditure"),
      other_expenses: field("expenditure", "Other Expenditure"),
      depreciation: field("expenditure", "Depreciation"),
      income_tax_amount: field("expenditure", "Income Tax"),
      recruitment_salary: field("salary", "Recruitment Salary"),
      franchisee_salary: field("salary", "Franchisee Salary"),
      director_salary: field("salary", "Director Salary"),
      key_executive_salary: field("salary", "Key Executive Salary"),
      interest_received: amount(entry.interestReceived, "Interest Received"),
      tds,
      director,
      key_expenses: keyExpenses,
      lead_generation: leadGeneration,
      net_amount: roundToTwo(tds + director + keyExpenses + leadGeneration),
      created_at: now,
      updated_at: now,
    };
    const { data, error } = await supabase.from(TABLE_NAME).insert(newRow).select("*").single();
    if (error) throw error;

    const { data: allRows, error: readError } = await supabase.from(TABLE_NAME).select("*").order("id", { ascending: true });
    if (readError) throw readError;
    const years = sortFinancialYears((allRows || []).map((row) => row.financial_year));

    return res.status(201).json({
      success: true,
      message: `${year} added successfully.`,
      years,
      data: convertDatabaseRowsToFrontend(allRows || [], years),
      lockedYears: lockedYearsOf(allRows),
      record: data,
    });
  } catch (error) {
    console.error("ADD FINANCIAL YEAR ERROR:", error);
    return res.status(error.status || 500).json({ success: false, message: error.message || "Unable to add financial year." });
  }
}

/* =========================================================
   UNLOCK YEARS FOR EDITING
   POST /api/revenue/unlock  { years: ["FY 2025-2026"] }
========================================================= */
async function unlockYears(req, res) {
  try {
    if (!supabase) {
      return res.status(500).json({ success: false, message: "Supabase configuration is missing." });
    }

    const years = Array.isArray(req.body?.years) ? req.body.years.map(String) : [];
    if (years.length === 0) {
      return res.status(400).json({ success: false, message: "Choose a financial year to edit." });
    }

    const { error } = await supabase
      .from(TABLE_NAME).update({ is_locked: false }).in("financial_year", years);
    if (error) throw error;

    const { data: rows, error: readError } = await supabase
      .from(TABLE_NAME).select("financial_year, is_locked");
    if (readError) throw readError;

    return res.status(200).json({ success: true, lockedYears: lockedYearsOf(rows) });
  } catch (error) {
    console.error("UNLOCK REVENUE ERROR:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to unlock." });
  }
}

// DELETE /api/revenue/years/:year  (only an unlocked year)
async function deleteFinancialYear(req, res) {
  try {
    if (!supabase) return res.status(500).json({ success: false, message: "Supabase configuration is missing." });
    const { data, error } = await supabase.from(TABLE_NAME).delete()
      .eq("financial_year", req.params.year).eq("is_locked", false).select("id");
    if (error) throw error;
    if (!data?.length) return res.status(409).json({ success: false, message: "Press Edit on this year before deleting it." });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("DELETE FINANCIAL YEAR ERROR:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to delete the year." });
  }
}

/* =========================================================
   EXPORT CONTROLLER FUNCTIONS
========================================================= */

module.exports = {
  getRevenueData,
  saveRevenueData,
  addFinancialYear,
  unlockYears,
  deleteFinancialYear,
};
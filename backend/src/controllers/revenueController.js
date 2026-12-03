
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

// Financial years are read dynamically from the existing revenue table.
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
    const financialYears = sortFinancialYears(
      rows.map((row) => row.financial_year)
    );

    return res.status(200).json({
      success: true,
      exists: rows.length > 0,
      years: financialYears,
      data: convertDatabaseRowsToFrontend(rows, financialYears),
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

    // Read existing records to determine insert versus update.
    const {
      data: existingRows,
      error: existingError,
    } = await supabase
      .from(TABLE_NAME)
      .select("id, financial_year");

    if (existingError) {
      console.error("READ EXISTING REVENUE ERROR:", existingError);

      return res.status(500).json({
        success: false,
        message: "Unable to read existing Revenue records.",
        error: existingError.message,
        code: existingError.code,
        details: existingError.details,
        hint: existingError.hint,
      });
    }

    const existingByYear = new Map();

    (existingRows || []).forEach((row) => {
      if (!existingByYear.has(row.financial_year)) {
        existingByYear.set(row.financial_year, row);
      }
    });

    // Save only years that already exist in the revenue table.
    const financialYears = sortFinancialYears(
      (existingRows || []).map((row) => row.financial_year)
    );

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

      const now = new Date().toISOString();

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

        updated_at: now,
      };

      const existingRow = existingByYear.get(year);

      let saveResult;

      if (existingRow) {
        saveResult = await supabase
          .from(TABLE_NAME)
          .update(rowData)
          .eq("id", existingRow.id)
          .select("*")
          .single();
      } else {
        saveResult = await supabase
          .from(TABLE_NAME)
          .insert({
            ...rowData,
            created_at: now,
          })
          .select("*")
          .single();
      }

      if (saveResult.error) {
        console.error("SUPABASE REVENUE SAVE ERROR:", {
          financialYear: year,
          message: saveResult.error.message,
          code: saveResult.error.code,
          details: saveResult.error.details,
          hint: saveResult.error.hint,
        });

        return res.status(500).json({
          success: false,
          message: `Unable to save Revenue data for ${year}.`,
          error: saveResult.error.message,
          code: saveResult.error.code,
          details: saveResult.error.details,
          hint: saveResult.error.hint,
        });
      }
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
    const years = sortFinancialYears(
      rows.map((row) => row.financial_year)
    );

    return res.status(200).json({
      success: true,
      message: "Revenue data saved successfully.",
      years,
      data: convertDatabaseRowsToFrontend(rows, years),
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
========================================================= */

async function addFinancialYear(req, res) {
  try {
    if (!supabase) {
      return res.status(500).json({
        success: false,
        message: "Supabase configuration is missing.",
      });
    }

    const financialYear = String(
      req.body?.financial_year || ""
    ).trim();

    const match = financialYear.match(/^FY\s*(\d{4})-(\d{4})$/i);

    if (!match || Number(match[2]) !== Number(match[1]) + 1) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid financial year, for example FY 2026-2027.",
      });
    }

    const { data: existing, error: lookupError } = await supabase
      .from(TABLE_NAME)
      .select("id, financial_year")
      .eq("financial_year", `FY ${match[1]}-${match[2]}`)
      .maybeSingle();

    if (lookupError) throw lookupError;

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This financial year already exists.",
      });
    }

    const year = `FY ${match[1]}-${match[2]}`;
    const now = new Date().toISOString();
    const entry = req.body?.data || {};

    const value = (section, label) => {
      const raw = section?.[label];

      if (raw === "" || raw === null || raw === undefined) {
        return 0;
      }

      const amount = Number(raw);
      return Number.isFinite(amount) && amount >= 0 ? amount : 0;
    };

    const requiredRows = [
      [entry.revenue, "Recruitment Revenue"],
      [entry.revenue, "Franchisee Revenue"],
      [entry.revenue, "Job portal Revenue"],
      [entry.expenditure, "Recruitment Expenditure"],
      [entry.expenditure, "Franchisee Expenditure"],
      [entry.expenditure, "Job portal Expenditure"],
      [entry.expenditure, "Other Expenditure"],
      [entry.expenditure, "Depreciation"],
      [entry.expenditure, "Income Tax"],
      [entry.salary, "Recruitment Salary"],
      [entry.salary, "Franchisee Salary"],
      [entry.salary, "Director Salary"],
      [entry.salary, "Key Executive Salary"],
    ];

    const missing = requiredRows.some(
      ([section, label]) =>
        section?.[label] === "" ||
        section?.[label] === null ||
        section?.[label] === undefined
    );

    if (missing) {
      return res.status(400).json({
        success: false,
        message:
          "Complete all required Revenue, Expenditure and Salary fields before adding this year.",
      });
    }

    const newRow = {
      financial_year: year,

      recruitment_revenue: value(
        entry.revenue,
        "Recruitment Revenue"
      ),
      franchisee_revenue: value(
        entry.revenue,
        "Franchisee Revenue"
      ),
      job_portal_revenue: value(
        entry.revenue,
        "Job portal Revenue"
      ),

      recruitment_expenditure: value(
        entry.expenditure,
        "Recruitment Expenditure"
      ),
      franchisee_expenditure: value(
        entry.expenditure,
        "Franchisee Expenditure"
      ),
      job_portal_expenditure: value(
        entry.expenditure,
        "Job portal Expenditure"
      ),
      other_expenses: value(
        entry.expenditure,
        "Other Expenditure"
      ),
      depreciation: value(
        entry.expenditure,
        "Depreciation"
      ),
      income_tax_amount: value(
        entry.expenditure,
        "Income Tax"
      ),

      recruitment_salary: value(
        entry.salary,
        "Recruitment Salary"
      ),
      franchisee_salary: value(
        entry.salary,
        "Franchisee Salary"
      ),
      director_salary: value(
        entry.salary,
        "Director Salary"
      ),
      key_executive_salary: value(
        entry.salary,
        "Key Executive Salary"
      ),

      interest_received: value(
        { amount: entry.interestReceived },
        "amount"
      ),

      tds: value({ amount: entry.tds }, "amount"),

      director: value(
        entry.netIncomeBreakdown,
        "Director"
      ),
      key_expenses: value(
        entry.netIncomeBreakdown,
        "Key Expenses"
      ),
      lead_generation: value(
        entry.netIncomeBreakdown,
        "Lead Generation"
      ),

      net_amount:
        value({ amount: entry.tds }, "amount") +
        value(entry.netIncomeBreakdown, "Director") +
        value(entry.netIncomeBreakdown, "Key Expenses") +
        value(entry.netIncomeBreakdown, "Lead Generation"),

      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from(TABLE_NAME)
      .insert(newRow)
      .select("*")
      .single();

    if (error) throw error;

    const {
      data: allRows,
      error: readError,
    } = await supabase
      .from(TABLE_NAME)
      .select("*")
      .order("id", { ascending: true });

    if (readError) throw readError;

    const years = sortFinancialYears(
      (allRows || []).map((row) => row.financial_year)
    );

    return res.status(201).json({
      success: true,
      message: `${year} added successfully.`,
      years,
      data: convertDatabaseRowsToFrontend(allRows || [], years),
      record: data,
    });
  } catch (error) {
    console.error("ADD FINANCIAL YEAR ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to add financial year.",
    });
  }
}

/* =========================================================
   EXPORT CONTROLLER FUNCTIONS
========================================================= */

module.exports = {
  getRevenueData,
  saveRevenueData,
  addFinancialYear,
};

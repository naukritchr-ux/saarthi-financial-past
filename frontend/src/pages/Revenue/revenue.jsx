import React, { useEffect, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./revenue.css";

/* =========================================================
   FINANCIAL YEARS
========================================================= */


/* =========================================================
   ROW CONFIGURATION
========================================================= */

const revenueRows = [
  "Recruitment Revenue",
  "Franchisee Revenue",
  "Job portal Revenue",
];

const expenditureRows = [
  "Recruitment Expenditure",
  "Franchisee Expenditure",
  "Job portal Expenditure",
  "Other Expenditure",
  "Depreciation",
  "Income Tax",
];

const salaryRows = [
  "Recruitment Salary",
  "Franchisee Salary",
  "Director Salary",
  "Key Executive Salary",
];

const interestRows = ["Interest Received"];

const breakdownRows = [
  "Director",
  "Key Expenses",
  "Lead Generation",
];

const REVENUE_API_URL = "/api/revenue";

/* =========================================================
   INPUT COMPONENT
========================================================= */

function AmountInput({ value, onChange, disabled }) {
  return (
    <input
      className="revenue-input"
      type="text"
      inputMode="decimal"
      value={value}
      placeholder="Enter amount"
      autoComplete="off"
      disabled={disabled}
      onChange={(event) => {
        const nextValue = event.target.value;

        if (nextValue === "" || /^\d*\.?\d*$/.test(nextValue)) {
          onChange(nextValue);
        }
      }}
    />
  );
}

/* =========================================================
   HELPERS
========================================================= */

function createInitialData(rows, years = []) {
  const data = {};

  rows.forEach((row) => {
    data[row] = {};

    years.forEach((year) => {
      data[row][year] = "";
    });
  });

  return data;
}

function getNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function hasValue(value) {
  return value !== "" && value !== null && value !== undefined;
}

function createInitialTdsData(years = []) {
  const data = {};

  years.forEach((year) => {
    data[year] = "";
  });

  return data;
}

function createInitialBreakdownData(years = []) {
  return createInitialData(breakdownRows, years);
}

/* =========================================================
   NORMALIZE SAVED BREAKDOWN DATA
========================================================= */

function normalizeBreakdown(savedBreakdown, years = []) {
  const normalized = createInitialBreakdownData(years);

  years.forEach((year) => {
    normalized.Director[year] =
      savedBreakdown?.Director?.[year] ?? "";

    normalized["Key Expenses"][year] =
      savedBreakdown?.["Key Expenses"]?.[year] ?? "";

    normalized["Lead Generation"][year] =
      savedBreakdown?.["Lead Generation"]?.[year] ??
      savedBreakdown?.["Other expenses"]?.[year] ??
      "";
  });

  return normalized;
}

/* =========================================================
   NORMALIZE ROW DATA
========================================================= */

function normalizeRowData(savedData, rows, years = []) {
  const normalized = createInitialData(rows, years);

  rows.forEach((row) => {
    years.forEach((year) => {
      normalized[row][year] = savedData?.[row]?.[year] ?? "";
    });
  });

  return normalized;
}

function normalizeTds(savedTds, years = []) {
  const normalized = createInitialTdsData(years);

  years.forEach((year) => {
    normalized[year] = savedTds?.[year] ?? "";
  });

  return normalized;
}

/* =========================================================
   REQUIRED FIELD CHECK
========================================================= */

function checkAllRequiredFields(revenue, expenditure, salary, years = []) {
  const requiredValues = [];

  [revenue, expenditure, salary].forEach((section) => {
    Object.values(section).forEach((row) => {
      years.forEach((year) => {
        requiredValues.push(row?.[year] ?? "");
      });
    });
  });

  return {
    hasAnyValue: requiredValues.some(hasValue),
    allFieldsFilled: requiredValues.every(hasValue),
  };
}

/* =========================================================
   REVENUE COMPONENT
========================================================= */

function Revenue() {
  const [financialYears, setFinancialYears] = useState([]);
  const [showAddYear, setShowAddYear] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [forecastScenario, setForecastScenario] = useState("base");
  const [forecastGrowthOverrides, setForecastGrowthOverrides] = useState({});
  const [forecastCostRatioOverride, setForecastCostRatioOverride] = useState("");
  const [newYear, setNewYear] = useState("");
  const [selectedFinancialYear, setSelectedFinancialYear] = useState("");
  const [dataYearFilter, setDataYearFilter] = useState("all");
  const [newEntryData, setNewEntryData] = useState(() => ({
    revenue: Object.fromEntries(revenueRows.map((row) => [row, ""])),
    expenditure: Object.fromEntries(expenditureRows.map((row) => [row, ""])),
    salary: Object.fromEntries(salaryRows.map((row) => [row, ""])),
    interestReceived: "",
    tds: "",
    netIncomeBreakdown: Object.fromEntries(breakdownRows.map((row) => [row, ""])),
  }));
  const [isAddingYear, setIsAddingYear] = useState(false);
  const [revenue, setRevenue] = useState(() =>
    createInitialData(revenueRows, financialYears)
  );

  const [expenditure, setExpenditure] = useState(() =>
    createInitialData(expenditureRows, financialYears)
  );

  const [salary, setSalary] = useState(() =>
    createInitialData(salaryRows, financialYears)
  );

  const [interestReceived, setInterestReceived] = useState(() =>
    createInitialData(interestRows, financialYears)
  );

  const [tds, setTds] = useState(() => createInitialTdsData(financialYears));

  const [netIncomeBreakdown, setNetIncomeBreakdown] = useState(() =>
    createInitialBreakdownData(financialYears)
  );

  const [isSaved, setIsSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Popup state for validation, success, and save errors.
  const [savePopup, setSavePopup] = useState({
    visible: false,
    success: false,
    title: "",
    message: "",
  });

  function showSavePopup({ success, title, message }) {
    setSavePopup({
      visible: true,
      success,
      title,
      message,
    });
  }

  function closeSavePopup() {
    setSavePopup((previous) => ({
      ...previous,
      visible: false,
    }));
  }

  /* =======================================================
     LOAD DATA
  ======================================================= */

  useEffect(() => {
    let isMounted = true;

    async function loadRevenueData() {
      try {
        setIsLoading(true);

        const response = await fetch(REVENUE_API_URL, {
          method: "GET",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load Revenue data."
          );
        }

        if (!result.exists || !result.data) {
          if (isMounted) {
            setFinancialYears(result.years || []);
            setSelectedFinancialYear((result.years || []).slice(-1)[0] || "");
            setRevenue(createInitialData(revenueRows, result.years || []));
            setExpenditure(createInitialData(expenditureRows, result.years || []));
            setSalary(createInitialData(salaryRows, result.years || []));
            setInterestReceived(createInitialData(interestRows, result.years || []));
            setTds(createInitialTdsData(result.years || []));
            setNetIncomeBreakdown(createInitialBreakdownData(result.years || []));
            setIsSaved(false);
          }

          return;
        }

        const savedData = result.data;

        const loadedRevenue = normalizeRowData(
          savedData.revenue,
          revenueRows,
          result.years || []
        );

        const loadedExpenditure = normalizeRowData(
          savedData.expenditure,
          expenditureRows,
          result.years || []
        );

        const loadedSalary = normalizeRowData(
          savedData.salary,
          salaryRows,
          result.years || []
        );

        // Preserve legacy Job portal Salary data when applicable.
        (result.years || []).forEach((year) => {
          if (
            !hasValue(loadedSalary["Director Salary"][year]) &&
            hasValue(savedData?.salary?.["Job portal Salary"]?.[year])
          ) {
            loadedSalary["Director Salary"][year] =
              savedData.salary["Job portal Salary"][year];
          }
        });

        const loadedInterestReceived = normalizeRowData(
          savedData.interestReceived,
          interestRows,
          result.years || []
        );

        const loadedTds = normalizeTds(savedData.tds, result.years || []);

        const loadedBreakdown = normalizeBreakdown(
          savedData.netIncomeBreakdown,
          result.years || []
        );

        const lockState = checkAllRequiredFields(
          loadedRevenue,
          loadedExpenditure,
          loadedSalary,
          result.years || []
        ).allFieldsFilled;

        if (isMounted) {
          setFinancialYears(result.years || []);
          setSelectedFinancialYear((result.years || []).slice(-1)[0] || "");
          setRevenue(loadedRevenue);
          setExpenditure(loadedExpenditure);
          setSalary(loadedSalary);
          setInterestReceived(loadedInterestReceived);
          setTds(loadedTds);
          setNetIncomeBreakdown(loadedBreakdown);
          setIsSaved(lockState);
        }
      } catch (error) {
        console.error("Failed to load shared Revenue data:", error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadRevenueData();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleAddFinancialYear(event) {
    event.preventDefault();
    if (!newYear.trim() || isAddingYear) return;
    try {
      setIsAddingYear(true);
      const response = await fetch(`${REVENUE_API_URL}/years`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ financial_year: newYear.trim(), data: newEntryData }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to add financial year.");
      const years = result.years || [];
      setFinancialYears(years);
      setRevenue(normalizeRowData(result.data?.revenue, revenueRows, years));
      setExpenditure(normalizeRowData(result.data?.expenditure, expenditureRows, years));
      setSalary(normalizeRowData(result.data?.salary, salaryRows, years));
      setInterestReceived(normalizeRowData(result.data?.interestReceived, interestRows, years));
      setTds(normalizeTds(result.data?.tds, years));
      setNetIncomeBreakdown(normalizeBreakdown(result.data?.netIncomeBreakdown, years));
      setIsSaved(true);
      setNewYear("");
      setNewEntryData({
        revenue: Object.fromEntries(revenueRows.map((row) => [row, ""])),
        expenditure: Object.fromEntries(expenditureRows.map((row) => [row, ""])),
        salary: Object.fromEntries(salaryRows.map((row) => [row, ""])),
        interestReceived: "",
        tds: "",
        netIncomeBreakdown: Object.fromEntries(breakdownRows.map((row) => [row, ""])),
      });
      setSelectedFinancialYear(newYear.trim().replace(/^FY\s*/i, "FY "));
      setDataYearFilter("all");
      setShowAddYear(false);
      showSavePopup({ success: true, title: "Financial Year Added", message: result.message });
    } catch (error) {
      showSavePopup({ success: false, title: "Unable to Add Year", message: error.message });
    } finally {
      setIsAddingYear(false);
    }
  }

  /* =======================================================
     CHANGE HANDLERS
  ======================================================= */

  function handleRevenueChange(row, year, value) {
    if (isSaved || isLoading || isSaving) return;

    setRevenue((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleExpenditureChange(row, year, value) {
    if (isSaved || isLoading || isSaving) return;

    setExpenditure((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleSalaryChange(row, year, value) {
    if (isSaved || isLoading || isSaving) return;

    setSalary((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleInterestReceivedChange(row, year, value) {
    if (isSaved || isLoading || isSaving) return;

    setInterestReceived((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleTdsChange(year, value) {
    if (isSaved || isLoading || isSaving) return;

    setTds((previous) => ({
      ...previous,
      [year]: value,
    }));
  }

  function handleBreakdownChange(row, year, value) {
    if (isSaved || isLoading || isSaving) return;

    setNetIncomeBreakdown((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function checkRevenueFields() {
    return checkAllRequiredFields(revenue, expenditure, salary, financialYears);
  }

  /* =======================================================
     REVENUE TOTALS
  ======================================================= */

  const revenueTotals = {};

  financialYears.forEach((year) => {
    revenueTotals[year] = revenueRows.reduce(
      (total, row) =>
        total + getNumber(revenue?.[row]?.[year]),
      0
    );
  });

  /* =======================================================
     EXPENDITURE TOTALS
  ======================================================= */

  const expenditureTotals = {};

  financialYears.forEach((year) => {
    expenditureTotals[year] = expenditureRows.reduce(
      (total, row) =>
        total + getNumber(expenditure?.[row]?.[year]),
      0
    );
  });

  /* =======================================================
     SALARY TOTALS
  ======================================================= */

  const salaryTotals = {};

  financialYears.forEach((year) => {
    salaryTotals[year] = salaryRows.reduce(
      (total, row) =>
        total + getNumber(salary?.[row]?.[year]),
      0
    );
  });

  /* =======================================================
     INTEREST RECEIVED TOTALS
  ======================================================= */

  const interestReceivedTotals = {};

  financialYears.forEach((year) => {
    interestReceivedTotals[year] = interestRows.reduce(
      (total, row) =>
        total + getNumber(interestReceived?.[row]?.[year]),
      0
    );
  });

  /* =======================================================
     FINAL REVENUE
  ======================================================= */

  const finalRevenue = {
    Recruitment: {},
    Franchisee: {},
    "Job portal": {},
    "Interest Received": {},
    Total: {},
  };

  financialYears.forEach((year) => {
    finalRevenue.Recruitment[year] =
      getNumber(revenue?.["Recruitment Revenue"]?.[year]) -
      getNumber(expenditure?.["Recruitment Expenditure"]?.[year]) -
      getNumber(salary?.["Recruitment Salary"]?.[year]);

    finalRevenue.Franchisee[year] =
      getNumber(revenue?.["Franchisee Revenue"]?.[year]) -
      getNumber(expenditure?.["Franchisee Expenditure"]?.[year]) -
      getNumber(salary?.["Franchisee Salary"]?.[year]);

    finalRevenue["Job portal"][year] =
      getNumber(revenue?.["Job portal Revenue"]?.[year]) -
      getNumber(expenditure?.["Job portal Expenditure"]?.[year]);

    finalRevenue["Interest Received"][year] =
      interestReceivedTotals[year];

    finalRevenue.Total[year] =
      finalRevenue.Recruitment[year] +
      finalRevenue.Franchisee[year] +
      finalRevenue["Job portal"][year] +
      finalRevenue["Interest Received"][year] -
      getNumber(expenditure?.["Other Expenditure"]?.[year]) -
      getNumber(expenditure?.["Depreciation"]?.[year]) -
      getNumber(expenditure?.["Income Tax"]?.[year]) -
      getNumber(salary?.["Director Salary"]?.[year]) -
      getNumber(salary?.["Key Executive Salary"]?.[year]);
  });

  /* =======================================================
     OVERALL REVENUE AND NET INCOME
  ======================================================= */

  const overallRevenue = { ...finalRevenue.Total };
  const netIncome = { ...finalRevenue.Total };

  /* =======================================================
     NET INCOME BREAKDOWN CALCULATIONS
  ======================================================= */

  const tdsAmount = {};
  const director = {};
  const keyExpenses = {};
  const leadGeneration = {};
  const netAmount = {};

  financialYears.forEach((year) => {
    tdsAmount[year] = getNumber(tds?.[year]);

    director[year] = getNumber(
      netIncomeBreakdown?.Director?.[year]
    );

    keyExpenses[year] = getNumber(
      netIncomeBreakdown?.["Key Expenses"]?.[year]
    );

    leadGeneration[year] = getNumber(
      netIncomeBreakdown?.["Lead Generation"]?.[year]
    );

    netAmount[year] =
      tdsAmount[year] +
      director[year] +
      keyExpenses[year] +
      leadGeneration[year];
  });

  /* =======================================================
     SAVE
  ======================================================= */

  async function handleSave() {
    if (isLoading || isSaving) return;

    const { allFieldsFilled } = checkRevenueFields();

    if (!allFieldsFilled) {
      showSavePopup({
        success: false,
        title: "Required Fields Missing",
        message:
          "Please fill all required Revenue, Expenditure and Salary fields for every financial year before saving.",
      });
      return;
    }

    const normalizedTds = normalizeTds(tds, financialYears);

    financialYears.forEach((year) => {
      normalizedTds[year] = getNumber(tds?.[year]);
    });

    const normalizedBreakdown = createInitialBreakdownData(financialYears);

    financialYears.forEach((year) => {
      normalizedBreakdown.Director[year] = getNumber(
        netIncomeBreakdown?.Director?.[year]
      );

      normalizedBreakdown["Key Expenses"][year] = getNumber(
        netIncomeBreakdown?.["Key Expenses"]?.[year]
      );

      normalizedBreakdown["Lead Generation"][year] = getNumber(
        netIncomeBreakdown?.["Lead Generation"]?.[year]
      );
    });

    const normalizedInterestReceived = normalizeRowData(
      interestReceived,
      interestRows,
      financialYears
    );

    const dataToSave = {
      revenue,
      expenditure,
      salary,
      interestReceived: normalizedInterestReceived,
      tds: normalizedTds,
      netIncomeBreakdown: normalizedBreakdown,
      netAmount,
      isSaved: true,
    };

    try {
      setIsSaving(true);

      const response = await fetch(REVENUE_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(dataToSave),
      });

      // Handle invalid or non-JSON server responses as save failures.
      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error(
          `The server returned an invalid response (HTTP ${response.status}).`
        );
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save Revenue data."
        );
      }

      if (result.data) {
        if (result.years) setFinancialYears(result.years);
        setRevenue(
          normalizeRowData(result.data.revenue, revenueRows, result.years || financialYears)
        );

        setExpenditure(
          normalizeRowData(result.data.expenditure, expenditureRows, result.years || financialYears)
        );

        setSalary(
          normalizeRowData(result.data.salary, salaryRows, result.years || financialYears)
        );

        setInterestReceived(
          normalizeRowData(
            result.data.interestReceived,
            interestRows,
            result.years || financialYears
          )
        );

        setTds(normalizeTds(result.data.tds, result.years || financialYears));

        setNetIncomeBreakdown(
          normalizeBreakdown(result.data.netIncomeBreakdown, result.years || financialYears)
        );
      }

      setIsSaved(true);

      showSavePopup({
        success: true,
        title: "Saved Successfully",
        message: "Your revenue data has been saved successfully.",
      });
    } catch (error) {
      console.error("Failed to save shared Revenue data:", error);

      showSavePopup({
        success: false,
        title: "Save Failed",
        message:
          error.message ||
          "Unable to save Revenue data. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  /* =======================================================
     EDIT
  ======================================================= */

  function handleEdit() {
    if (isLoading || isSaving) return;
    setIsSaved(false);
  }

  /* =======================================================
     FORMAT NUMBER
  ======================================================= */

  function formatCompact(value) {
    const amount = Number(value || 0);
    if (Math.abs(amount) >= 10000000) return `${(amount / 10000000).toFixed(2)} Cr`;
    if (Math.abs(amount) >= 100000) return `${(amount / 100000).toFixed(2)} L`;
    return amount.toLocaleString("en-IN", { maximumFractionDigits: 0 });
  }

  function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });
  }

  const focusYear = financialYears.includes(selectedFinancialYear) ? selectedFinancialYear : financialYears[financialYears.length - 1];
  const displayYears = dataYearFilter === "all"
    ? financialYears
    : financialYears.includes(dataYearFilter) ? [dataYearFilter] : financialYears;

  const chartYears = financialYears.map((year, index) => {
    const previousYear = financialYears[index - 1];
    const previousRevenue = previousYear ? revenueTotals[previousYear] || 0 : 0;
    const previousNetIncome = previousYear ? netIncome[previousYear] || 0 : 0;
    const totalRevenue = revenueTotals[year] || 0;
    const totalNetIncome = netIncome[year] || 0;
    const totalExpenditure = expenditureTotals[year] || 0;
    const totalSalary = salaryTotals[year] || 0;

    return {
      year,
      label: year.replace("FY ", "FY").replace(/^FY 20/, "FY ").replace(/20(\d{2})-(\d{4})/, "$1-$2"),
      shortLabel: year.match(/(\d{4})-(\d{4})/)?.[2]?.slice(-2) || year,
      revenue: totalRevenue,
      expenditure: totalExpenditure,
      salary: totalSalary,
      costs: totalExpenditure + totalSalary,
      netIncome: totalNetIncome,
      recruitment: getNumber(revenue["Recruitment Revenue"]?.[year]),
      franchisee: getNumber(revenue["Franchisee Revenue"]?.[year]),
      jobPortal: getNumber(revenue["Job portal Revenue"]?.[year]),
      revenueGrowth: previousRevenue > 0 ? ((totalRevenue - previousRevenue) / previousRevenue) * 100 : null,
      netIncomeGrowth: previousNetIncome > 0 ? ((totalNetIncome - previousNetIncome) / previousNetIncome) * 100 : null,
      netMargin: totalRevenue > 0 ? (totalNetIncome / totalRevenue) * 100 : null,
      salaryRatio: totalRevenue > 0 ? (totalSalary / totalRevenue) * 100 : 0,
      expenditureRatio: totalRevenue > 0 ? (totalExpenditure / totalRevenue) * 100 : 0,
    };
  });

  function formatChartAmount(value) {
    const amount = Number(value || 0);
    if (Math.abs(amount) >= 10000000) return `₹${(amount / 10000000).toFixed(1)} Cr`;
    if (Math.abs(amount) >= 100000) return `₹${(amount / 100000).toFixed(1)} L`;
    return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  }

  function formatChartPercent(value) {
    return `${Number(value || 0).toFixed(1)}%`;
  }

  function openAddEntry() {
    const latest = financialYears[financialYears.length - 1];
    const start = Number(String(latest || "").match(/\d{4}/)?.[0] || new Date().getFullYear());
    setNewYear(`FY ${start + 1}-${start + 2}`);
    setShowAddYear(true);
  }

  function updateNewEntry(section, row, value) {
    setNewEntryData((previous) => ({
      ...previous,
      [section]: ["interestReceived", "tds"].includes(section) ? value : { ...previous[section], [row]: value },
    }));
  }

  /* =======================================================
     SHARED TABLE HEADER
  ======================================================= */

  function renderYearHeaders(firstColumnTitle) {
    return (
      <tr>
        <th>{firstColumnTitle}</th>
        {displayYears.map((year) => (
          <th key={year}>{year}</th>
        ))}
      </tr>
    );
  }

  /* =======================================================
     SHARED ROW RENDERER
  ======================================================= */

  function renderInputRows(rows, values, onChange) {
    return rows.map((row) => (
      <tr key={row}>
        <td>{row}</td>

        {displayYears.map((year) => (
          <td key={year}>
            <AmountInput
              value={values?.[row]?.[year] ?? ""}
              disabled={isSaved || isLoading || isSaving}
              onChange={(value) => onChange(row, year, value)}
            />
          </td>
        ))}
      </tr>
    ));
  }

  function renderCalculatedRow(label, values) {
    return (
      <tr key={label}>
        <td>{label}</td>

        {displayYears.map((year) => (
          <td key={year}>{formatNumber(values[year])}</td>
        ))}
      </tr>
    );
  }

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="revenue-page">
      <div className="revenue-page-header revenue-page-heading-row">
        <div>
          <h1>Revenue</h1>
          <p>Manage revenue, expenditure, salary and final income details.</p>
        </div>
        <div className="revenue-header-actions">
          <button type="button" className="revenue-secondary-action" onClick={openAddEntry} disabled={isLoading || isSaving}>+ Add Entry</button>
          <button type="button" className="revenue-edit-button" onClick={handleEdit} disabled={isLoading || isSaving}>Edit</button>
          <button type="button" className="revenue-save-button" onClick={handleSave} disabled={isLoading || isSaving}>{isSaving ? "Saving..." : "Save"}</button>
        </div>
      </div>

      {showAddYear && (
        <div className="revenue-drawer-overlay" onClick={() => !isAddingYear && setShowAddYear(false)}>
          <form className="revenue-add-year-drawer" onSubmit={handleAddFinancialYear} onClick={(event) => event.stopPropagation()}>
            <button type="button" className="revenue-modal-close" onClick={() => setShowAddYear(false)} aria-label="Close">×</button>
            <span className="revenue-modal-eyebrow">ADD ENTRY</span>
            <h2>Add a financial year</h2>
            <p>Enter one year's figures. They will be added to the Overview, Financial Data and Forecast screens.</p>
            <label htmlFor="new-financial-year">FINANCIAL YEAR</label>
            <input id="new-financial-year" className="revenue-input" value={newYear} onChange={(event) => setNewYear(event.target.value)} placeholder="FY 2026-2027" pattern="FY\s*[0-9]{4}-[0-9]{4}" required />
            <p className="revenue-next-year-hint">Enter the next financial year after {financialYears[financialYears.length - 1] || "the latest available year"}. The year and its figures will be added to every Revenue view.</p>
            <div className="revenue-entry-form-grid">
              <section><h3>Revenue</h3>{revenueRows.map((row) => <label className="revenue-entry-field" key={row}>{row}<AmountInput value={newEntryData.revenue[row]} onChange={(value) => updateNewEntry("revenue", row, value)} /></label>)}</section>
              <section><h3>Expenditure</h3>{expenditureRows.map((row) => <label className="revenue-entry-field" key={row}>{row}<AmountInput value={newEntryData.expenditure[row]} onChange={(value) => updateNewEntry("expenditure", row, value)} /></label>)}</section>
              <section><h3>Salary</h3>{salaryRows.map((row) => <label className="revenue-entry-field" key={row}>{row}<AmountInput value={newEntryData.salary[row]} onChange={(value) => updateNewEntry("salary", row, value)} /></label>)}</section>
              <section><h3>Other income</h3><label className="revenue-entry-field">Interest Received <AmountInput value={newEntryData.interestReceived} onChange={(value) => updateNewEntry("interestReceived", "", value)} /></label></section>
              <section><h3>Net Income Breakdown · Optional</h3><label className="revenue-entry-field">TDS <AmountInput value={newEntryData.tds} onChange={(value) => updateNewEntry("tds", "", value)} /></label>{breakdownRows.map((row) => <label className="revenue-entry-field" key={row}>{row}<AmountInput value={newEntryData.netIncomeBreakdown[row]} onChange={(value) => updateNewEntry("netIncomeBreakdown", row, value)} /></label>)}</section>
            </div>
            <div className="revenue-drawer-note"><strong>Entry hint</strong><span>Enter amounts in rupees. Fill all required revenue, expenditure and salary fields before saving. Interest Received is optional. Existing financial years will not be changed.</span></div>
            <div className="revenue-modal-actions">
              <button type="button" className="revenue-edit-button" onClick={() => setShowAddYear(false)} disabled={isAddingYear}>Cancel</button>
              <button type="submit" className="revenue-save-button" disabled={isAddingYear}>{isAddingYear ? "Adding..." : "Save year"}</button>
            </div>
          </form>
        </div>
      )}

      <nav className="revenue-tabs" aria-label="Revenue sections">
        <button className={activeTab === "overview" ? "active" : ""} onClick={() => setActiveTab("overview")}>Overview</button>
        <button className={activeTab === "data" ? "active" : ""} onClick={() => setActiveTab("data")}>Financial data</button>
        <button className={activeTab === "forecast" ? "active" : ""} onClick={() => setActiveTab("forecast")}>Forecast</button>
      </nav>

      {activeTab === "overview" && (
        <section className="revenue-overview-screen">
          <div className="revenue-year-pills" aria-label="Choose overview financial year">{financialYears.map((year, index) => <button type="button" className={`${index === financialYears.length - 1 ? "current" : ""} ${selectedFinancialYear === year ? "selected" : ""}`} key={year} onClick={() => setSelectedFinancialYear(year)}>{year}</button>)}</div>
          <div className="revenue-kpi-grid">
            {[
              { label: "Total Revenue", series: revenueTotals, value: focusYear ? revenueTotals[focusYear] : 0 },
              { label: "Total Expenditure", series: expenditureTotals, cost: true, value: focusYear ? expenditureTotals[focusYear] : 0 },
              { label: "Total Salary", series: salaryTotals, cost: true, value: focusYear ? salaryTotals[focusYear] : 0 },
              { label: "Net Income", series: netIncome, value: focusYear ? netIncome[focusYear] : 0, dark: true },
            ].map((item) => {
              const previousYear = financialYears[financialYears.indexOf(focusYear) - 1];
              const previousValue = previousYear ? item.series[previousYear] : null;
              const change = previousValue > 0 ? ((item.value - previousValue) / previousValue) * 100 : null;
              return (
                <article className={`revenue-kpi-card ${item.dark ? "dark" : ""}`} key={item.label}>
                  <span>{item.label}</span><strong>₹{formatCompact(item.value)}</strong>
                  <small className={change === null ? "" : (item.cost ? change <= 0 : change >= 0) ? "up" : "down"}>
                    {change === null
                      ? (focusYear || "No financial year yet")
                      : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(1)}% vs ${previousYear}`}
                  </small>
                </article>
              );
            })}
          </div>
          <div className="revenue-overview-grid revenue-chart-row">
            <article className="revenue-dashboard-card revenue-chart-card">
              <h2>Revenue and costs by year</h2>
              <p className="subheading">Compare revenue with expenditure and salary for every available year</p>
              <div className="revenue-chart-frame revenue-chart-frame-tall">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartYears} margin={{ top: 12, right: 12, left: 4, bottom: 4 }} barGap={5}>
                    <CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fill: "#718096", fontSize: 11 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                    <YAxis tickFormatter={(value) => formatCompact(value)} tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} width={58} />
                    <Tooltip formatter={(value, name) => [formatChartAmount(value), name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#102a43" radius={[5, 5, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="costs" name="Expenditure + Salary" fill="#c9a227" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
            <article className="revenue-dashboard-card revenue-chart-card">
              <h2>Year-on-year financial summary</h2>
              <p className="subheading">Annual growth compared with the previous financial year</p>
              <div className="revenue-chart-frame revenue-chart-frame-tall">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartYears.slice(1)} margin={{ top: 12, right: 12, left: 4, bottom: 4 }} barGap={7}>
                    <CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fill: "#718096", fontSize: 11 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                    <YAxis tickFormatter={(value) => `${value}%`} tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} width={42} />
                    <ReferenceLine y={0} stroke="#c4bda9" />
                    <Tooltip formatter={(value, name) => [formatChartPercent(value), name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Bar dataKey="revenueGrowth" name="Revenue growth" fill="#102a43" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="netIncomeGrowth" name="Net income growth" fill="#21845d" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {chartYears.length < 2 && <p className="revenue-chart-empty-note">Year-on-year growth will appear when at least two financial years are available.</p>}
            </article>
          </div>
          <div className="revenue-overview-grid revenue-insight-grid">
            <article className="revenue-dashboard-card revenue-waterfall-card">
              <h2>Where the money goes</h2>
              <p className="subheading">Revenue to net income bridge · {focusYear || "Select a financial year"}</p>
              {(() => {
                const year = focusYear;
                const revenueValue = year ? revenueTotals[year] || 0 : 0;
                const directCosts = year ? getNumber(expenditure["Recruitment Expenditure"]?.[year]) + getNumber(expenditure["Franchisee Expenditure"]?.[year]) + getNumber(expenditure["Job portal Expenditure"]?.[year]) + getNumber(salary["Recruitment Salary"]?.[year]) + getNumber(salary["Franchisee Salary"]?.[year]) : 0;
                const sharedCosts = year ? getNumber(expenditure["Other Expenditure"]?.[year]) + getNumber(expenditure.Depreciation?.[year]) + getNumber(salary["Director Salary"]?.[year]) + getNumber(salary["Key Executive Salary"]?.[year]) : 0;
                const tax = year ? getNumber(expenditure["Income Tax"]?.[year]) : 0;
                const interest = year ? interestReceivedTotals[year] || 0 : 0;
                const contribution = revenueValue - directCosts;
                const afterShared = contribution - sharedCosts;
                const afterTax = afterShared - tax;
                const net = year ? netIncome[year] || 0 : 0;
                const steps = [
                  { label: "Revenue", start: 0, end: revenueValue, value: revenueValue, kind: "total", color: "#102a43" },
                  { label: "Direct costs", start: revenueValue, end: contribution, value: -directCosts, kind: "cost", color: "#c9a227" },
                  { label: "Contribution", start: 0, end: contribution, value: contribution, kind: "subtotal", color: "#1d4568" },
                  { label: "Shared costs", start: contribution, end: afterShared, value: -sharedCosts, kind: "cost", color: "#c9a227" },
                  { label: "Income tax", start: afterShared, end: afterTax, value: -tax, kind: "tax", color: "#b64d43" },
                  { label: "Interest", start: afterTax, end: afterTax + interest, value: interest, kind: "interest", color: "#21845d" },
                  { label: "Net income", start: 0, end: net, value: net, kind: "total", color: "#102a43" },
                ].map((item) => ({ ...item, base: Math.min(item.start, item.end), increase: Math.max(0, item.end - item.start), decrease: Math.max(0, item.start - item.end) }));
                return (
                  <div className="revenue-chart-frame revenue-waterfall-frame">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={steps} margin={{ top: 12, right: 8, left: 0, bottom: 8 }}>
                        <CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" interval={0} angle={-17} textAnchor="end" height={52} tick={{ fill: "#718096", fontSize: 10 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                        <YAxis tickFormatter={(value) => formatCompact(value)} tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} width={55} />
                        <Tooltip formatter={(value, name, props) => [formatChartAmount(props?.payload?.value), props?.payload?.label || name]} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                        <ReferenceLine y={0} stroke="#c4bda9" />
                        <Bar dataKey="base" stackId="bridge" fill="transparent" isAnimationActive={false} />
                        <Bar dataKey="increase" stackId="bridge" name="Increase" isAnimationActive={false} radius={[4, 4, 0, 0]}>
                          {steps.map((item) => <Cell key={item.label} fill={item.color} />)}
                        </Bar>
                        <Bar dataKey="decrease" stackId="bridge" name="Decrease" isAnimationActive={false} radius={[4, 4, 0, 0]}>
                          {steps.map((item) => <Cell key={item.label} fill={item.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                );
              })()}
            </article>
            <article className="revenue-dashboard-card revenue-trend-card">
              <h2>What changed · five-year trend</h2>
              <p className="subheading">Revenue and net income across all available actual years</p>
              <div className="revenue-chart-frame revenue-chart-frame-tall">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartYears} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fill: "#718096", fontSize: 10 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                    <YAxis yAxisId="revenue" tickFormatter={(value) => formatCompact(value)} tick={{ fill: "#718096", fontSize: 9 }} axisLine={false} tickLine={false} width={52} />
                    <YAxis yAxisId="net" orientation="right" tickFormatter={(value) => formatCompact(value)} tick={{ fill: "#718096", fontSize: 9 }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip formatter={(value, name) => [formatChartAmount(value), name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Line yAxisId="revenue" type="monotone" dataKey="revenue" name="Revenue" stroke="#102a43" strokeWidth={3} dot={{ r: 3, fill: "#102a43" }} activeDot={{ r: 5 }} connectNulls />
                    <Line yAxisId="net" type="monotone" dataKey="netIncome" name="Net income" stroke="#c9a227" strokeWidth={3} dot={{ r: 3, fill: "#c9a227" }} activeDot={{ r: 5 }} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>
          <div className="revenue-overview-grid revenue-overview-secondary-grid">
            <article className="revenue-dashboard-card">
              <h2>Revenue by business line</h2>
              <p className="subheading">Recruitment, franchisee and job portal contribution</p>
              <div className="revenue-chart-frame revenue-chart-frame-medium">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartYears} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fill: "#718096", fontSize: 10 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                    <YAxis tickFormatter={(value) => formatCompact(value)} tick={{ fill: "#718096", fontSize: 9 }} axisLine={false} tickLine={false} width={52} />
                    <Tooltip formatter={(value, name) => [formatChartAmount(value), name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 10, paddingTop: 8 }} />
                    <Bar dataKey="recruitment" name="Recruitment" stackId="business" fill="#102a43" />
                    <Bar dataKey="franchisee" name="Franchisee" stackId="business" fill="#c9a227" />
                    <Bar dataKey="jobPortal" name="Job portal" stackId="business" fill="#8fa6bd" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="revenue-chart-legend"><span>Recruitment</span><span>Franchisee</span><span>Job portal</span></div>
            </article>
            <article className="revenue-dashboard-card">
              <h2>Net income margin</h2>
              <p className="subheading">Net income as a share of total revenue</p>
              <div className="revenue-chart-frame revenue-chart-frame-medium">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartYears} margin={{ top: 14, right: 12, left: 4, bottom: 4 }}>
                    <CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fill: "#718096", fontSize: 10 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                    <YAxis tickFormatter={(value) => `${value}%`} tick={{ fill: "#718096", fontSize: 9 }} axisLine={false} tickLine={false} width={42} />
                    <Tooltip formatter={(value) => [formatChartPercent(value), "Net income margin"]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                    <Line type="monotone" dataKey="netMargin" name="Net income margin" stroke="#21845d" strokeWidth={3} dot={{ r: 3, fill: "#21845d" }} activeDot={{ r: 5 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>
          <div className="revenue-overview-grid revenue-insight-grid">
            <article className="revenue-dashboard-card">
              <h2>Are costs under control?</h2>
              <p className="subheading">Latest selected year · costs as a share of revenue</p>
              {(() => {
                const year = focusYear;
                const base = year ? revenueTotals[year] || 0 : 0;
                const ratios = [
                  ["Salary", year ? salaryTotals[year] || 0 : 0, "#102a43"],
                  ["Direct + other expenditure", year ? expenditureTotals[year] || 0 : 0, "#c9a227"],
                ];
                const ratioData = ratios.map(([label, amount, color]) => ({ label, ratio: base > 0 ? (amount / base) * 100 : 0, color }));
                return <div className="revenue-chart-frame revenue-cost-chart-frame"><ResponsiveContainer width="100%" height="100%"><BarChart data={ratioData} layout="vertical" margin={{ top: 8, right: 18, left: 10, bottom: 8 }}><CartesianGrid stroke="#eee9dc" strokeDasharray="3 3" horizontal={false} /><XAxis type="number" domain={[0, "auto"]} tickFormatter={(value) => `${value}%`} tick={{ fill: "#718096", fontSize: 10 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} /><YAxis type="category" dataKey="label" width={130} tick={{ fill: "#526b86", fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [formatChartPercent(value), "Share of revenue"]} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} /><Bar dataKey="ratio" name="Share of revenue" radius={[0, 5, 5, 0]} maxBarSize={24}>{ratioData.map((item) => <Cell key={item.label} fill={item.color} />)}</Bar></BarChart></ResponsiveContainer></div>;
              })()}
            </article>
            <article className="revenue-dashboard-card">
              <h2>What needs attention?</h2>
              <p className="subheading">Checks generated from entered figures, not AI.</p>
              <ul className="revenue-findings-list">
                <li>{focusYear && revenueTotals[focusYear] > 0 ? `Revenue recorded for ${focusYear}: ₹${formatCompact(revenueTotals[focusYear])}.` : "Enter revenue figures to activate the financial insights."}</li>
                <li>{focusYear && netIncome[focusYear] < 0 ? "Net income is negative; review expenditure and salary totals." : "Review the cost ratios against the previous financial year before drawing conclusions."}</li>
                <li>Forecast values are estimates and remain separate from actual financial records.</li>
              </ul>
            </article>
          </div>
          <div className="revenue-data-check-strip">
            <strong>Data completeness</strong>
            <span>{financialYears.length} financial years loaded</span>
            <span>{checkRevenueFields().allFieldsFilled ? "Required Revenue, Expenditure and Salary fields complete" : "Some required Revenue, Expenditure or Salary fields are incomplete"}</span>
          </div>
          <div className="revenue-overview-footer"><span>Financial years are loaded dynamically from the existing Supabase revenue table.</span><button type="button" onClick={() => setActiveTab("data")}>Open Financial Data →</button></div>
        </section>
      )}

      {activeTab === "forecast" && (
        <section className="revenue-forecast-screen">
          <div className="revenue-forecast-notice"><strong>Forecast estimates only.</strong> The model uses the historical growth of each revenue line and historical cost-to-revenue ratios. Forecast values are not saved as actual financial records. No AI or ML is used.</div>
          <div className="revenue-scenario-controls"><span>Scenario</span>{["low", "base", "high"].map((scenario) => <button type="button" key={scenario} className={forecastScenario === scenario ? "active" : ""} onClick={() => setForecastScenario(scenario)}>{scenario[0].toUpperCase() + scenario.slice(1)}</button>)}</div>
          {(() => {
            const latestYear = financialYears[financialYears.length - 1];
            const latestStart = Number(String(latestYear || "").match(/\d{4}/)?.[0] || new Date().getFullYear());
            const scenarioAdjustment = forecastScenario === "low" ? -0.05 : forecastScenario === "high" ? 0.05 : 0;
            const lines = ["Recruitment Revenue", "Franchisee Revenue", "Job portal Revenue"];
            const historyGrowth = (row) => {
              const first = getNumber(revenue[row]?.[financialYears[0]]);
              const last = getNumber(revenue[row]?.[latestYear]);
              const steps = Math.max(1, financialYears.length - 1);
              if (first <= 0 || last < 0 || financialYears.length < 2) return 0;
              return Math.max(-0.5, Math.min(0.5, Math.pow(last / first, 1 / steps) - 1));
            };
            const baseGrowth = lines.map((row, index) => {
              const override = forecastGrowthOverrides[row];
              return override === undefined || override === "" ? historyGrowth(row) : Math.max(-0.5, Math.min(0.5, Number(override) / 100));
            });
            const latestRevenue = latestYear ? revenueTotals[latestYear] || 0 : 0;
            const latestInterest = latestYear ? interestReceivedTotals[latestYear] || 0 : 0;
            const latestCosts = latestYear ? (expenditureTotals[latestYear] || 0) + (salaryTotals[latestYear] || 0) : 0;
            const historicalCostRatio = latestRevenue > 0 ? latestCosts / latestRevenue : 0;
            const costRatio = forecastCostRatioOverride === "" ? historicalCostRatio : Math.max(0, Math.min(2, Number(forecastCostRatioOverride) / 100));
            const interestRatio = latestRevenue > 0 ? latestInterest / latestRevenue : 0;
            const latestNet = latestYear ? netIncome[latestYear] || 0 : 0;
            const projections = [1, 2].map((step) => {
              const forecastYearStart = latestStart + step;
              const year = `FY ${forecastYearStart}-${forecastYearStart + 1}`;
              const projectedLines = lines.map((row, index) => getNumber(revenue[row]?.[latestYear]) * Math.pow(1 + Math.max(-0.5, baseGrowth[index] + scenarioAdjustment), step));
              const projectedRevenue = projectedLines.reduce((sum, amount) => sum + amount, 0);
              const projectedCosts = projectedRevenue * costRatio;
              const projectedInterest = projectedRevenue * interestRatio;
              const projectedNet = projectedRevenue - projectedCosts + projectedInterest;
              return { year, projectedLines, projectedRevenue, projectedCosts, projectedInterest, projectedNet };
            });
            // ---- Outlook chart data: actuals, base-case forecast and low-to-high band ----
            const projectAt = (adjustment, step) => {
              const total = lines.reduce(
                (sum, row, index) =>
                  sum + getNumber(revenue[row]?.[latestYear]) * Math.pow(1 + Math.max(-0.5, baseGrowth[index] + adjustment), step),
                0
              );
              return { revenue: total, net: total - total * costRatio + total * interestRatio };
            };
            const shortRange = (label) => {
              const m = String(label).match(/(\d{4})-(\d{4})/);
              return m ? `${m[1].slice(2)}-${m[2].slice(2)}` : label;
            };
            const lastActualIndex = financialYears.length - 1;
            const outlookData = [
              ...financialYears.map((year, index) => ({
                label: shortRange(year),
                year,
                actualRevenue: revenueTotals[year] || 0,
                actualNet: netIncome[year] || 0,
                forecastRevenue: index === lastActualIndex ? revenueTotals[year] || 0 : null,
                forecastNet: index === lastActualIndex ? netIncome[year] || 0 : null,
                band: index === lastActualIndex ? [revenueTotals[year] || 0, revenueTotals[year] || 0] : null,
                isForecast: false,
              })),
              ...[1, 2].map((step, index) => {
                const base = projectAt(0, step);
                const low = projectAt(-0.05, step);
                const high = projectAt(0.05, step);
                return {
                  label: shortRange(projections[index].year),
                  year: projections[index].year,
                  actualRevenue: null,
                  actualNet: null,
                  forecastRevenue: base.revenue,
                  forecastNet: base.net,
                  band: [Math.min(low.revenue, high.revenue), Math.max(low.revenue, high.revenue)],
                  isForecast: true,
                };
              }),
            ];
            const outlookPeak = Math.max(
              1,
              ...outlookData.flatMap((d) => [d.actualRevenue, d.forecastRevenue, d.actualNet, d.forecastNet, d.band?.[1]].filter((v) => typeof v === "number"))
            );
            const tickSteps = [1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8, 2e8, 5e8];
            const tickStep = tickSteps.find((step) => outlookPeak / step <= 5) || tickSteps[tickSteps.length - 1];
            const outlookMax = Math.ceil(outlookPeak / tickStep) * tickStep;
            const outlookTicks = Array.from({ length: Math.round(outlookMax / tickStep) + 1 }, (_, i) => i * tickStep);
            const formatAxisAmount = (value) => {
              const amount = Number(value || 0);
              if (amount === 0) return "₹0";
              if (Math.abs(amount) >= 10000000) return `₹${(amount / 10000000).toFixed(1)} Cr`;
              if (Math.abs(amount) >= 100000) return `₹${(amount / 100000).toFixed(1)} L`;
              return `₹${amount.toLocaleString("en-IN")}`;
            };
            const numberWords = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
            const actualYearsWord = numberWords[financialYears.length] || String(financialYears.length);
            const hollowDot = (color) => (props) =>
              props.payload?.isForecast && typeof props.cy === "number" ? (
                <circle key={`d-${props.index}`} cx={props.cx} cy={props.cy} r={4.5} fill="#fffdf7" stroke={color} strokeWidth={2} />
              ) : (
                <g key={`d-${props.index}`} />
              );
            return <>
              <div className="revenue-forecast-grid">{projections.map((item) => <article className="revenue-dashboard-card" key={item.year}><span className="revenue-modal-eyebrow">ESTIMATE · {forecastScenario.toUpperCase()} CASE</span><h2>{item.year}</h2><div className="revenue-forecast-metric"><small>Estimated revenue</small><strong>₹{formatCompact(item.projectedRevenue)}</strong></div><div className="revenue-forecast-metric"><small>Estimated net income</small><strong>₹{formatCompact(item.projectedNet)}</strong></div><p>Calculated from each business line's historical CAGR and the latest actual cost and interest ratios.</p></article>)}</div>
              <div className="revenue-forecast-lower-grid">
                <article className="revenue-dashboard-card revenue-chart-card revenue-outlook-card">
                  <span className="revenue-outlook-eyebrow">OUTLOOK</span>
                  <h2>{actualYearsWord} years actual, two years forecast</h2>
                  <p className="subheading">Solid line is entered data; dashed line is the base case.</p>
                  <div className="revenue-chart-frame revenue-outlook-frame">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={outlookData} margin={{ top: 6, right: 12, left: 0, bottom: 4 }}>
                        <CartesianGrid stroke="#eee9dc" vertical={false} />
                        {financialYears.length > 0 && (
                          <ReferenceArea
                            x1={outlookData[lastActualIndex].label}
                            x2={outlookData[outlookData.length - 1].label}
                            fill="#fbf3dc"
                            fillOpacity={1}
                            stroke="none"
                            ifOverflow="visible"
                            label={{ value: "Forecast (estimate)", position: "insideTop", fill: "#8b6a20", fontSize: 11, fontWeight: 700 }}
                          />
                        )}
                        <XAxis dataKey="label" scale="point" padding={{ left: 16, right: 16 }} tick={{ fill: "#718096", fontSize: 11 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                        <YAxis domain={[0, outlookMax]} ticks={outlookTicks} tickFormatter={formatAxisAmount} tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} width={62} />
                        <Tooltip formatter={(value, name) => [formatChartAmount(value), name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                        <Area type="linear" dataKey="band" stroke="none" fill="#6b7280" fillOpacity={0.28} tooltipType="none" isAnimationActive={false} connectNulls />
                        <Line type="linear" dataKey="actualRevenue" name="Revenue" stroke="#102a43" strokeWidth={2.5} dot={{ r: 3.5, fill: "#102a43", strokeWidth: 0 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
                        <Line type="linear" dataKey="forecastRevenue" name="Revenue (forecast)" stroke="#102a43" strokeWidth={2.5} strokeDasharray="6 5" dot={hollowDot("#102a43")} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
                        <Line type="linear" dataKey="actualNet" name="Net income" stroke="#c9a227" strokeWidth={2.5} dot={{ r: 3.5, fill: "#c9a227", strokeWidth: 0 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
                        <Line type="linear" dataKey="forecastNet" name="Net income (forecast)" stroke="#c9a227" strokeWidth={2.5} strokeDasharray="6 5" dot={hollowDot("#c9a227")} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="revenue-outlook-legend">
                    <span><i style={{ background: "#102a43" }} />Revenue</span>
                    <span><i style={{ background: "#c9a227" }} />Net Income</span>
                    <em>Dashed line = base case · shaded = low to high</em>
                  </div>
                </article>
                <article className="revenue-dashboard-card"><h2>Forecast assumptions</h2><p className="subheading">Derived from the actual figures entered in the Revenue module.</p><div className="revenue-assumption-table"><div><b>Editable assumption</b><b>Annual rate</b></div>{lines.map((row, index) => <label className="revenue-assumption-input-row" key={row}><span>{row.replace(" Revenue", "")} growth (historical CAGR default)</span><input type="number" min="-50" max="50" step="0.5" value={forecastGrowthOverrides[row] ?? (baseGrowth[index] * 100).toFixed(1)} onChange={(event) => setForecastGrowthOverrides((previous) => ({...previous, [row]: event.target.value}))} /></label>)}<label className="revenue-assumption-input-row"><span>Expenditure + salary / revenue</span><input type="number" min="0" max="200" step="0.5" value={forecastCostRatioOverride === "" ? (historicalCostRatio * 100).toFixed(1) : forecastCostRatioOverride} onChange={(event) => setForecastCostRatioOverride(event.target.value)} /></label><div><span>Scenario adjustment</span><strong>{scenarioAdjustment >= 0 ? "+" : ""}{(scenarioAdjustment * 100).toFixed(0)} percentage points</strong></div><div><span>Interest / revenue</span><strong>{(interestRatio * 100).toFixed(1)}%</strong></div><div><span>Latest actual net income</span><strong>₹{formatCompact(latestNet)}</strong></div><div><span>Forecast horizon</span><strong>2 years</strong></div><p>Defaults come from historical CAGR and latest actual cost ratios. Change an assumption to test a different scenario.</p></div></article>
              </div>
              <article className="revenue-dashboard-card revenue-forecast-table-card"><h2>Forecast by business line</h2><div className="revenue-table-wrapper"><table className="revenue-table"><thead><tr><th>Business line</th>{projections.map((item) => <th key={item.year}>{item.year}</th>)}</tr></thead><tbody>{lines.map((row, index) => <tr key={row}><td>{row}</td>{projections.map((item) => <td key={item.year}>₹{formatCompact(item.projectedLines[index])}</td>)}</tr>)}<tr className="total-row"><td>Total projected revenue</td>{projections.map((item) => <td key={item.year}>₹{formatCompact(item.projectedRevenue)}</td>)}</tr></tbody></table></div></article>
            </>;
          })()}
        </section>
      )}

      {activeTab === "data" && <>
      <div className="revenue-data-toolbar">
        <div><strong>Financial years</strong><small>Choose one year or view all years together.</small></div>
        <select aria-label="Financial year filter" value={dataYearFilter} onChange={(event) => setDataYearFilter(event.target.value)}>
          <option value="all">All years</option>
          {displayYears.map((year) => <option key={year} value={year}>{year}</option>)}
        </select>
      </div>
      {/* REVENUE */}
      <div className="revenue-section">
        <div className="revenue-section-header">
          <h2>Revenue</h2>
        </div>

        <div className="revenue-table-wrapper">
          <table className="revenue-table">
            <thead>{renderYearHeaders("Revenue Type")}</thead>

            <tbody>
              {renderInputRows(
                revenueRows,
                revenue,
                handleRevenueChange
              )}

              <tr className="total-row">
                <td>Total Revenue</td>
                {displayYears.map((year) => (
                  <td key={year}>
                    {formatNumber(revenueTotals[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* EXPENDITURE */}
      <div className="revenue-section">
        <div className="revenue-section-header">
          <h2>Expenditure</h2>
        </div>

        <div className="revenue-table-wrapper">
          <table className="revenue-table">
            <thead>{renderYearHeaders("Expenditure Type")}</thead>

            <tbody>
              {renderInputRows(
                expenditureRows,
                expenditure,
                handleExpenditureChange
              )}

              <tr className="total-row">
                <td>Total Expenditure</td>
                {displayYears.map((year) => (
                  <td key={year}>
                    {formatNumber(expenditureTotals[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SALARY */}
      <div className="revenue-section">
        <div className="revenue-section-header">
          <h2>Salary</h2>
        </div>

        <div className="revenue-table-wrapper">
          <table className="revenue-table">
            <thead>{renderYearHeaders("Salary Type")}</thead>

            <tbody>
              {renderInputRows(
                salaryRows,
                salary,
                handleSalaryChange
              )}

              <tr className="total-row">
                <td>Total Salary</td>
                {displayYears.map((year) => (
                  <td key={year}>
                    {formatNumber(salaryTotals[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* INTEREST RECEIVED */}
      <div className="revenue-section">
        <div className="revenue-section-header">
          <h2>Interest Received</h2>
        </div>

        <div className="revenue-table-wrapper">
          <table className="revenue-table">
            <thead>{renderYearHeaders("Interest Type")}</thead>

            <tbody>
              {renderInputRows(
                interestRows,
                interestReceived,
                handleInterestReceivedChange
              )}

              <tr className="total-row">
                <td>Total Interest Received</td>
                {displayYears.map((year) => (
                  <td key={year}>
                    {formatNumber(interestReceivedTotals[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* FINAL REVENUE */}
      <div className="revenue-section">
        <div className="revenue-section-header">
          <h2>Final Revenue</h2>
        </div>

        <div className="revenue-table-wrapper">
          <table className="revenue-table">
            <thead>{renderYearHeaders("Revenue Type")}</thead>

            <tbody>
              {renderCalculatedRow(
                "Recruitment",
                finalRevenue.Recruitment
              )}

              {renderCalculatedRow(
                "Franchisee",
                finalRevenue.Franchisee
              )}

              {renderCalculatedRow(
                "Job portal",
                finalRevenue["Job portal"]
              )}

              {renderCalculatedRow(
                "Interest Received",
                finalRevenue["Interest Received"]
              )}

              <tr className="total-row">
                <td>Total Final Revenue</td>
                {displayYears.map((year) => (
                  <td key={year}>
                    {formatNumber(finalRevenue.Total[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* OVERALL REVENUE */}
      <div className="revenue-section overall-revenue-section">
        <div className="revenue-section-header">
          <h2>Overall Revenue</h2>
        </div>

        <div className="overall-revenue-table-wrapper">
          <table className="overall-revenue-table">
            <thead>{renderYearHeaders("")}</thead>

            <tbody>
              {renderCalculatedRow("Overall Revenue", overallRevenue)}

              <tr className="net-income-row">
                <td>Net Income</td>
                {displayYears.map((year) => (
                  <td key={year}>
                    {formatNumber(netIncome[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* NET INCOME BREAKDOWN */}
      <div className="revenue-section net-income-breakdown-section">
        <div className="revenue-section-header">
          <h2>Net Income Breakdown</h2>
        </div>

        <div className="overall-revenue-table-wrapper">
          <table className="overall-revenue-table net-income-breakdown-table">
            <thead>{renderYearHeaders("")}</thead>

            <tbody>
              <tr>
                <td>TDS</td>

                {displayYears.map((year) => (
                  <td key={year}>
                    <AmountInput
                      value={tds?.[year] ?? ""}
                      disabled={isSaved || isLoading || isSaving}
                      onChange={(value) => handleTdsChange(year, value)}
                    />
                  </td>
                ))}
              </tr>

              {breakdownRows.map((row) => (
                <tr key={row}>
                  <td>{row}</td>

                  {displayYears.map((year) => (
                    <td key={year}>
                      <AmountInput
                        value={
                          netIncomeBreakdown?.[row]?.[year] ?? ""
                        }
                        disabled={isSaved || isLoading || isSaving}
                        onChange={(value) =>
                          handleBreakdownChange(row, year, value)
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}

              <tr className="net-income-row">
                <td>Net Amount</td>

                {displayYears.map((year) => (
                  <td
                    key={year}
                    className="calculated-breakdown-value"
                  >
                    {formatNumber(netAmount[year])}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      </>}

      {/* SAVE RESULT POPUP */}
      {savePopup.visible && (
        <div
          className="revenue-popup-overlay"
          onClick={closeSavePopup}
        >
          <div
            className="revenue-popup"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="revenue-popup-title"
            aria-describedby="revenue-popup-message"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className={`revenue-popup-icon ${
                savePopup.success ? "success" : "error"
              }`}
              aria-hidden="true"
            >
              {savePopup.success ? "✓" : "!"}
            </div>

            <h3
              id="revenue-popup-title"
              className={savePopup.success ? "success" : "error"}
            >
              {savePopup.title}
            </h3>

            <p id="revenue-popup-message">
              {savePopup.message}
            </p>

            <button
              type="button"
              className={`revenue-popup-button ${
                savePopup.success ? "success" : "error"
              }`}
              autoFocus
              onClick={closeSavePopup}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Revenue;
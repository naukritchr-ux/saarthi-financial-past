import React, { useEffect, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MdDescription, MdGridView, MdNorthEast, MdTableRows } from "react-icons/md";
import "./revenue.css";
import "./revenueDashboard.css";
import RevenueReport from "./RevenueReport";
import AllYearsRevenueReport from "./AllYearsRevenueReport";
import ExtraCharts from "./ExtraCharts";
import CompareYears from "./CompareYears";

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

function EntryRow({ label, value, onChange }) {
  return (
    <label className="rvd-ef-row">
      <span>{label}</span>
      <div className="rvd-ef-input">
        <i>₹</i>
        <AmountInput value={value} onChange={onChange} />
      </div>
    </label>
  );
}

function EntryGroup({ title, tag, total, totalLabel, dark, children }) {
  return (
    <section className="rvd-ef-group">
      <header>
        <h3>{title}</h3>
        {tag && <em>{tag}</em>}
      </header>
      <div>{children}</div>
      <footer className={`rvd-ef-total ${dark ? "dark" : ""}`}>
        <span>{totalLabel}</span>
        <b>{total}</b>
      </footer>
    </section>
  );
}

function CalcRow({ label, value }) {
  return (
    <div className="rvd-ef-row calc">
      <span>{label}</span>
      <b className={value < 0 ? "neg" : ""}>{value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b>
    </div>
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
   OVERVIEW DASHBOARD HELPERS
========================================================= */

function ovShortFy(year) {
  return String(year).replace(/(\d{4})-(\d{2})(\d{2})/, "$1-$3");
}

function ovFmt(value) {
  const amount = Number(value || 0);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
}

function ovFull(value) {
  const amount = Number(value || 0);
  return `${amount < 0 ? "-" : ""}₹${Math.round(Math.abs(amount)).toLocaleString("en-IN")}`;
}

function ovPct(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

function ovAxis(value) {
  if (value === 0) return "₹0";
  return `₹${Number((value / 10000000).toFixed(1))} Cr`;
}

function OvNetLabel({ x, y, value }) {
  if (typeof x !== "number" || typeof y !== "number" || value === undefined || value === null) return null;
  const text = ovFmt(value).replace(/^-/, "-");
  const negative = value < 0;
  const width = text.length * 5.6 + 12;
  const top = negative ? y + 8 : y - 22;
  return (
    <g>
      <rect x={x - width / 2} y={top} width={width} height={16} rx={4} fill="#fff" stroke={negative ? "#b64d43" : "#2f7d5b"} strokeWidth={1} />
      <text x={x} y={top + 11.5} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={negative ? "#b64d43" : "#12263f"}>{text}</text>
    </g>
  );
}

/* =========================================================
   REVENUE COMPONENT
========================================================= */

function Revenue() {
  const [financialYears, setFinancialYears] = useState([]);
  const [showAddYear, setShowAddYear] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [overviewYear, setOverviewYear] = useState("all");
  const [forecastScenario, setForecastScenario] = useState("base");
  const [reportYear, setReportYear] = useState("");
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

  const [lockedYears, setLockedYears] = useState([]);
  const isSaved = financialYears.length > 0 && financialYears.every((year) => lockedYears.includes(year));
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [isDirty, setIsDirty] = useState(false);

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
            setLockedYears(result.lockedYears || []);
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

        if (isMounted) {
          setFinancialYears(result.years || []);
          setSelectedFinancialYear((result.years || []).slice(-1)[0] || "");
          setRevenue(loadedRevenue);
          setExpenditure(loadedExpenditure);
          setSalary(loadedSalary);
          setInterestReceived(loadedInterestReceived);
          setTds(loadedTds);
          setNetIncomeBreakdown(loadedBreakdown);
          setLockedYears(result.lockedYears || []);
        }
      } catch (error) {
        console.error("Failed to load shared Revenue data:", error);
        if (isMounted) setLoadError(error.message || "Unable to load Revenue data.");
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
      setLockedYears(result.lockedYears || []);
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
    if (lockedYears.includes(year) || isLoading || isSaving) return;

    setIsDirty(true);
    setRevenue((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleExpenditureChange(row, year, value) {
    if (lockedYears.includes(year) || isLoading || isSaving) return;

    setIsDirty(true);
    setExpenditure((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleSalaryChange(row, year, value) {
    if (lockedYears.includes(year) || isLoading || isSaving) return;

    setIsDirty(true);
    setSalary((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleInterestReceivedChange(row, year, value) {
    if (lockedYears.includes(year) || isLoading || isSaving) return;

    setIsDirty(true);
    setInterestReceived((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function handleTdsChange(year, value) {
    if (lockedYears.includes(year) || isLoading || isSaving) return;

    setIsDirty(true);
    setTds((previous) => ({
      ...previous,
      [year]: value,
    }));
  }

  function handleBreakdownChange(row, year, value) {
    if (lockedYears.includes(year) || isLoading || isSaving) return;

    setIsDirty(true);
    setNetIncomeBreakdown((previous) => ({
      ...previous,
      [row]: {
        ...previous[row],
        [year]: value,
      },
    }));
  }

  function checkRevenueFields() {
    const openYears = financialYears.filter((year) => !lockedYears.includes(year));
    return checkAllRequiredFields(revenue, expenditure, salary, openYears);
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

    if (loadError || financialYears.length === 0) {
      showSavePopup({
        success: false,
        title: "Nothing to Save",
        message: "Revenue data is not loaded. Refresh the page and try again.",
      });
      return;
    }

    if (isSaved) {
      showSavePopup({
        success: false,
        title: "Nothing to Save",
        message: "All years are locked. Press Edit to change one.",
      });
      return;
    }

    const { allFieldsFilled } = checkRevenueFields();

    if (!allFieldsFilled) {
      showSavePopup({
        success: false,
        title: "Required Fields Missing",
        message:
          "Please fill all required Revenue, Expenditure and Salary fields for every unlocked year before saving.",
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

      setLockedYears(result.lockedYears || []);
      setIsDirty(false);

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

  async function handleDeleteYear(year) {
    if (!window.confirm(`Delete ${year} and all its figures? This cannot be undone.`)) return;
    try {
      const response = await fetch(`${REVENUE_API_URL}/years/${encodeURIComponent(year)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to delete.");
      setFinancialYears((previous) => previous.filter((item) => item !== year));
      setLockedYears((previous) => previous.filter((item) => item !== year));
      setDataYearFilter("all");
    } catch (error) {
      showSavePopup({ success: false, title: "Unable to Delete", message: error.message });
    }
  }

  // Unlocks the years on screen. Choose one year first to unlock only that year.
  async function handleEdit() {
    if (isLoading || isSaving) return;
    try {
      const response = await fetch(`${REVENUE_API_URL}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ years: displayYears }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to unlock.");
      setLockedYears(result.lockedYears || []);
    } catch (error) {
      showSavePopup({ success: false, title: "Unable to Edit", message: error.message });
    }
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
    if (isDirty) {
      showSavePopup({
        success: false,
        title: "Unsaved Changes",
        message: "Save your edits before adding a financial year.",
      });
      return;
    }
    setNewYear("");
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
              disabled={lockedYears.includes(year) || isLoading || isSaving}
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

  /* =======================================================
     OVERVIEW DASHBOARD DATA
  ======================================================= */

  function buildOverview() {
    const all = financialYears.map((year, index) => {
      const rev = revenueTotals[year] || 0;
      const exp = expenditureTotals[year] || 0;
      const sal = salaryTotals[year] || 0;
      const int = interestReceivedTotals[year] || 0;
      const net = netIncome[year] || 0;
      const prevRev = index > 0 ? revenueTotals[financialYears[index - 1]] || 0 : 0;
      return {
        year,
        index,
        plain: year.replace(/^FY\s*/i, ""),
        short: ovShortFy(year),
        rev, exp, sal, int, net,
        costs: exp + sal,
        margin: rev + int > 0 ? (net / (rev + int)) * 100 : null,
        growth: prevRev > 0 ? ((rev - prevRev) / prevRev) * 100 : null,
      };
    });

    const rows = overviewYear === "all" ? all : all.filter((r) => r.year === overviewYear);
    const sum = (key) => rows.reduce((total, r) => total + r[key], 0);
    const tot = { rev: sum("rev"), exp: sum("exp"), sal: sum("sal"), int: sum("int"), net: sum("net") };
    tot.margin = tot.rev + tot.int > 0 ? (tot.net / (tot.rev + tot.int)) * 100 : null;

    const latest = rows[rows.length - 1];
    const prev = latest && latest.index > 0 ? all[latest.index - 1] : null;
    const delta = (key) => (prev && prev[key] > 0 ? ((latest[key] - prev[key]) / prev[key]) * 100 : null);
    const deltaText = (value, costMetric) => {
      if (value === null) return { text: latest ? latest.year : "—", tone: "" };
      const good = costMetric ? value <= 0 : value >= 0;
      return {
        text: `${value >= 0 ? "▲" : "▼"} ${Math.abs(value).toFixed(1)}% ${overviewYear === "all" ? "in latest year" : `vs ${prev.year}`}`,
        tone: good ? "up" : "down",
      };
    };

    const dRev = deltaText(delta("rev"), false);
    const dExp = deltaText(delta("exp"), true);
    const dSal = deltaText(delta("sal"), true);

    const kpis = [
      { label: "TOTAL REVENUE", icon: "₹", value: ovFmt(tot.rev), sub: dRev.text, tone: dRev.tone },
      { label: "TOTAL EXPENDITURE", icon: "↓", value: ovFmt(tot.exp), sub: dExp.text, tone: dExp.tone },
      { label: "TOTAL SALARY", icon: "≡", value: ovFmt(tot.sal), sub: dSal.text, tone: dSal.tone },
      { label: "NET INCOME (AFTER TAX)", icon: "↑", value: ovFmt(tot.net), sub: latest ? `${ovFmt(latest.net)} in ${overviewYear === "all" ? "latest year" : latest.year}` : "—", dark: true },
    ];

    // CAGR over the selected range (needs at least two years)
    let cagr = null;
    if (rows.length >= 2 && rows[0].rev > 0) {
      cagr = (Math.pow(rows[rows.length - 1].rev / rows[0].rev, 1 / (rows.length - 1)) - 1) * 100;
    }
    const best = rows.reduce((top, r) => (top === null || r.net > top.net ? r : top), null);
    const lossRows = rows.filter((r) => r.net < 0);

    const kpis2 = [
      { label: "REVENUE CAGR", icon: "%", value: cagr === null ? "—" : ovPct(cagr), sub: rows.length >= 2 ? `${ovShortFy(rows[0].year)} to ${ovShortFy(rows[rows.length - 1].year)}` : "Needs two or more years" },
      { label: "BEST YEAR", icon: "★", value: best ? best.plain : "—", sub: best ? `Net income ${ovFmt(best.net)}` : "—" },
      { label: "NET MARGIN", icon: "÷", value: tot.margin === null ? "—" : ovPct(tot.margin), sub: tot.margin === null ? "—" : tot.margin >= 0 ? `₹${Math.round(tot.margin)} kept from every ₹100` : `₹${Math.abs(Math.round(tot.margin))} lost on every ₹100` },
      { label: "LOSS YEARS", icon: "!", value: String(lossRows.length), alert: lossRows.length > 0, sub: lossRows.length ? lossRows.map((r) => `${r.year} · ${ovFmt(r.net)}`).join(", ") : "No loss years" },
    ];

    // Business lines
    const lineDefs = [
      { name: "Recruitment", color: "#12263f", rev: "Recruitment Revenue", exp: "Recruitment Expenditure", sal: "Recruitment Salary" },
      { name: "Franchisee", color: "#c9a227", rev: "Franchisee Revenue", exp: "Franchisee Expenditure", sal: "Franchisee Salary" },
      { name: "Job portal", color: "#8fa6bd", rev: "Job portal Revenue", exp: "Job portal Expenditure", sal: null },
    ];
    const lineRevenue = lineDefs.map((def) => rows.reduce((total, r) => total + getNumber(revenue[def.rev]?.[r.year]), 0));
    const lineTotal = lineRevenue.reduce((a, b) => a + b, 0);
    // Salary is treated as fixed, direct expenditure as rising with revenue.
    const breakEvenFor = (def, rev) => {
      if (!def.sal) return "No salary recorded";
      const direct = rows.reduce((total, r) => total + getNumber(expenditure[def.exp]?.[r.year]), 0);
      const fixed = rows.reduce((total, r) => total + getNumber(salary[def.sal]?.[r.year]), 0);
      if (rev <= 0) return "—";
      return direct >= rev ? "Not reachable" : fixed / (1 - direct / rev);
    };
    const lines = lineDefs.map((def, i) => {
      const rev = lineRevenue[i];
      const cost = rows.reduce((total, r) => total + getNumber(expenditure[def.exp]?.[r.year]) + (def.sal ? getNumber(salary[def.sal]?.[r.year]) : 0), 0);
      return { name: def.name, color: def.color, rev, share: lineTotal > 0 ? (rev / lineTotal) * 100 : 0, contribution: rev - cost, breakEven: breakEvenFor(def, rev) };
    });

    // Needs-attention checks
    const issues = [];
    rows.forEach((r) => {
      const p = r.index > 0 ? all[r.index - 1] : null;
      if (r.net < 0) {
        issues.push({ sev: 0, year: r.year, item: "Net income", amount: ovFmt(r.net), compared: p ? `${ovFmt(p.net)} in ${p.year.replace(/^FY\s*/i, "FY ")}` : "—", status: "LOSS", tone: "bad" });
      }
      // Expenditure jumping by more than 25% over the previous year needs a second look.
      if (p && p.exp > 0) {
        const change = ((r.exp - p.exp) / p.exp) * 100;
        if (change > 25) issues.push({ sev: 1, year: r.year, item: "Total expenditure", amount: ovFmt(r.exp), compared: `▲ ${change.toFixed(1)}% vs ${p.year.replace(/^FY\s*/i, "FY ")}`, status: "REVIEW", tone: "warn" });
      }
      [
        ["Director vs Director Salary", getNumber(netIncomeBreakdown?.Director?.[r.year]), getNumber(salary["Director Salary"]?.[r.year])],
        ["Lead Generation vs Other Exp.", getNumber(netIncomeBreakdown?.["Lead Generation"]?.[r.year]), getNumber(expenditure["Other Expenditure"]?.[r.year])],
      ].forEach(([item, a, b]) => {
        if (a > 0 && Math.abs(a - b) >= 1) {
          issues.push({ sev: 2, year: r.year, item, amount: `${ovFmt(a)} vs ${ovFmt(b)}`, compared: `Difference ${ovFmt(Math.abs(a - b))}`, status: "MISMATCH", tone: "warn" });
        }
      });
    });
    issues.sort((a, b) => a.sev - b.sev || a.year.localeCompare(b.year));

    // Gauge (0% to 30% scale)
    const frac = tot.margin === null ? 0 : Math.max(0, Math.min(1, tot.margin / 30));
    const angle = Math.PI * (1 - frac);
    const gx = 100 + 80 * Math.cos(angle);
    const gy = 100 - 80 * Math.sin(angle);
    const gauge = { frac, path: `M 20 100 A 80 80 0 0 1 ${gx.toFixed(2)} ${gy.toFixed(2)}` };

    const ratioOf = (value) => (tot.rev > 0 ? (value / tot.rev) * 100 : 0);
    const ratios = [
      { label: "Expenditure / revenue", value: ratioOf(tot.exp), color: "#c9a227" },
      { label: "Salary / revenue", value: ratioOf(tot.sal), color: "#12263f" },
      { label: "Interest / revenue", value: ratioOf(tot.int), color: "#2f7d5b" },
    ];

    return {
      all, rows, tot, kpis, kpis2, cagr, lines, lossRows, gauge, ratios,
      attention: issues.slice(0, 6),
      periodLabel: all.length ? `${ovShortFy(all[0].year)} to ${ovShortFy(all[all.length - 1].year)}` : "—",
      asOf: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    };
  }

  const ov = buildOverview();

  return (
    <div className="revenue-page">
      {/* ============ DASHBOARD BANNER ============ */}
      <header className="rvd-banner">
        <div className="rvd-banner-top">
          <div>
            <h1>Revenue Dashboard</h1>
            <p>Track revenue, costs and net income across every financial year.</p>
          </div>
          <div className="rvd-banner-actions">
            <button type="button" className="rvd-btn rvd-btn-ghost" onClick={openAddEntry} disabled={isLoading || isSaving}>+ Add entry</button>
            <button type="button" className="rvd-btn rvd-btn-ghost" onClick={() => setActiveTab("compare")} disabled={isLoading || isSaving}>Compare two years</button>
            {activeTab === "data" && <>
              <button type="button" className="rvd-btn rvd-btn-ghost" onClick={handleEdit} disabled={isLoading || isSaving}>Edit</button>
              <button type="button" className="rvd-btn rvd-btn-gold" onClick={handleSave} disabled={isLoading || isSaving}>{isSaving ? "Saving..." : "Save"}</button>
            </>}
          </div>
        </div>
        <div className="rvd-banner-meta">
          <span>Company <b>Talent Corner HR Services Pvt. Ltd.</b></span>
          <span>Period <b>{ov.periodLabel}</b></span>
          <span>Financial years <b>{financialYears.length}</b></span>
          <span>Status <b>{isLoading ? "Loading..." : isSaved ? "Saved \u00b7 Locked" : "Editing"}</b></span>
          <span>As of <b>{ov.asOf}</b></span>
        </div>
      </header>

      {showAddYear && (() => {
        /* Same formulas as the Revenue data tables */
        const n = getNumber;
        const sumRows = (rows, values) => rows.reduce((total, row) => total + n(values?.[row]), 0);
        const e = newEntryData;
        const totRevenue = sumRows(revenueRows, e.revenue);
        const totExpenditure = sumRows(expenditureRows, e.expenditure);
        const totSalary = sumRows(salaryRows, e.salary);
        const totInterest = n(e.interestReceived);
        const finalRecruitment = n(e.revenue["Recruitment Revenue"]) - n(e.expenditure["Recruitment Expenditure"]) - n(e.salary["Recruitment Salary"]);
        const finalFranchisee = n(e.revenue["Franchisee Revenue"]) - n(e.expenditure["Franchisee Expenditure"]) - n(e.salary["Franchisee Salary"]);
        const finalJobPortal = n(e.revenue["Job portal Revenue"]) - n(e.expenditure["Job portal Expenditure"]);
        const totalFinalRevenue = finalRecruitment + finalFranchisee + finalJobPortal + totInterest
          - n(e.expenditure["Other Expenditure"]) - n(e.expenditure["Depreciation"]) - n(e.expenditure["Income Tax"])
          - n(e.salary["Director Salary"]) - n(e.salary["Key Executive Salary"]);
        const breakdownNet = n(e.tds) + sumRows(breakdownRows, e.netIncomeBreakdown);
        const fmt = formatNumber;
        const lastYear = financialYears[financialYears.length - 1] || "the latest available year";
        const lastStart = Number(String(financialYears[financialYears.length - 1] || "").match(/\d{4}/)?.[0] || new Date().getFullYear());
        const yearPlaceholder = `FY ${lastStart + 1}-${lastStart + 2}`;
        return (
        <div className="revenue-drawer-overlay" onClick={() => !isAddingYear && setShowAddYear(false)}>
          <form className="rvd-ef" onSubmit={handleAddFinancialYear} onClick={(event) => event.stopPropagation()}>
            <header className="rvd-ef-head">
              <div>
                <span className="rvd-ef-eyebrow">NEW ENTRY</span>
                <h2>Add financial year</h2>
              </div>
              <div className="rvd-ef-year">
                <label htmlFor="new-financial-year">Financial year</label>
                <input id="new-financial-year" value={newYear} onChange={(event) => setNewYear(event.target.value)} placeholder={yearPlaceholder} pattern="FY\s*[0-9]{4}-[0-9]{4}" required />
                <small>Follows {lastYear}</small>
              </div>
              <button type="button" className="rvd-ef-close" onClick={() => setShowAddYear(false)} aria-label="Close">×</button>
            </header>

            <div className="rvd-ef-main">
              <div className="rvd-ef-left">
                <EntryGroup title="Revenue" tag="Required" totalLabel="Total Revenue" total={fmt(totRevenue)}>
                  {revenueRows.map((row) => <EntryRow key={row} label={row} value={e.revenue[row]} onChange={(value) => updateNewEntry("revenue", row, value)} />)}
                </EntryGroup>
                <EntryGroup title="Expenditure" tag="Required" totalLabel="Total Expenditure" total={fmt(totExpenditure)}>
                  {expenditureRows.map((row) => <EntryRow key={row} label={row} value={e.expenditure[row]} onChange={(value) => updateNewEntry("expenditure", row, value)} />)}
                </EntryGroup>
                <EntryGroup title="Salary" tag="Required" totalLabel="Total Salary" total={fmt(totSalary)}>
                  {salaryRows.map((row) => <EntryRow key={row} label={row} value={e.salary[row]} onChange={(value) => updateNewEntry("salary", row, value)} />)}
                </EntryGroup>
                <EntryGroup title="Interest Received" tag="Optional" totalLabel="Total Interest Received" total={fmt(totInterest)}>
                  <EntryRow label="Interest Received" value={e.interestReceived} onChange={(value) => updateNewEntry("interestReceived", "", value)} />
                </EntryGroup>
                <EntryGroup title="Final Revenue" tag="Calculated" totalLabel="Total Final Revenue" total={fmt(totalFinalRevenue)}>
                  <CalcRow label="Recruitment" value={finalRecruitment} />
                  <CalcRow label="Franchisee" value={finalFranchisee} />
                  <CalcRow label="Job portal" value={finalJobPortal} />
                  <CalcRow label="Interest Received" value={totInterest} />
                </EntryGroup>
                <EntryGroup title="Overall Revenue" tag="Calculated" totalLabel="Net Income" total={fmt(totalFinalRevenue)} dark>
                  <CalcRow label="Overall Revenue" value={totalFinalRevenue} />
                </EntryGroup>
                <EntryGroup title="Net Income Breakdown" tag="Optional" totalLabel="Net Amount" total={fmt(breakdownNet)}>
                  <EntryRow label="TDS" value={e.tds} onChange={(value) => updateNewEntry("tds", "", value)} />
                  {breakdownRows.map((row) => <EntryRow key={row} label={row} value={e.netIncomeBreakdown[row]} onChange={(value) => updateNewEntry("netIncomeBreakdown", row, value)} />)}
                </EntryGroup>
              </div>

            </div>

            <footer className="rvd-ef-footer">
              <small>Amounts in rupees · Existing financial years are not changed.</small>
              <div>
                <button type="button" className="rvd-entry-btn ghost" onClick={() => setShowAddYear(false)} disabled={isAddingYear}>Cancel</button>
                <button type="submit" className="rvd-entry-btn gold" disabled={isAddingYear}>{isAddingYear ? "Adding..." : "Save year"}</button>
              </div>
            </footer>
          </form>
        </div>
        );
      })()}

      <div className="rvd-shell">
        <aside className="rvd-rail" aria-label="Revenue sections">
          {[
            { key: "overview", label: "Dashboard", icon: <MdGridView /> },
            { key: "data", label: "Revenue data", icon: <MdTableRows /> },
            { key: "forecast", label: "Forecast", icon: <MdNorthEast /> },
            { key: "report", label: "Report", icon: <MdDescription /> },
          ].map((item) => (
            <button type="button" key={item.key} className={`rvd-rail-item ${activeTab === item.key ? "active" : ""}`} onClick={() => setActiveTab(item.key)}>
              <span className="rvd-rail-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
          <p className="rvd-rail-hint">Pick a section to open it. Amounts in rupees.</p>
        </aside>
        <div className="rvd-main">

      {activeTab === "overview" && (
        <section className="rvd-screen">
          {/* VIEW PILLS */}
          <div className="rvd-pills" aria-label="Choose financial year">
            <span className="rvd-pills-label">VIEW</span>
            <button type="button" className={overviewYear === "all" ? "active" : ""} onClick={() => setOverviewYear("all")}>All years</button>
            {financialYears.map((year) => (
              <button type="button" key={year} className={overviewYear === year ? "active" : ""} onClick={() => setOverviewYear(year)}>{year}</button>
            ))}
          </div>

          {loadError && <div className="rvd-empty" role="alert">{loadError} Refresh the page to try again.</div>}
          {isLoading && <div className="rvd-empty">Loading revenue data...</div>}
          {!isLoading && !loadError && ov.rows.length === 0 && <div className="rvd-empty">No financial years yet. Use “+ Add entry” to create the first one.</div>}

          {ov.rows.length > 0 && <>
          {/* PRIMARY KPIs */}
          <div className="rvd-kpi-grid">
            {ov.kpis.map((k) => (
              <article className={`rvd-kpi ${k.dark ? "dark" : ""}`} key={k.label}>
                <div className="rvd-kpi-head">
                  <span>{k.label}</span>
                  <i className="rvd-kpi-icon">{k.icon}</i>
                </div>
                <strong>{k.value}</strong>
                <small className={k.tone || ""}>{k.sub}</small>
              </article>
            ))}
          </div>

          {/* SECONDARY KPIs */}
          <div className="rvd-kpi-grid rvd-kpi-secondary">
            {ov.kpis2.map((k) => (
              <article className={`rvd-kpi soft ${k.alert ? "alert" : ""}`} key={k.label}>
                <div className="rvd-kpi-head">
                  <span>{k.label}</span>
                  <i className="rvd-kpi-icon">{k.icon}</i>
                </div>
                <strong className={k.alert ? "bad" : ""}>{k.value}</strong>
                <small>{k.sub}</small>
              </article>
            ))}
          </div>

          {/* TREND + MIX */}
          <div className="rvd-row rvd-row-trend">
            <article className="rvd-card">
              <span className="rvd-eyebrow">TREND</span>
              <h2>Revenue, costs and net income by year</h2>
              <p className="rvd-sub">Net income can be below zero{ov.lossRows.length ? `; ${ov.lossRows.map((r) => r.short).join(", ")} ${ov.lossRows.length > 1 ? "are loss years" : "is the loss year"}.` : "."}</p>
              <div className="rvd-chart rvd-chart-trend">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={ov.rows} margin={{ top: 24, right: 14, left: 0, bottom: 4 }} barGap={4} barCategoryGap="22%">
                    <CartesianGrid stroke="#eee9dc" vertical={false} />
                    <XAxis dataKey="plain" tick={{ fill: "#718096", fontSize: 10 }} axisLine={{ stroke: "#e4dcc9" }} tickLine={false} />
                    <YAxis tickFormatter={ovAxis} tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
                    <ReferenceLine y={0} stroke="#cfc6ad" />
                    <Tooltip formatter={(value, name) => [ovFmt(value), name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.year || label} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                    <Bar dataKey="rev" name="Revenue" fill="#12263f" radius={[3, 3, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                    <Bar dataKey="costs" name="Expenditure + salary" fill="#c9a227" radius={[3, 3, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                    <Line type="linear" dataKey="net" name="Net income" stroke="#2f7d5b" strokeWidth={2} isAnimationActive={false}
                      dot={(props) => <circle key={`nd-${props.index}`} cx={props.cx} cy={props.cy} r={3.5} fill={props.payload.net < 0 ? "#b64d43" : "#2f7d5b"} stroke="#fff" strokeWidth={1} />}>
                      <LabelList dataKey="net" content={(props) => <OvNetLabel {...props} />} />
                    </Line>
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="rvd-legend">
                <span><i style={{ background: "#12263f" }} />Revenue</span>
                <span><i style={{ background: "#c9a227" }} />Expenditure + salary</span>
                <span><i style={{ background: "#2f7d5b" }} />Net income</span>
              </div>
            </article>

            <article className="rvd-card">
              <span className="rvd-eyebrow">MIX</span>
              <h2>Revenue by business line</h2>
              <p className="rvd-sub">Share of {overviewYear === "all" ? "all-years" : overviewYear} revenue.</p>
              <div className="rvd-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={ov.lines} dataKey="rev" nameKey="name" innerRadius="62%" outerRadius="100%" startAngle={90} endAngle={-270} paddingAngle={0} stroke="#fffdf7" strokeWidth={2} isAnimationActive={false}>
                      {ov.lines.map((l) => <Cell key={l.name} fill={l.color} />)}
                    </Pie>
                    <Tooltip formatter={(value, name) => [ovFmt(value), name]} contentStyle={{ borderRadius: 9, border: "1px solid #e4dcc9", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="rvd-donut-center"><strong>{ovFmt(ov.tot.rev)}</strong><small>total revenue</small></div>
              </div>
              <ul className="rvd-mix-list">
                {ov.lines.map((l) => (
                  <li key={l.name}><i style={{ background: l.color }} /><span>{l.name}</span><b>{ovPct(l.share)}</b></li>
                ))}
              </ul>
            </article>
          </div>

          {/* ATTENTION + PROFITABILITY */}
          <div className="rvd-row rvd-row-attn">
            <article className="rvd-card">
              <span className="rvd-eyebrow">NEEDS ATTENTION</span>
              <h2>Most urgent first</h2>
              <p className="rvd-sub">Checks generated from the saved figures.</p>
              <div className="rvd-table-wrap">
                <table className="rvd-table rvd-attn-table">
                  <thead><tr><th>Year</th><th>Item</th><th className="r">Amount</th><th className="r">Compared with</th><th className="r">Status</th></tr></thead>
                  <tbody>
                    {ov.attention.length === 0 && <tr><td colSpan={5} className="rvd-none">No issues found in the selected years.</td></tr>}
                    {ov.attention.map((a, i) => (
                      <tr key={`${a.year}-${a.item}-${i}`}>
                        <td className="strong">{a.year}</td>
                        <td>{a.item}</td>
                        <td className="r">{a.amount}</td>
                        <td className="r">{a.compared}</td>
                        <td className="r"><span className={`rvd-pill ${a.tone}`}>{a.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rvd-card">
              <span className="rvd-eyebrow">PROFITABILITY</span>
              <h2>Are costs under control?</h2>
              <div className="rvd-gauge">
                <svg viewBox="0 0 200 112" role="img" aria-label={`Net margin ${ovPct(ov.tot.margin)}`}>
                  <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#ece6d8" strokeWidth="15" strokeLinecap="round" />
                  {ov.gauge.frac > 0 && <path d={ov.gauge.path} fill="none" stroke="#c9a227" strokeWidth="15" strokeLinecap="round" />}
                </svg>
                <div className="rvd-gauge-center"><strong>{ov.tot.margin === null ? "—" : ovPct(ov.tot.margin)}</strong><small>net margin, {overviewYear === "all" ? "all years" : overviewYear}</small></div>
                <span className="rvd-gauge-min">0%</span><span className="rvd-gauge-max">30%</span>
              </div>
              <div className="rvd-ratios">
                {ov.ratios.map((r) => (
                  <div className="rvd-ratio" key={r.label}>
                    <div><span>{r.label}</span><b>{ovPct(r.value)}</b></div>
                    <div className="rvd-bar"><i style={{ width: `${Math.max(1, Math.min(100, r.value))}%`, background: r.color }} /></div>
                  </div>
                ))}
              </div>
            </article>
          </div>

          <ExtraCharts rows={ov.rows} allRows={ov.all} expenditure={expenditure} expenditureRows={expenditureRows} />

          {/* SUMMARY TABLE */}
          <article className="rvd-card">
            <span className="rvd-eyebrow">SUMMARY</span>
            <h2>Actual amounts by year</h2>
            <p className="rvd-sub">Figures as entered, in rupees. Pick a year above to filter.</p>
            <div className="rvd-table-wrap">
              <table className="rvd-table rvd-summary-table">
                <thead><tr><th>Financial year</th><th className="r">Revenue</th><th className="r">Expenditure</th><th className="r">Salary</th><th className="r">Interest</th><th className="r">Net income</th><th className="r">Margin</th><th className="r">Growth</th><th className="r">Status</th></tr></thead>
                <tbody>
                  {ov.rows.map((r) => (
                    <tr key={r.year}>
                      <td className="strong">{r.year}</td>
                      <td className="r">{ovFull(r.rev)}</td>
                      <td className="r">{ovFull(r.exp)}</td>
                      <td className="r">{ovFull(r.sal)}</td>
                      <td className="r">{ovFull(r.int)}</td>
                      <td className={`r strong ${r.net < 0 ? "bad" : ""}`}>{ovFull(r.net)}</td>
                      <td className="r">{r.margin === null ? "—" : ovPct(r.margin)}</td>
                      <td className="r">{r.growth === null ? "—" : ovPct(r.growth)}</td>
                      <td className="r"><span className={`rvd-pill ${r.net < 0 ? "bad" : "good"}`}>{r.net < 0 ? "LOSS" : "PROFIT"}</span></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total · {overviewYear === "all" ? "all years" : overviewYear}</td>
                    <td className="r">{ovFull(ov.tot.rev)}</td>
                    <td className="r">{ovFull(ov.tot.exp)}</td>
                    <td className="r">{ovFull(ov.tot.sal)}</td>
                    <td className="r">{ovFull(ov.tot.int)}</td>
                    <td className="r">{ovFull(ov.tot.net)}</td>
                    <td className="r">{ov.tot.margin === null ? "—" : ovPct(ov.tot.margin)}</td>
                    <td className="r">{ov.cagr === null ? "—" : `CAGR ${ovPct(ov.cagr)}`}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </article>

          {/* BUSINESS LINES */}
          <article className="rvd-card">
            <span className="rvd-eyebrow">BUSINESS LINES</span>
            <h2>Which line earns its keep</h2>
            <p className="rvd-sub">Contribution is revenue less the line’s own expenditure and salary. Break-even covers the line’s own salary only, not shared overheads, {overviewYear === "all" ? "all years" : overviewYear}.</p>
            <div className="rvd-table-wrap">
              <table className="rvd-table rvd-lines-table">
                <thead><tr><th>Business line</th><th className="r">Revenue</th><th className="r">Share</th><th className="r">Contribution</th><th className="r">Margin</th><th className="r">Break-even revenue</th></tr></thead>
                <tbody>
                  {ov.lines.map((l) => (
                    <tr key={l.name}>
                      <td className="strong">{l.name}</td>
                      <td className="r">{ovFull(l.rev)}</td>
                      <td className="r">{ovPct(l.share)}</td>
                      <td className={`r ${l.contribution < 0 ? "bad" : ""}`}>{ovFull(l.contribution)}</td>
                      <td className="r">{l.rev > 0 ? ovPct((l.contribution / l.rev) * 100) : "—"}</td>
                      <td className="r">{typeof l.breakEven === "number" ? ovFull(l.breakEven) : l.breakEven}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <p className="rvd-footnote">Net income (after tax) = revenue − expenditure − salary + interest received. Margin is net income ÷ (revenue + interest). Figures are entered by hand and are unaudited.</p>
          </>}
        </section>
      )}

      {activeTab === "forecast" && (
        <section className="rvd-screen">
          <div className="rvd-notice"><strong>Forecast estimates only.</strong> The model uses the historical growth of each revenue line and the latest year’s costs: direct expenditure rises with revenue, salaries and depreciation stay flat, and tax follows profit. Forecast values are not saved as actual financial records. No AI or ML is used.</div>
          <div className="rvd-pills"><span className="rvd-pills-label">SCENARIO</span>{["low", "base", "high"].map((scenario) => <button type="button" key={scenario} className={forecastScenario === scenario ? "active" : ""} onClick={() => setForecastScenario(scenario)}>{scenario[0].toUpperCase() + scenario.slice(1)}</button>)}</div>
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
            const at = (values, row) => getNumber(values[row]?.[latestYear]);
            // Rises with revenue: direct and other expenditure.
            const latestVariable = ["Recruitment Expenditure", "Franchisee Expenditure", "Job portal Expenditure", "Other Expenditure"].reduce((sum, row) => sum + at(expenditure, row), 0);
            // Held at the latest level: salaries and depreciation.
            const fixedCosts = (latestYear ? salaryTotals[latestYear] || 0 : 0) + at(expenditure, "Depreciation");
            const latestTax = at(expenditure, "Income Tax");
            const latestProfitBeforeTax = (latestYear ? netIncome[latestYear] || 0 : 0) + latestTax;
            const taxRate = latestProfitBeforeTax > 0 ? latestTax / latestProfitBeforeTax : 0;
            const historicalCostRatio = latestRevenue > 0 ? latestVariable / latestRevenue : 0;
            const costRatio = forecastCostRatioOverride === "" ? historicalCostRatio : Math.max(0, Math.min(2, Number(forecastCostRatioOverride) / 100));
            const forecastFor = (total) => {
              const profit = total - total * costRatio - fixedCosts + latestInterest;
              const tax = Math.max(0, profit) * taxRate;
              return { net: profit - tax, costs: total * costRatio + fixedCosts + tax };
            };
            const latestNet = latestYear ? netIncome[latestYear] || 0 : 0;
            const projections = [1, 2].map((step) => {
              const forecastYearStart = latestStart + step;
              const year = `FY ${forecastYearStart}-${forecastYearStart + 1}`;
              const projectedLines = lines.map((row, index) => getNumber(revenue[row]?.[latestYear]) * Math.pow(1 + Math.max(-0.5, baseGrowth[index] + scenarioAdjustment), step));
              const projectedRevenue = projectedLines.reduce((sum, amount) => sum + amount, 0);
              const { net: projectedNet, costs: projectedCosts } = forecastFor(projectedRevenue);
              const projectedInterest = latestInterest;
              return { year, projectedLines, projectedRevenue, projectedCosts, projectedInterest, projectedNet };
            });
            // ---- Outlook chart data: actuals, base-case forecast and low-to-high band ----
            const projectAt = (adjustment, step) => {
              const total = lines.reduce(
                (sum, row, index) =>
                  sum + getNumber(revenue[row]?.[latestYear]) * Math.pow(1 + Math.max(-0.5, baseGrowth[index] + adjustment), step),
                0
              );
              return { revenue: total, net: forecastFor(total).net };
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
                const base = projectAt(scenarioAdjustment, step);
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
            const forecastCards = projections.flatMap((item, i) => {
              const prevRevenue = i === 0 ? latestRevenue : projections[0].projectedRevenue;
              const prevNet = i === 0 ? latestNet : projections[0].projectedNet;
              const revChange = prevRevenue > 0 ? ((item.projectedRevenue - prevRevenue) / prevRevenue) * 100 : null;
              const netChange = prevNet > 0 ? ((item.projectedNet - prevNet) / prevNet) * 100 : null;
              const label = i === 0 ? "latest actual" : projections[0].year;
              const arrow = (v) => (v >= 0 ? "▲" : "▼");
              return [
                { key: item.year + "-rev", label: "ESTIMATED REVENUE", icon: "₹", year: item.year, value: ovFmt(item.projectedRevenue), sub: revChange === null ? "—" : `${arrow(revChange)} ${Math.abs(revChange).toFixed(1)}% vs ${label}`, tone: revChange === null ? "" : revChange >= 0 ? "up" : "down" },
                { key: item.year + "-net", label: "ESTIMATED NET INCOME", icon: "↑", year: item.year, value: ovFmt(item.projectedNet), sub: netChange === null ? "—" : `${arrow(netChange)} ${Math.abs(netChange).toFixed(1)}% vs ${label}`, dark: true },
              ];
            });
            return <>
              <div className="rvd-kpi-grid">
                {forecastCards.map((k) => (
                  <article className={`rvd-kpi ${k.dark ? "dark" : ""}`} key={k.key}>
                    <div className="rvd-kpi-head"><span>{k.label}</span><i className="rvd-kpi-icon">{k.icon}</i></div>
                    <strong>{k.value}</strong>
                    <small className={k.tone || ""}>{k.year} · {k.sub}</small>
                  </article>
                ))}
              </div>

              <div className="rvd-row rvd-row-trend">
                <article className="rvd-card">
                  <span className="rvd-eyebrow">OUTLOOK · {forecastScenario.toUpperCase()} CASE</span>
                  <h2>{actualYearsWord} years actual, two years forecast</h2>
                  <p className="rvd-sub">Solid line is entered data; dashed line is the {forecastScenario} case.</p>
                  <div className="rvd-chart rvd-chart-outlook">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={outlookData} margin={{ top: 22, right: 12, left: 0, bottom: 4 }}>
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
                  <div className="rvd-legend">
                    <span><i style={{ background: "#12263f" }} />Revenue</span>
                    <span><i style={{ background: "#c9a227" }} />Net income</span>
                    <span className="rvd-legend-note">Dashed line = {forecastScenario} case · shaded = low to high</span>
                  </div>
                </article>

                <article className="rvd-card">
                  <span className="rvd-eyebrow">ASSUMPTIONS</span>
                  <h2>Forecast assumptions</h2>
                  <p className="rvd-sub">Derived from the actual figures entered in the Revenue module.</p>
                  <div className="rvd-assump">
                    <div className="rvd-assump-head"><b>Editable assumption</b><b>Annual rate (%)</b></div>
                    {lines.map((row, index) => (
                      <label className="rvd-assump-row" key={row}>
                        <span>{row.replace(" Revenue", "")} growth</span>
                        <input type="number" min="-50" max="50" step="0.5" value={forecastGrowthOverrides[row] ?? (baseGrowth[index] * 100).toFixed(1)} onChange={(event) => setForecastGrowthOverrides((previous) => ({ ...previous, [row]: event.target.value }))} />
                      </label>
                    ))}
                    <label className="rvd-assump-row">
                      <span>Direct + other expenditure / revenue</span>
                      <input type="number" min="0" max="200" step="0.5" value={forecastCostRatioOverride === "" ? (historicalCostRatio * 100).toFixed(1) : forecastCostRatioOverride} onChange={(event) => setForecastCostRatioOverride(event.target.value)} />
                    </label>
                    <div className="rvd-assump-row static"><span>Scenario adjustment</span><strong>{scenarioAdjustment >= 0 ? "+" : ""}{(scenarioAdjustment * 100).toFixed(0)} pts</strong></div>
                    <div className="rvd-assump-row static"><span>Salaries + depreciation (held flat)</span><strong>{ovFmt(fixedCosts)}</strong></div>
                    <div className="rvd-assump-row static"><span>Interest (held flat)</span><strong>{ovFmt(latestInterest)}</strong></div>
                    <div className="rvd-assump-row static"><span>Tax rate on profit</span><strong>{(taxRate * 100).toFixed(1)}%</strong></div>
                    <div className="rvd-assump-row static"><span>Latest actual net income</span><strong>{ovFmt(latestNet)}</strong></div>
                    <div className="rvd-assump-row static"><span>Forecast horizon</span><strong>2 years</strong></div>
                  </div>
                  <p className="rvd-note">Defaults come from historical CAGR and latest actual costs. Change an assumption to test a different scenario.</p>
                </article>
              </div>

              <article className="rvd-card">
                <span className="rvd-eyebrow">BY BUSINESS LINE</span>
                <h2>Forecast by business line</h2>
                <p className="rvd-sub">Estimated revenue for each line, built from its own historical growth.</p>
                <div className="rvd-table-wrap">
                  <table className="rvd-table rvd-forecast-table">
                    <thead><tr><th>Business line</th>{projections.map((item) => <th className="r" key={item.year}>{item.year}</th>)}</tr></thead>
                    <tbody>{lines.map((row, index) => <tr key={row}><td className="strong">{row.replace(" Revenue", "")}</td>{projections.map((item) => <td className="r" key={item.year}>{ovFull(item.projectedLines[index])}</td>)}</tr>)}</tbody>
                    <tfoot><tr><td>Total projected revenue</td>{projections.map((item) => <td className="r" key={item.year}>{ovFull(item.projectedRevenue)}</td>)}</tr></tfoot>
                  </table>
                </div>
              </article>
              <p className="rvd-footnote">Forecast values are estimates and are not saved as actual financial records. No AI or ML is used.</p>
            </>;
          })()}
        </section>
      )}

      {activeTab === "report" && (() => {
        /* Annual Financial Report: one financial year, printable form SF-REV-01 */
        const year = financialYears.includes(reportYear)
          ? reportYear
          : financialYears[financialYears.length - 1];
        const pick = (rows, row) => getNumber(rows?.[row]?.[year]);

        return (
          <>
          <RevenueReport
            financialYears={financialYears}
            year={year}
            onYearChange={setReportYear}
            previous={financialYears[financialYears.indexOf(year) - 1] ? (() => {
              const last = financialYears[financialYears.indexOf(year) - 1];
              return {
                year: last,
                revenue: ["Recruitment Revenue", "Franchisee Revenue", "Job portal Revenue"].map((row) => getNumber(revenue[row]?.[last])),
                netIncome: netIncome[last] || 0,
              };
            })() : null}
            values={{
              recruitmentRevenue: pick(revenue, "Recruitment Revenue"),
              franchiseeRevenue: pick(revenue, "Franchisee Revenue"),
              jobPortalRevenue: pick(revenue, "Job portal Revenue"),
              recruitmentExpenditure: pick(expenditure, "Recruitment Expenditure"),
              franchiseeExpenditure: pick(expenditure, "Franchisee Expenditure"),
              jobPortalExpenditure: pick(expenditure, "Job portal Expenditure"),
              otherExpenditure: pick(expenditure, "Other Expenditure"),
              depreciation: pick(expenditure, "Depreciation"),
              incomeTax: pick(expenditure, "Income Tax"),
              recruitmentSalary: pick(salary, "Recruitment Salary"),
              franchiseeSalary: pick(salary, "Franchisee Salary"),
              directorSalary: pick(salary, "Director Salary"),
              keyExecutiveSalary: pick(salary, "Key Executive Salary"),
              interestReceived: pick(interestReceived, "Interest Received"),
              tds: getNumber(tds?.[year]),
              director: pick(netIncomeBreakdown, "Director"),
              keyExpenses: pick(netIncomeBreakdown, "Key Expenses"),
              leadGeneration: pick(netIncomeBreakdown, "Lead Generation"),
            }}
          />
          <AllYearsRevenueReport
            financialYears={financialYears}
            valuesByYear={Object.fromEntries(financialYears.map((item) => {
              const get = (values, row) => getNumber(values[row]?.[item]);
              return [item, {
                recruitmentRevenue: get(revenue, "Recruitment Revenue"),
                franchiseeRevenue: get(revenue, "Franchisee Revenue"),
                jobPortalRevenue: get(revenue, "Job portal Revenue"),
                recruitmentExpenditure: get(expenditure, "Recruitment Expenditure"),
                franchiseeExpenditure: get(expenditure, "Franchisee Expenditure"),
                jobPortalExpenditure: get(expenditure, "Job portal Expenditure"),
                otherExpenditure: get(expenditure, "Other Expenditure"),
                depreciation: get(expenditure, "Depreciation"),
                incomeTax: get(expenditure, "Income Tax"),
                recruitmentSalary: get(salary, "Recruitment Salary"),
                franchiseeSalary: get(salary, "Franchisee Salary"),
                directorSalary: get(salary, "Director Salary"),
                keyExecutiveSalary: get(salary, "Key Executive Salary"),
                interestReceived: get(interestReceived, "Interest Received"),
                tds: getNumber(tds?.[item]),
                director: get(netIncomeBreakdown, "Director"),
                keyExpenses: get(netIncomeBreakdown, "Key Expenses"),
                leadGeneration: get(netIncomeBreakdown, "Lead Generation"),
              }];
            }))}
          />
          </>
        );
      })()}

      {activeTab === "compare" && (
        <CompareYears
          financialYears={financialYears}
          groups={[
            { title: "revenue", rows: revenue },
            { title: "expenditure", rows: expenditure, isCost: true },
            { title: "salary", rows: salary, isCost: true },
            { title: "interest", rows: interestReceived },
          ]}
        />
      )}

      {activeTab === "data" && <>
      <div className="rvd-screen rvd-data-screen">
      <div className="rvd-pills" aria-label="Choose financial year">
        <span className="rvd-pills-label">VIEW</span>
        <button type="button" className={dataYearFilter === "all" ? "active" : ""} onClick={() => setDataYearFilter("all")}>All years</button>
        {financialYears.map((year) => (
          <button type="button" key={year} className={dataYearFilter === year ? "active" : ""} onClick={() => setDataYearFilter(year)}>{year}</button>
        ))}
        {financialYears.includes(dataYearFilter) && !lockedYears.includes(dataYearFilter) && (
          <button type="button" onClick={() => handleDeleteYear(dataYearFilter)}>Delete {dataYearFilter}</button>
        )}
      </div>
      {/* REVENUE */}
      <div className="rvd-card rvd-data-card ">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">ENTRY</span>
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
      <div className="rvd-card rvd-data-card ">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">ENTRY</span>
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
      <div className="rvd-card rvd-data-card ">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">ENTRY</span>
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
      <div className="rvd-card rvd-data-card ">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">ENTRY</span>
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
      <div className="rvd-card rvd-data-card ">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">CALCULATED</span>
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
      <div className="rvd-card rvd-data-card overall-revenue-section">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">CALCULATED</span>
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
      <div className="rvd-card rvd-data-card net-income-breakdown-section">
        <div className="rvd-data-head">
          <span className="rvd-eyebrow">BREAKDOWN</span>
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
                      disabled={lockedYears.includes(year) || isLoading || isSaving}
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
                        disabled={lockedYears.includes(year) || isLoading || isSaving}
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

      </div>
      </>}

        </div>
      </div>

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
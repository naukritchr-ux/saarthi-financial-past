import React, { useImperativeHandle, useRef } from "react";
import html2pdf from "html2pdf.js";
import "./AllYearRevenueReport.css";

/* =========================================================
   REVENUE REPORT - ALL FINANCIAL YEARS  (form SF-REV-02)
   3 landscape pages: revenue, costs, net income and key ratios.
   Pure presentation: every figure is calculated here from the
   values passed in, with the same formulas as the Revenue page.

   Props
   - financialYears : ["FY 2021-2022", ...]  (oldest first)
   - valuesByYear   : { "FY 2021-2022": { recruitmentRevenue, ... } }
                      (same keys as the Annual Financial Report values)
   - ref            : exposes download() -> Promise (creates the PDF)

   The report is never shown on screen; it is rendered off-screen and
   captured when download() is called.
========================================================= */

const REPORT_COMPANY = "Talent Corner H.R. Services Pvt. Ltd.";
const REPORT_LOGO_TEXT = "TC";
const REPORT_FORM_CODE = "SF-REV-02 (Revenue Report - All Financial Years)";
const TOTAL_PAGES = 3;

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function money(value) {
  const amount = toNumber(value);
  const text = Math.abs(amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  return `${amount < 0 ? "-" : ""}\u20B9${text}`;
}

function percent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : "\u2014";
}

function generatedDate() {
  return new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* ---------- one year of figures -> every line used in the report ---------- */

function calculateYear(values = {}) {
  const n = (key) => toNumber(values[key]);

  const revenueTotal = n("recruitmentRevenue") + n("franchiseeRevenue") + n("jobPortalRevenue");
  const interest = n("interestReceived");
  const expenditureTotal =
    n("recruitmentExpenditure") +
    n("franchiseeExpenditure") +
    n("jobPortalExpenditure") +
    n("otherExpenditure") +
    n("depreciation") +
    n("incomeTax");
  const salaryTotal =
    n("recruitmentSalary") + n("franchiseeSalary") + n("directorSalary") + n("keyExecutiveSalary");

  const finalRecruitment = n("recruitmentRevenue") - n("recruitmentExpenditure") - n("recruitmentSalary");
  const finalFranchisee = n("franchiseeRevenue") - n("franchiseeExpenditure") - n("franchiseeSalary");
  const finalJobPortal = n("jobPortalRevenue") - n("jobPortalExpenditure");
  const finalTotal = finalRecruitment + finalFranchisee + finalJobPortal;

  const netIncome =
    finalTotal +
    interest -
    n("otherExpenditure") -
    n("depreciation") -
    n("incomeTax") -
    n("directorSalary") -
    n("keyExecutiveSalary");

  return {
    recruitmentRevenue: n("recruitmentRevenue"),
    franchiseeRevenue: n("franchiseeRevenue"),
    jobPortalRevenue: n("jobPortalRevenue"),
    revenueTotal,
    interest,
    revenueWithInterest: revenueTotal + interest,
    finalRecruitment,
    finalFranchisee,
    finalJobPortal,
    finalTotal,
    recruitmentExpenditure: n("recruitmentExpenditure"),
    franchiseeExpenditure: n("franchiseeExpenditure"),
    jobPortalExpenditure: n("jobPortalExpenditure"),
    otherExpenditure: n("otherExpenditure"),
    depreciation: n("depreciation"),
    incomeTax: n("incomeTax"),
    expenditureTotal,
    recruitmentSalary: n("recruitmentSalary"),
    franchiseeSalary: n("franchiseeSalary"),
    directorSalary: n("directorSalary"),
    keyExecutiveSalary: n("keyExecutiveSalary"),
    salaryTotal,
    costsTotal: expenditureTotal + salaryTotal,
    netIncome,
    tds: n("tds"),
    director: n("director"),
    keyExpenses: n("keyExpenses"),
    leadGeneration: n("leadGeneration"),
    netAmount: n("tds") + n("director") + n("keyExpenses") + n("leadGeneration"),
  };
}

/* ---------- small presentational pieces ---------- */

function ReportTitle({ title, range, large }) {
  return (
    <header className={`rva-title ${large ? "large" : ""}`}>
      <div className="rva-logo" aria-hidden="true">
        {REPORT_LOGO_TEXT}
      </div>
      <div>
        <p className="rva-company-caps">{REPORT_COMPANY.toUpperCase()}</p>
        <p className="rva-sub-caps">REVENUE REPORT</p>
        <h1>{title}</h1>
      </div>
      {!large && <span className="rva-range">{range}</span>}
    </header>
  );
}

function StatementTable({ years, rows }) {
  return (
    <table className="rva-table">
      <colgroup>
        <col className="rva-col-label" />
        {years.map((year) => (
          <col key={year} />
        ))}
        <col />
      </colgroup>
      <thead>
        <tr>
          <th>Particulars</th>
          {years.map((year) => (
            <th key={year} className="rva-num">
              {year}
            </th>
          ))}
          <th className="rva-num rva-total-head">Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) =>
          row.kind === "section" ? (
            <tr key={`${row.label}-${index}`} className="rva-section">
              <td colSpan={years.length + 2}>{row.label}</td>
            </tr>
          ) : (
            <tr
              key={`${row.label}-${index}`}
              className={`${row.strong ? "rva-strong" : ""} ${row.indent ? "rva-indent" : ""}`}
            >
              <td>{row.label}</td>
              {row.cells.map((cell, cellIndex) => (
                <td key={cellIndex} className="rva-num">
                  {cell}
                </td>
              ))}
              <td className="rva-num rva-total-cell">{row.total}</td>
            </tr>
          )
        )}
      </tbody>
    </table>
  );
}

function ReportPage({ number, children }) {
  return (
    <div className={`rva-page ${number > 1 ? "rva-pagebreak" : ""}`}>
      <article className="rva-sheet">{children}</article>
      <footer className="rva-footer">
        <span>{REPORT_FORM_CODE}</span>
        <span>
          All amounts in {"\u20B9"} {"\u00B7"} Page {number} of {TOTAL_PAGES}
        </span>
      </footer>
    </div>
  );
}

/* ---------- the report ---------- */

function AllYearRevenueReport({ financialYears = [], valuesByYear = {}, ref }) {
  const sheetRef = useRef(null);

  const years = financialYears;
  const columns = years.map((year) => calculateYear(valuesByYear[year]));
  const sum = (key) => columns.reduce((total, column) => total + column[key], 0);

  const firstYear = years[0] || "";
  const lastYear = years[years.length - 1] || "";
  const range = `${firstYear} \u2013 ${lastYear}`;

  // A row of money cells, with the all-years total in the last column.
  const moneyRow = (label, key, options = {}) => ({
    kind: "row",
    label,
    cells: columns.map((column) => money(column[key])),
    total: money(sum(key)),
    ...options,
  });

  const section = (label) => ({ kind: "section", label });

  // Year-on-year growth of total revenue (first year has nothing before it).
  const growthCells = columns.map((column, index) => {
    if (index === 0) return "\u2014";
    const before = columns[index - 1].revenueTotal;
    return before ? percent(((column.revenueTotal - before) / Math.abs(before)) * 100) : "\u2014";
  });

  const totalRevenue = sum("revenueTotal");
  const totalCosts = sum("costsTotal");
  const totalNetIncome = sum("netIncome");

  const revenueRows = [
    section("Revenue"),
    moneyRow("Recruitment Revenue", "recruitmentRevenue"),
    moneyRow("Franchisee Revenue", "franchiseeRevenue"),
    moneyRow("Job portal Revenue", "jobPortalRevenue"),
    moneyRow("Total Revenue", "revenueTotal", { strong: true }),
    { kind: "row", label: "Year-on-year growth", cells: growthCells, total: "\u2014" },
    section("Other Income"),
    moneyRow("Interest Received", "interest"),
    moneyRow("Total Revenue incl. Interest", "revenueWithInterest", { strong: true }),
    section("Business Line Final Revenue"),
    moneyRow("Recruitment (Rev - Exp - Salary)", "finalRecruitment"),
    moneyRow("Franchisee (Rev - Exp - Salary)", "finalFranchisee"),
    moneyRow("Job portal (Rev - Exp)", "finalJobPortal"),
    moneyRow("Total Final Revenue", "finalTotal", { strong: true }),
  ];

  const costRows = [
    section("Expenditure"),
    moneyRow("Recruitment Expenditure", "recruitmentExpenditure"),
    moneyRow("Franchisee Expenditure", "franchiseeExpenditure"),
    moneyRow("Job portal Expenditure", "jobPortalExpenditure"),
    moneyRow("Other Expenditure", "otherExpenditure"),
    moneyRow("Depreciation", "depreciation"),
    moneyRow("Income Tax", "incomeTax"),
    moneyRow("Total Expenditure", "expenditureTotal", { strong: true }),
    section("Salary"),
    moneyRow("Recruitment Salary", "recruitmentSalary"),
    moneyRow("Franchisee Salary", "franchiseeSalary"),
    moneyRow("Director Salary", "directorSalary"),
    moneyRow("Key Executive Salary", "keyExecutiveSalary"),
    moneyRow("Total Salary", "salaryTotal", { strong: true }),
    section("Cost Totals"),
    moneyRow("Total Expenditure", "expenditureTotal"),
    moneyRow("Total Salary", "salaryTotal"),
    moneyRow("Total Costs", "costsTotal", { strong: true }),
  ];

  const resultRows = [
    section("Net Income Walk"),
    moneyRow("Total Final Revenue", "finalTotal"),
    moneyRow("Add: Interest Received", "interest"),
    moneyRow("Less: Other Expenditure", "otherExpenditure", { indent: true }),
    moneyRow("Less: Depreciation", "depreciation", { indent: true }),
    moneyRow("Less: Income Tax", "incomeTax", { indent: true }),
    moneyRow("Less: Director Salary", "directorSalary", { indent: true }),
    moneyRow("Less: Key Executive Salary", "keyExecutiveSalary", { indent: true }),
    moneyRow("NET INCOME", "netIncome", { strong: true }),
    section("Net Income Breakdown"),
    moneyRow("TDS", "tds"),
    moneyRow("Director", "director"),
    moneyRow("Key Expenses", "keyExpenses"),
    moneyRow("Lead Generation", "leadGeneration"),
    moneyRow("Net Amount", "netAmount", { strong: true }),
    section("Key Ratios"),
    {
      kind: "row",
      label: "Total Costs as % of Revenue",
      cells: columns.map((column) =>
        column.revenueTotal ? percent((column.costsTotal / column.revenueTotal) * 100) : "\u2014"
      ),
      total: totalRevenue ? percent((totalCosts / totalRevenue) * 100) : "\u2014",
    },
    {
      kind: "row",
      label: "Net Margin (Net Income / Revenue)",
      cells: columns.map((column) =>
        column.revenueTotal ? percent((column.netIncome / column.revenueTotal) * 100) : "\u2014"
      ),
      total: totalRevenue ? percent((totalNetIncome / totalRevenue) * 100) : "\u2014",
    },
  ];

  /* Creates the PDF in the browser (no print window). Throws on failure so
     the page that owns the button can show its own message. */
  async function download() {
    if (!sheetRef.current || !years.length) return;

    const fileYears = `${firstYear}-to-${lastYear}`.replace(/\s+/g, "-");

    await html2pdf()
      .set({
        margin: 8, // mm
        filename: `Revenue-Report-All-Years-${fileYears}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
          scrollX: 0,
          scrollY: 0,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
        pagebreak: { mode: ["css"], before: ".rva-pagebreak" },
      })
      .from(sheetRef.current)
      .save();
  }

  useImperativeHandle(ref, () => ({ download }));

  if (!years.length) return null;

  return (
    <div className="rva-offscreen" aria-hidden="true">
      <div
        className={`rva-document ${years.length > 7 ? "rva-compact" : ""}`}
        ref={sheetRef}
      >
        {/* ---------- page 1: revenue ---------- */}
        <ReportPage number={1}>
          <ReportTitle title={"REVENUE REPORT \u2014 ALL FINANCIAL YEARS"} large />

          <div className="rva-info rva-info-1">
            <div>
              <small>Company Name</small>
              <strong>{REPORT_COMPANY}</strong>
            </div>
            <div className="rva-right">
              <small>Financial Years Covered</small>
              <strong>{years.length}</strong>
            </div>
          </div>

          <div className="rva-info rva-info-2">
            <div>
              <small>From</small>
              <strong>{firstYear}</strong>
            </div>
            <div>
              <small>Through</small>
              <strong>{lastYear}</strong>
            </div>
            <div>
              <small>Generated</small>
              <strong>{generatedDate()}</strong>
            </div>
          </div>

          <StatementTable years={years} rows={revenueRows} />
          <div className="rva-spacer" />
          <div className="rva-bar">
            <span>TOTAL REVENUE {"\u2014"} ALL YEARS (Revenue + Interest Received)</span>
            <strong>{money(sum("revenueWithInterest"))}</strong>
          </div>
        </ReportPage>

        {/* ---------- page 2: costs ---------- */}
        <ReportPage number={2}>
          <ReportTitle title={"COSTS \u2014 EXPENDITURE AND SALARY"} range={range} />
          <StatementTable years={years} rows={costRows} />
          <div className="rva-spacer" />
          <div className="rva-bar">
            <span>TOTAL COSTS {"\u2014"} ALL YEARS (Expenditure + Salary)</span>
            <strong>{money(totalCosts)}</strong>
          </div>
        </ReportPage>

        {/* ---------- page 3: results ---------- */}
        <ReportPage number={3}>
          <ReportTitle title={"RESULTS \u2014 NET INCOME AND KEY RATIOS"} range={range} />
          <StatementTable years={years} rows={resultRows} />
          <div className="rva-spacer" />
          <div className="rva-bar rva-bar-pale">
            <div>
              <span>CUMULATIVE NET INCOME ({range})</span>
              <small>
                Total Revenue + Interest Received {"\u2212"} Total Expenditure {"\u2212"} Total
                Salary, summed over all years
              </small>
            </div>
            <strong>{money(totalNetIncome)}</strong>
          </div>
        </ReportPage>
      </div>
    </div>
  );
}

export default AllYearRevenueReport;

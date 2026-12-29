import React, { useRef, useState } from "react";
import html2pdf from "html2pdf.js";
import "./RevenueReport.css"; // shared SF-form look (title, info rows, banner, result, footer)
import "./AllYearsRevenueReport.css";

/* =========================================================
   REVENUE REPORT - ALL FINANCIAL YEARS  (form SF-REV-02)
   Every financial year is a column, plus a Total column.
   Landscape A4, 3 pages, one common year row at the top of each
   page. Formulas are identical to RevenueReport.jsx.

   Props
     financialYears : ["FY 2023-2024", "FY 2024-2025", ...] (oldest first)
     valuesByYear   : { "FY 2023-2024": { recruitmentRevenue: n, ... }, ... }
                      (same keys as the `values` prop of RevenueReport)
     note           : optional small text printed in the footer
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
  if (value === null || value === undefined) return "—";
  const amount = toNumber(value);
  const text = Math.abs(amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? "-" : ""}₹${text}`;
}

function percent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : "—";
}

function generatedDate() {
  return new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// "FY 2025-2026" -> 2025 (start year)
function startYear(year) {
  return Number(String(year || "").match(/\d{4}/)?.[0] || 0);
}

// One year's figures, using the same formulas as the Revenue page.
function calcYear(values = {}) {
  const v = (key) => toNumber(values[key]);

  const lines = [
    { revenue: v("recruitmentRevenue"), direct: v("recruitmentExpenditure"), salary: v("recruitmentSalary") },
    { revenue: v("franchiseeRevenue"), direct: v("franchiseeExpenditure"), salary: v("franchiseeSalary") },
    { revenue: v("jobPortalRevenue"), direct: v("jobPortalExpenditure"), salary: 0 },
  ].map((line) => ({ ...line, final: line.revenue - line.direct - line.salary }));

  const interest = v("interestReceived");
  const other = v("otherExpenditure");
  const depreciation = v("depreciation");
  const incomeTax = v("incomeTax");
  const directorSalary = v("directorSalary");
  const keyExecutiveSalary = v("keyExecutiveSalary");

  const totalRevenue = lines.reduce((s, l) => s + l.revenue, 0);
  const totalFinal = lines.reduce((s, l) => s + l.final, 0);
  const totalSalary =
    v("recruitmentSalary") + v("franchiseeSalary") + directorSalary + keyExecutiveSalary;
  const totalExpenditure =
    v("recruitmentExpenditure") + v("franchiseeExpenditure") + v("jobPortalExpenditure") +
    other + depreciation + incomeTax;
  const totalCosts = totalExpenditure + totalSalary;
  const netIncome =
    totalFinal + interest - other - depreciation - incomeTax - directorSalary - keyExecutiveSalary;

  return {
    recruitmentRevenue: v("recruitmentRevenue"),
    franchiseeRevenue: v("franchiseeRevenue"),
    jobPortalRevenue: v("jobPortalRevenue"),
    recruitmentExpenditure: v("recruitmentExpenditure"),
    franchiseeExpenditure: v("franchiseeExpenditure"),
    jobPortalExpenditure: v("jobPortalExpenditure"),
    otherExpenditure: other,
    depreciation,
    incomeTax,
    recruitmentSalary: v("recruitmentSalary"),
    franchiseeSalary: v("franchiseeSalary"),
    directorSalary,
    keyExecutiveSalary,
    interest,
    tds: v("tds"),
    director: v("director"),
    keyExpenses: v("keyExpenses"),
    leadGeneration: v("leadGeneration"),
    lineFinal: lines.map((l) => l.final),
    totalRevenue,
    totalFinal,
    totalSalary,
    totalExpenditure,
    totalCosts,
    totalRevenueWithInterest: totalRevenue + interest,
    netIncome,
    breakdownNet: v("tds") + v("director") + v("keyExpenses") + v("leadGeneration"),
  };
}

function AllYearsRevenueReport({ financialYears = [], valuesByYear = {}, note = "" }) {
  const years = [...financialYears].sort((a, b) => startYear(a) - startYear(b));
  const data = years.map((year) => calcYear(valuesByYear[year]));

  const sum = (pick) => data.reduce((total, d) => total + pick(d), 0);
  const totals = {
    totalRevenue: sum((d) => d.totalRevenue),
    totalRevenueWithInterest: sum((d) => d.totalRevenueWithInterest),
    totalCosts: sum((d) => d.totalCosts),
    netIncome: sum((d) => d.netIncome),
  };

  const first = years[0] || "";
  const last = years[years.length - 1] || "";
  const dense = years.length > 7;
  const colSpan = years.length + 2;

  // A row of figures: one cell per financial year + a Total column.
  function row(label, pick, { strong = false, indent = false, id = label } = {}) {
    const cells = data.map((d) => pick(d));
    const sumValue = cells.reduce((a, b) => a + b, 0);
    return (
      <tr key={id} className={strong ? "rvr-strong" : ""}>
        <td className={indent ? "rvr-indent" : ""}>{label}</td>
        {cells.map((value, i) => (
          <td key={years[i]} className={`rvr-num ${value < 0 ? "rvr-loss" : ""}`}>{money(value)}</td>
        ))}
        <td className="rvr-num rvy-total">{money(sumValue)}</td>
      </tr>
    );
  }

  function ratioRow(label, fn, totalValue) {
    return (
      <tr key={label}>
        <td>{label}</td>
        {data.map((d, i) => (
          <td key={years[i]} className="rvr-num">{percent(fn(d, i))}</td>
        ))}
        <td className="rvr-num rvy-total">{percent(totalValue)}</td>
      </tr>
    );
  }

  // Section title bar. No year cells: the common year row at the top of the
  // page serves every section below it.
  function bar(title) {
    return (
      <tr key={`bar-${title}`} className="rvy-bar">
        <th colSpan={colSpan}>{title}</th>
      </tr>
    );
  }

  // One table per page: the common year row, then the sections.
  function page(rows) {
    return (
      <table className="rvr-table rvy-table">
        <thead>
          <tr className="rvr-section rvy-years">
            <th>Particulars</th>
            {years.map((year) => (
              <th key={year}>{year.replace(/^FY\s*/i, "FY ")}</th>
            ))}
            <th className="rvy-total">Total</th>
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>
    );
  }

  function runningHeader(subtitle) {
    return (
      <header className="rvr-title rvy-running">
        <div className="rvr-logo" aria-hidden="true">{REPORT_LOGO_TEXT}</div>
        <div>
          <p className="rvr-company-caps">{REPORT_COMPANY.toUpperCase()}</p>
          <p className="rvr-sub-caps">REVENUE REPORT</p>
          <h1>{subtitle}</h1>
        </div>
        <div className="rvy-range">{first} &ndash; {last}</div>
      </header>
    );
  }

  function footer(n) {
    return (
      <footer className="rvr-footer">
        <span>{REPORT_FORM_CODE}{note ? ` \u00B7 ${note}` : ""}</span>
        <span>All amounts in {"\u20B9"} &middot; Page {n} of {TOTAL_PAGES}</span>
      </footer>
    );
  }

  const sheetRef = useRef(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  async function handleDownload() {
    if (!sheetRef.current || !years.length) return;
    setIsDownloading(true);
    setDownloadError("");

    try {
      await html2pdf()
        .set({
          margin: 8,
          filename: `Revenue-Report-All-Years-${first.replace(/\s+/g, "-")}-to-${last.replace(/\s+/g, "-")}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0 },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
          pagebreak: { mode: ["css"], after: ".rvy-page" },
        })
        .from(sheetRef.current)
        .save();
    } catch (error) {
      console.error("Failed to create the Revenue Report PDF:", error);
      setDownloadError("The PDF could not be created. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section className="rvr-wrap rvy-wrap" aria-label="Revenue report, all financial years">
      <div className="rvr-download">
        <div className="rvr-download-text">
          <strong>Revenue Report &mdash; All Financial Years</strong>
          <small>
            Download every financial year side by side (revenue, costs, net income and
            ratios) as one PDF{years.length ? `, ${first} to ${last}` : ""}.
          </small>
        </div>
        <div className="rvr-download-actions">
          <button type="button" className="rvr-print" onClick={handleDownload} disabled={!years.length || isDownloading}>
            {isDownloading ? "Preparing PDF..." : "Download All Years PDF"}
          </button>
        </div>
        {!years.length && <p className="rvr-empty">No financial year available yet.</p>}
        {downloadError && <p className="rvr-empty rvr-error" role="alert">{downloadError}</p>}
      </div>

      {/* Hidden off-screen; captured by html2pdf. */}
      <div className="rvr-offscreen rvy-offscreen" aria-hidden="true">
        {years.length > 0 && (
          <div ref={sheetRef} className={`rvy-pages ${dense ? "rvy-dense" : ""}`}>
            {/* ================= PAGE 1 : revenue ================= */}
            <div className="rvy-page">
              <article className="rvr-sheet rvy-sheet">
                <header className="rvr-title">
                  <div className="rvr-logo" aria-hidden="true">{REPORT_LOGO_TEXT}</div>
                  <div>
                    <p className="rvr-company-caps">{REPORT_COMPANY.toUpperCase()}</p>
                    <p className="rvr-sub-caps">REVENUE REPORT</p>
                    <h1>REVENUE REPORT &mdash; ALL FINANCIAL YEARS</h1>
                  </div>
                </header>

                <div className="rvr-info rvy-info-1">
                  <div><small>Company Name</small><strong>{REPORT_COMPANY}</strong></div>
                  <div className="rvr-right"><small>Financial Years Covered</small><strong>{years.length}</strong></div>
                </div>
                <div className="rvr-info rvy-info-2">
                  <div><small>From</small><strong>{first}</strong></div>
                  <div><small>Through</small><strong>{last}</strong></div>
                  <div><small>Generated</small><strong>{generatedDate()}</strong></div>
                </div>

                {page([
                  bar("Revenue"),
                  row("Recruitment Revenue", (d) => d.recruitmentRevenue),
                  row("Franchisee Revenue", (d) => d.franchiseeRevenue),
                  row("Job portal Revenue", (d) => d.jobPortalRevenue),
                  row("Total Revenue", (d) => d.totalRevenue, { strong: true }),
                  <tr key="growth">
                    <td>Year-on-year growth</td>
                    {data.map((d, i) => {
                      const prev = data[i - 1]?.totalRevenue;
                      return (
                        <td key={years[i]} className="rvr-num">
                          {i > 0 && prev > 0 ? percent(((d.totalRevenue - prev) / prev) * 100) : "\u2014"}
                        </td>
                      );
                    })}
                    <td className="rvr-num rvy-total">{"\u2014"}</td>
                  </tr>,

                  bar("Other Income"),
                  row("Interest Received", (d) => d.interest),
                  row("Total Revenue incl. Interest", (d) => d.totalRevenueWithInterest, { strong: true }),

                  bar("Business Line Final Revenue"),
                  row("Recruitment (Rev - Exp - Salary)", (d) => d.lineFinal[0]),
                  row("Franchisee (Rev - Exp - Salary)", (d) => d.lineFinal[1]),
                  row("Job portal (Rev - Exp)", (d) => d.lineFinal[2]),
                  row("Total Final Revenue", (d) => d.totalFinal, { strong: true }),
                ])}

                <div className="rvr-banner rvy-push">
                  <span>TOTAL REVENUE &mdash; ALL YEARS (Revenue + Interest Received)</span>
                  <span>{money(totals.totalRevenueWithInterest)}</span>
                </div>
              </article>
              {footer(1)}
            </div>

            {/* ================= PAGE 2 : costs ================= */}
            <div className="rvy-page">
              <article className="rvr-sheet rvy-sheet">
                {runningHeader("COSTS \u2014 EXPENDITURE AND SALARY")}

                {page([
                  bar("Expenditure"),
                  row("Recruitment Expenditure", (d) => d.recruitmentExpenditure),
                  row("Franchisee Expenditure", (d) => d.franchiseeExpenditure),
                  row("Job portal Expenditure", (d) => d.jobPortalExpenditure),
                  row("Other Expenditure", (d) => d.otherExpenditure),
                  row("Depreciation", (d) => d.depreciation),
                  row("Income Tax", (d) => d.incomeTax),
                  row("Total Expenditure", (d) => d.totalExpenditure, { strong: true }),

                  bar("Salary"),
                  row("Recruitment Salary", (d) => d.recruitmentSalary),
                  row("Franchisee Salary", (d) => d.franchiseeSalary),
                  row("Director Salary", (d) => d.directorSalary),
                  row("Key Executive Salary", (d) => d.keyExecutiveSalary),
                  row("Total Salary", (d) => d.totalSalary, { strong: true }),

                  bar("Cost Totals"),
                  row("Total Expenditure", (d) => d.totalExpenditure, { id: "ct-exp" }),
                  row("Total Salary", (d) => d.totalSalary, { id: "ct-sal" }),
                  row("Total Costs", (d) => d.totalCosts, { strong: true }),
                ])}

                <div className="rvr-banner rvy-push">
                  <span>TOTAL COSTS &mdash; ALL YEARS (Expenditure + Salary)</span>
                  <span>{money(totals.totalCosts)}</span>
                </div>
              </article>
              {footer(2)}
            </div>

            {/* ================= PAGE 3 : results ================= */}
            <div className="rvy-page">
              <article className="rvr-sheet rvy-sheet">
                {runningHeader("RESULTS \u2014 NET INCOME AND KEY RATIOS")}

                {page([
                  bar("Net Income Walk"),
                  row("Total Final Revenue", (d) => d.totalFinal),
                  row("Add: Interest Received", (d) => d.interest),
                  row("Less: Other Expenditure", (d) => d.otherExpenditure, { indent: true }),
                  row("Less: Depreciation", (d) => d.depreciation, { indent: true }),
                  row("Less: Income Tax", (d) => d.incomeTax, { indent: true }),
                  row("Less: Director Salary", (d) => d.directorSalary, { indent: true }),
                  row("Less: Key Executive Salary", (d) => d.keyExecutiveSalary, { indent: true }),
                  row("NET INCOME", (d) => d.netIncome, { strong: true }),

                  bar("Net Income Breakdown"),
                  row("TDS", (d) => d.tds),
                  row("Director", (d) => d.director),
                  row("Key Expenses", (d) => d.keyExpenses),
                  row("Lead Generation", (d) => d.leadGeneration),
                  row("Net Amount", (d) => d.breakdownNet, { strong: true }),

                  bar("Key Ratios"),
                  ratioRow(
                    "Total Costs as % of Revenue",
                    (d) => (d.totalRevenue > 0 ? (d.totalCosts / d.totalRevenue) * 100 : NaN),
                    totals.totalRevenue > 0 ? (totals.totalCosts / totals.totalRevenue) * 100 : NaN
                  ),
                  ratioRow(
                    "Net Margin (Net Income / Revenue incl. Interest)",
                    (d) => (d.totalRevenueWithInterest > 0 ? (d.netIncome / d.totalRevenueWithInterest) * 100 : NaN),
                    totals.totalRevenueWithInterest > 0 ? (totals.netIncome / totals.totalRevenueWithInterest) * 100 : NaN
                  ),
                ])}

                <div className="rvr-result rvy-push">
                  <div>
                    <strong>CUMULATIVE NET INCOME ({first} &ndash; {last})</strong>
                    <small>Total Revenue + Interest Received &minus; Total Expenditure &minus; Total Salary, summed over all years</small>
                  </div>
                  <span>{money(totals.netIncome)}</span>
                </div>
              </article>
              {footer(3)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default AllYearsRevenueReport;
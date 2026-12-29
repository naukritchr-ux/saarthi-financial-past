import React, { useRef, useState } from "react";
import html2pdf from "html2pdf.js";
import "./RevenueReport.css";

/* =========================================================
   ANNUAL FINANCIAL REPORT  (form SF-REV-01)
   Pure presentation: every figure is calculated here from the
   values passed in, using the same formulas as the Revenue page.
========================================================= */

const REPORT_COMPANY = "Talent Corner H.R. Services Pvt. Ltd.";
const REPORT_LOGO_TEXT = "TC";
const REPORT_FORM_CODE = "SF-REV-01 (Annual Financial Report)";

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function money(value) {
  if (value === null || value === undefined) return "\u2014";

  const amount = toNumber(value);
  const text = Math.abs(amount).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  return `${amount < 0 ? "-" : ""}\u20B9${text}`;
}

function percent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : "\u2014";
}

// "FY 2025-2026" -> { from: "Apr 2025", through: "Mar 2026" }
function financialYearRange(year) {
  const match = String(year || "").match(/(\d{4})\D+(\d{4})/);

  if (!match) return { from: "\u2014", through: "\u2014" };

  return { from: `Apr ${match[1]}`, through: `Mar ${match[2]}` };
}

function generatedDate() {
  return new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function RevenueReport({ financialYears = [], year, onYearChange, values = {}, previous = null }) {
  const v = (key) => toNumber(values[key]);

  /* ---------- business lines ---------- */

  const lines = [
    {
      name: "Recruit.",
      revenue: v("recruitmentRevenue"),
      direct: v("recruitmentExpenditure"),
      salary: v("recruitmentSalary"),
    },
    {
      name: "Franchisee",
      revenue: v("franchiseeRevenue"),
      direct: v("franchiseeExpenditure"),
      salary: v("franchiseeSalary"),
    },
    {
      name: "Job portal",
      revenue: v("jobPortalRevenue"),
      direct: v("jobPortalExpenditure"),
      salary: null, // Job portal has no salary field
    },
  ].map((line) => ({
    ...line,
    final: line.revenue - line.direct - (line.salary || 0),
  }));

  /* ---------- totals (same formulas as the Revenue page) ---------- */

  const interest = v("interestReceived");
  const other = v("otherExpenditure");
  const depreciation = v("depreciation");
  const incomeTax = v("incomeTax");
  const directorSalary = v("directorSalary");
  const keyExecutiveSalary = v("keyExecutiveSalary");

  const totalRevenue = lines.reduce((sum, line) => sum + line.revenue, 0);
  const totalFinal = lines.reduce((sum, line) => sum + line.final, 0);

  const totalSalary =
    v("recruitmentSalary") +
    v("franchiseeSalary") +
    directorSalary +
    keyExecutiveSalary;

  const totalExpenditure =
    v("recruitmentExpenditure") +
    v("franchiseeExpenditure") +
    v("jobPortalExpenditure") +
    other +
    depreciation +
    incomeTax;

  const totalCosts = totalExpenditure + totalSalary;
  const totalRevenueWithInterest = totalRevenue + interest;

  const netIncome =
    totalFinal +
    interest -
    other -
    depreciation -
    incomeTax -
    directorSalary -
    keyExecutiveSalary;

  const breakdownNet =
    v("tds") + v("director") + v("keyExpenses") + v("leadGeneration");

  const costPercent = totalRevenue > 0 ? (totalCosts / totalRevenue) * 100 : NaN;
  const netMargin = totalRevenueWithInterest > 0 ? (netIncome / totalRevenueWithInterest) * 100 : NaN;

  const range = financialYearRange(year);
  const change = (now, before) =>
    before > 0 ? `${now >= before ? "+" : ""}${percent(((now - before) / before) * 100)}` : "\u2014";

  const sheetRef = useRef(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  // Creates the PDF file directly in the browser (no print window), so it
  // also works inside sandboxed previews where window.print() is blocked.
  async function handleDownload() {
    if (!sheetRef.current || !year) return;

    setIsDownloading(true);
    setDownloadError("");

    try {
      const worker = html2pdf()
        .set({
          margin: 8, // mm
          filename: `Annual-Financial-Report-${year.replace(/\s+/g, "-")}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            scrollX: 0,
            scrollY: 0,
          },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(sheetRef.current);

      // Place the whole form on exactly one A4 page, shrinking it if needed,
      // so a row is never split and "Page 1 of 1" stays true.
      await worker.toPdf();
      const canvas = await worker.get("canvas");
      const pdf = await worker.get("pdf");
      const oldPages = pdf.internal.getNumberOfPages();
      pdf.addPage();
      for (let page = 0; page < oldPages; page += 1) pdf.deletePage(1);
      const ratio = Math.min(194 / canvas.width, 281 / canvas.height);
      const width = canvas.width * ratio;
      pdf.addImage(
        canvas.toDataURL("image/jpeg", 0.98), "JPEG",
        (210 - width) / 2, 8, width, canvas.height * ratio
      );
      await worker.save();
    } catch (error) {
      console.error("Failed to create the Annual Financial Report PDF:", error);
      setDownloadError("The PDF could not be created. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section className="rvr-wrap" aria-label="Annual financial report">
      {/* ---------- filter + download (the form itself is not shown) ---------- */}
      <div className="rvr-download">
        <div className="rvr-download-text">
          <strong>Annual Financial Report</strong>
          <small>
            Choose a financial year and download the report as a PDF file.
          </small>
        </div>

        <div className="rvr-download-actions">
          <label htmlFor="report-financial-year">Financial year</label>
          <select
            id="report-financial-year"
            aria-label="Report financial year"
            value={year || ""}
            onChange={(event) => onYearChange && onYearChange(event.target.value)}
            disabled={!financialYears.length}
          >
            {financialYears.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="rvr-print"
            onClick={handleDownload}
            disabled={!year || isDownloading}
          >
            {isDownloading ? "Preparing PDF..." : "Download PDF"}
          </button>
        </div>

        {!financialYears.length && (
          <p className="rvr-empty">No financial year available yet.</p>
        )}

        {downloadError && (
          <p className="rvr-empty rvr-error" role="alert">
            {downloadError}
          </p>
        )}
      </div>

      {/* Hidden off-screen; only shown by the print stylesheet. */}
      <div className="rvr-offscreen" aria-hidden="true">
      {year && (
        <div className="rvr-pdf-page" ref={sheetRef}>
        <article className="rvr-sheet">
          <div className="rvr-inner">
            {/* ---------- title block ---------- */}
            <header className="rvr-title">
              <div className="rvr-logo" aria-hidden="true">
                {REPORT_LOGO_TEXT}
              </div>
              <div>
                <p className="rvr-company-caps">{REPORT_COMPANY.toUpperCase()}</p>
                <p className="rvr-sub-caps">REVENUE REPORT</p>
                <h1>ANNUAL FINANCIAL REPORT</h1>
              </div>
            </header>

            <div className="rvr-info rvr-info-1">
              <div>
                <small>Company Name</small>
                <strong>{REPORT_COMPANY}</strong>
              </div>
              <div className="rvr-right">
                <small>Financial Year</small>
                <strong>{year}</strong>
              </div>
            </div>

            <div className="rvr-info rvr-info-2">
              <div>
                <small>Financial Year — From</small>
                <strong>{range.from}</strong>
              </div>
              <div>
                <small>Through</small>
                <strong>{range.through}</strong>
              </div>
              <div>
                <small>Generated</small>
                <strong>{generatedDate()}</strong>
              </div>
            </div>

            {/* ---------- revenue / business lines ---------- */}
            <div className="rvr-split rvr-split-top">
              <div className="rvr-col">
                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section">
                      <th colSpan={2}>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td>Recruitment Revenue</td><td className="rvr-num">{money(lines[0].revenue)}</td></tr>
                    <tr><td>Franchisee Revenue</td><td className="rvr-num">{money(lines[1].revenue)}</td></tr>
                    <tr><td>Job portal Revenue</td><td className="rvr-num">{money(lines[2].revenue)}</td></tr>
                    <tr className="rvr-strong"><td>Total Revenue</td><td className="rvr-num">{money(totalRevenue)}</td></tr>
                  </tbody>
                </table>

                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section"><th colSpan={2}>Other Income</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Interest Received</td><td className="rvr-num">{money(interest)}</td></tr>
                    <tr className="rvr-strong"><td>Total Other Income</td><td className="rvr-num">{money(interest)}</td></tr>
                  </tbody>
                </table>

                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section"><th colSpan={2}>Salary</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Recruitment Salary</td><td className="rvr-num">{money(v("recruitmentSalary"))}</td></tr>
                    <tr><td>Franchisee Salary</td><td className="rvr-num">{money(v("franchiseeSalary"))}</td></tr>
                    <tr><td>Director Salary</td><td className="rvr-num">{money(directorSalary)}</td></tr>
                    <tr><td>Key Executive Salary</td><td className="rvr-num">{money(keyExecutiveSalary)}</td></tr>
                    <tr className="rvr-strong"><td>Total Salary</td><td className="rvr-num">{money(totalSalary)}</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="rvr-col">
                <table className="rvr-table rvr-lines">
                  <thead>
                    <tr className="rvr-section rvr-left-head">
                      <th>Business Line Results</th>
                      {lines.map((line) => (
                        <th key={line.name}>{line.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Revenue</td>
                      {lines.map((line) => (
                        <td key={line.name} className="rvr-num">{money(line.revenue)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Direct Expenditure</td>
                      {lines.map((line) => (
                        <td key={line.name} className="rvr-num">{money(line.direct)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Salary</td>
                      {lines.map((line) => (
                        <td key={line.name} className="rvr-num">{money(line.salary)}</td>
                      ))}
                    </tr>
                    <tr className="rvr-strong">
                      <td>Final Revenue</td>
                      {lines.map((line) => (
                        <td key={line.name} className="rvr-num">{money(line.final)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Revenue vs previous year</td>
                      {lines.map((line, i) => (
                        <td key={line.name} className="rvr-num">{change(line.revenue, previous?.revenue[i])}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Result</td>
                      {lines.map((line) => (
                        <td key={line.name} className={`rvr-num ${line.final < 0 ? "rvr-loss" : ""}`}>{line.final < 0 ? "LOSS" : "Profit"}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>

                <table className="rvr-table rvr-walk">
                  <tbody>
                    <tr><td>Total Final Revenue (all business lines)</td><td className="rvr-num">{money(totalFinal)}</td></tr>
                    <tr><td>Add: Interest Received</td><td className="rvr-num">{money(interest)}</td></tr>
                    <tr><td className="rvr-indent">Less: Other Expenditure</td><td className="rvr-num">{money(other)}</td></tr>
                    <tr><td className="rvr-indent">Less: Depreciation</td><td className="rvr-num">{money(depreciation)}</td></tr>
                    <tr><td className="rvr-indent">Less: Income Tax</td><td className="rvr-num">{money(incomeTax)}</td></tr>
                    <tr><td className="rvr-indent">Less: Director Salary</td><td className="rvr-num">{money(directorSalary)}</td></tr>
                    <tr><td className="rvr-indent">Less: Key Executive Salary</td><td className="rvr-num">{money(keyExecutiveSalary)}</td></tr>
                    <tr className="rvr-strong"><td>NET INCOME</td><td className="rvr-num">{money(netIncome)}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* ---------- total revenue banner ---------- */}
            <div className="rvr-banner">
              <span>TOTAL REVENUE (Revenue + Interest Received)</span>
              <span>{money(totalRevenueWithInterest)}</span>
            </div>

            {/* ---------- expenditure / breakdown ---------- */}
            <div className="rvr-split rvr-split-bottom">
              <div className="rvr-col">
                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section"><th colSpan={2}>Expenditure</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Recruitment Expenditure</td><td className="rvr-num">{money(v("recruitmentExpenditure"))}</td></tr>
                    <tr><td>Franchisee Expenditure</td><td className="rvr-num">{money(v("franchiseeExpenditure"))}</td></tr>
                    <tr><td>Job portal Expenditure</td><td className="rvr-num">{money(v("jobPortalExpenditure"))}</td></tr>
                    <tr><td>Other Expenditure</td><td className="rvr-num">{money(other)}</td></tr>
                    <tr><td>Depreciation</td><td className="rvr-num">{money(depreciation)}</td></tr>
                    <tr><td>Income Tax</td><td className="rvr-num">{money(incomeTax)}</td></tr>
                    <tr className="rvr-strong"><td>Total Expenditure</td><td className="rvr-num">{money(totalExpenditure)}</td></tr>
                  </tbody>
                </table>

                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section"><th colSpan={2}>Cost Totals</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Total Expenditure</td><td className="rvr-num">{money(totalExpenditure)}</td></tr>
                    <tr><td>Total Salary</td><td className="rvr-num">{money(totalSalary)}</td></tr>
                    <tr className="rvr-strong"><td>Total Costs</td><td className="rvr-num">{money(totalCosts)}</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="rvr-col">
                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section"><th colSpan={2}>Net Income Breakdown</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>TDS</td><td className="rvr-num">{money(v("tds"))}</td></tr>
                    <tr><td>Director</td><td className="rvr-num">{money(v("director"))}</td></tr>
                    <tr><td>Key Expenses</td><td className="rvr-num">{money(v("keyExpenses"))}</td></tr>
                    <tr><td>Lead Generation</td><td className="rvr-num">{money(v("leadGeneration"))}</td></tr>
                    <tr className="rvr-strong"><td>Net Amount</td><td className="rvr-num">{money(breakdownNet)}</td></tr>
                  </tbody>
                </table>

                <table className="rvr-table">
                  <thead>
                    <tr className="rvr-section"><th colSpan={2}>Summary</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Total Revenue (incl. Interest)</td><td className="rvr-num">{money(totalRevenueWithInterest)}</td></tr>
                    <tr><td>Total Costs</td><td className="rvr-num">{money(totalCosts)}</td></tr>
                    <tr className="rvr-strong"><td>Net Income</td><td className="rvr-num">{money(netIncome)}</td></tr>
                    <tr><td>Net Income vs {previous?.year || "previous year"}</td><td className="rvr-num">{change(netIncome, previous?.netIncome)}</td></tr>
                    <tr><td>Total Costs as % of Revenue</td><td className="rvr-num">{percent(costPercent)}</td></tr>
                    <tr><td>Net Margin (Net Income ÷ Total Revenue incl. Interest)</td><td className="rvr-num">{percent(netMargin)}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* ---------- result ---------- */}
            <div className="rvr-result">
              <div>
                <strong>NET INCOME FOR THE FINANCIAL YEAR</strong>
                <small>
                  Total Revenue + Interest Received − Total Expenditure − Total Salary
                </small>
              </div>
              <span>{money(netIncome)}</span>
            </div>
          </div>
        </article>

        <footer className="rvr-footer">
          <span>{REPORT_FORM_CODE}</span>
          <span>All amounts in ₹ · Page 1 of 1</span>
        </footer>
        </div>
      )}
      </div>
    </section>
  );
}

export default RevenueReport;
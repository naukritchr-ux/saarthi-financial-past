// ======================================================
// TAX RETURN SUMMARY - PRINTABLE REPORTS
// ------------------------------------------------------
// All printable report formats for the Tax Return Summary
// page live here. They were previously built inside
// frontend/src/pages/TaxReturnSummary/TaxReturnSummary.jsx.
//
// Each report is returned as a complete HTML page that
// opens the browser print dialog (Save as PDF) on load.
//
//   POST /api/tax-return-summary/print/record   -> single record report
//   POST /api/tax-return-summary/print/records  -> filtered records list
// ======================================================

// ------------------------------
// COMMON HELPERS
// ------------------------------

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const money = (value) =>
  `₹${num(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const escapeHtml = (value) => {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value ?? "").replace(/[&<>"']/g, (character) => entities[character]);
};

// A taxpayer is identified by PAN when available, otherwise by exact name.
const taxpayerKey = (record) =>
  String(record.pan || "").trim().toUpperCase() ||
  `name:${String(record.name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")}`;

// Return records = every saved entry. Unique taxpayers = distinct taxpayers.
const taxpayerStats = (list) => ({
  returnRecords: list.length,
  uniqueTaxpayers: new Set(list.map(taxpayerKey)).size,
});

const pdfField = (label, value) => `
  <div class="pdf-field">
    <span class="pdf-label">${escapeHtml(label)}</span>
    <span class="pdf-value">${escapeHtml(value || "—")}</span>
  </div>
`;

// ------------------------------
// PAGE TEMPLATE (shared by every report)
// ------------------------------

const renderReportPage = ({ title, content, landscape = false }) => {
  const generatedDate = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
  });

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page {
        size: A4 ${landscape ? "landscape" : "portrait"};
        margin: 14mm;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        color: #243247;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 11px;
        line-height: 1.5;
        background: #ffffff;
      }

      .pdf-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px;
        margin-bottom: 22px;
        color: #ffffff;
        background: #172f4d;
        border-bottom: 4px solid #c4a15a;
      }

      .pdf-brand {
        font-size: 19px;
        font-weight: 700;
        letter-spacing: 0.5px;
      }

      .pdf-subtitle {
        margin-top: 3px;
        color: #e8d9b7;
        font-size: 10px;
      }

      .pdf-generated {
        text-align: right;
        color: #ffffff;
        font-size: 9px;
      }

      h2 {
        margin: 20px 0 10px;
        padding-bottom: 7px;
        color: #172f4d;
        font-size: 13px;
        border-bottom: 1px solid #d9c79e;
      }

      .pdf-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 9px 18px;
      }

      .pdf-field {
        padding: 7px 9px;
        background: #f6f7f9;
        border: 1px solid #e7e9ed;
        border-radius: 3px;
        overflow-wrap: anywhere;
      }

      .pdf-label {
        display: block;
        margin-bottom: 2px;
        color: #657286;
        font-size: 9px;
      }

      .pdf-value {
        color: #172f4d;
        font-size: 11px;
        font-weight: 700;
      }

      .pdf-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 9px;
      }

      .pdf-table th {
        padding: 8px 6px;
        color: #ffffff;
        text-align: left;
        background: #172f4d;
      }

      .pdf-table td {
        padding: 7px 6px;
        border-bottom: 1px solid #e3e6eb;
        vertical-align: top;
      }

      .pdf-table tr:nth-child(even) td {
        background: #f6f7f9;
      }

      .pdf-footer {
        margin-top: 24px;
        padding-top: 8px;
        color: #7b8491;
        font-size: 9px;
        text-align: center;
        border-top: 1px solid #dfe3e8;
      }

      .pdf-note {
        margin-top: 12px;
        color: #6b7280;
        font-size: 9px;
      }

      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .pdf-header,
        .pdf-table th {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
    </style>
  </head>

  <body>
    <header class="pdf-header">
      <div>
        <div class="pdf-brand">SAARTHI FINANCIAL</div>
        <div class="pdf-subtitle">Tax Return Summary · Tax Ledger</div>
      </div>
      <div class="pdf-generated">
        <strong>${escapeHtml(title)}</strong><br />
        Generated: ${escapeHtml(generatedDate)}
      </div>
    </header>

    ${content}

    <footer class="pdf-footer">
      Saarthi Financial · Tax Return Summary
    </footer>

    <script>
      window.onload = function () {
        window.focus();
        window.print();
      };
    </script>
  </body>
</html>`;
};

// ------------------------------
// REPORT 1: SINGLE RECORD
// ------------------------------

const buildRecordReport = (record = {}) => {
  const content = `
    <h2>Taxpayer Information</h2>
    <div class="pdf-grid">
      ${pdfField("Category", record.dataCategory)}
      ${pdfField("Taxpayer Name", record.name)}
      ${pdfField("PAN", record.pan)}
      ${pdfField("Financial Year", record.financialYear)}
      ${pdfField("Assessment Year", record.assessmentYear)}
      ${pdfField("Acknowledgement Number", record.acknowledgementNumber)}
      ${pdfField("ITR Form Type", record.formType)}
      ${pdfField("Filing Status", record.filingStatus)}
      ${pdfField("ITR Filing Date", record.itrFilingDate)}
    </div>

    <h2>Income and Tax Details</h2>
    <div class="pdf-grid">
      ${pdfField("Gross Income", money(record.grossIncome))}
      ${pdfField("Tax Payable", money(record.taxPayable))}
      ${pdfField("TDS Claimed", money(record.tdsClaim))}
      ${pdfField("Expected Refund / (Tax Payable)", money(record.refundDue))}
      ${pdfField("Refund Process", record.refundProcess)}
    </div>

    <h2>Assessment Details</h2>
    <div class="pdf-grid">
      ${pdfField("Order Type", record.orderType)}
      ${pdfField("Date of Order", record.dateOfOrder)}
      ${pdfField("Total Assessed Income", money(record.totalAssessedIncome))}
      ${pdfField("Total Tax Payable as Assessed", money(record.totalAssessedTaxPayable))}
      ${pdfField("TDS Credit", money(record.tdsCredit))}
      ${pdfField("Refund Amount Before Interest", money(record.refundAmountBeforeInterest))}
      ${pdfField("Interest", money(record.interest))}
      ${pdfField(
        "Net Refund Amount",
        money(num(record.refundAmountBeforeInterest) + num(record.interest))
      )}
    </div>

    <p class="pdf-note">
      This document is generated from the saved Tax Return Summary record.
    </p>
  `;

  return renderReportPage({
    title: `Tax Return Summary - ${record.name || "Taxpayer"}`,
    content,
    landscape: false,
  });
};

// ------------------------------
// REPORT 2: FILTERED RECORDS LIST
// ------------------------------

const buildRecordsListReport = (records = [], category = "") => {
  const rows = records
    .map(
      (record) => `
    <tr>
      <td>${escapeHtml(record.name || "—")}</td>
      <td>${escapeHtml(record.pan || "—")}</td>
      <td>${escapeHtml(record.financialYear || "—")}</td>
      <td>${escapeHtml(record.assessmentYear || "—")}</td>
      <td>${escapeHtml(record.acknowledgementNumber || "—")}</td>
      <td>${escapeHtml(record.formType || "—")}</td>
      <td>${escapeHtml(record.filingStatus || "—")}</td>
      <td>${escapeHtml(money(record.grossIncome))}</td>
      <td>${escapeHtml(money(record.taxPayable))}</td>
      <td>${escapeHtml(money(record.tdsClaim))}</td>
      <td>${escapeHtml(money(record.refundDue))}</td>
    </tr>
  `
    )
    .join("");

  const stats = taxpayerStats(records);

  const content = `
    <h2>Taxpayer Records · ${escapeHtml(category)}</h2>
    <p>
      Total records: <strong>${stats.returnRecords}</strong> ·
      Unique taxpayers: <strong>${stats.uniqueTaxpayers}</strong>
    </p>

    <table class="pdf-table">
      <thead>
        <tr>
          <th>Taxpayer</th>
          <th>PAN</th>
          <th>FY</th>
          <th>AY</th>
          <th>Acknowledgement No.</th>
          <th>ITR Form</th>
          <th>Status</th>
          <th>Gross Income</th>
          <th>Tax Payable</th>
          <th>TDS Claimed</th>
          <th>Expected Refund / (Tax Payable)</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <p class="pdf-note">
      This report includes only the records matching the currently selected search and filters.
    </p>
  `;

  return renderReportPage({
    title: `Taxpayer Records Report - ${category}`,
    content,
    landscape: true,
  });
};

// ------------------------------
// EXPRESS HANDLERS
// ------------------------------

const sendHtml = (res, html) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(200).send(html);
};

const printRecordReport = (req, res) => {
  try {
    const record = req.body?.record || req.body?.data;

    if (!record || typeof record !== "object") {
      return res.status(400).json({
        success: false,
        message: "A record is required to generate the report.",
      });
    }

    return sendHtml(res, buildRecordReport(record));
  } catch (error) {
    console.error("Record report error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate the record report.",
      error: error.message,
    });
  }
};

const printRecordsListReport = (req, res) => {
  try {
    const records = req.body?.records;
    const category = req.body?.category || "";

    if (!Array.isArray(records) || !records.length) {
      return res.status(400).json({
        success: false,
        message: "There are no records available to export.",
      });
    }

    return sendHtml(res, buildRecordsListReport(records, category));
  } catch (error) {
    console.error("Records list report error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate the records report.",
      error: error.message,
    });
  }
};

module.exports = {
  buildRecordReport,
  buildRecordsListReport,
  printRecordReport,
  printRecordsListReport,
};

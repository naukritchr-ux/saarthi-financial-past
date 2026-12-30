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
// One counted return per taxpayer per year: revised replaces original,
// then the latest filing date wins.
const countedRows = (rows) => {
  const key = (r) =>
    `${r.pan && r.pan !== "-" ? r.pan.trim().toUpperCase() : String(r.name || "").trim().toLowerCase().replace(/\s+/g, " ")}|${r.fy}`;
  const revised = (r) => r.revised || /revis/i.test(String(r.filingStatus || ""));
  const time = (r) => new Date(r.filingDate || 0).getTime() || 0;
  const best = new Map();
  rows.forEach((r) => {
    const current = best.get(key(r));
    if (!current || (revised(r) && !revised(current)) || (revised(r) === revised(current) && time(r) >= time(current))) {
      best.set(key(r), r);
    }
  });
  return rows.filter((r) => best.get(key(r)) === r);
};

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


// ======================================================
// TALENT CORNER PDF REPORTS (pdfkit, A4 portrait)
// ------------------------------------------------------
//   createReportDocument   -> starts the PDF response
//   renderSummaryReport    -> "Tax Return Summary Report"
//   renderComputationReport-> "Income Tax Computation"
//
// Used by buildTalentCornerSummaryPdf / buildTalentCornerComputationPdf
// in taxReturnSummaryController.js. Everything is driven by rows read
// from the tax_return_summary table.
// ======================================================

const {
  createReportDocument,
  renderSummaryReport,
  renderComputationReport,
  renderRecordReport,
  renderTaxpayerSummaryReport,
  renderDoshiOverallReport,
  renderDoshiMemberReport,
  renderDoshiYearReport,
  renderDoshiReturnReport,
} = (() => {
  const PDFDocument = require("pdfkit");

  const COMPANY_PROFILE = {
    name: "Talent Corner HR Services Pvt. Ltd.",
    status: "Domestic Company - Public, Not Substantially Interested; Resident",
    dateOfIncorporation: "26/04/2007",
    natureOfBusiness: "Recruitment Agent",
    gstNo: "27AACCT6635P1ZP",
  };

  const C = {
    slate: "#E3E8EE",
    label: "#EEF3F8",
    greyBg: "#F3F4F6",
    grid: "#B8C0CC",
    rule: "#B8C0CC",
    border: "#D1D5DB",
    ink: "#1F2937",
    text: "#282828",
    muted: "#6B7280",
    teal: "#0F766E",
    black: "#111111",
  };

  const PAGE = { margin: 40, top: 52, bottomLimit: 58 };

  // ---- formatting -------------------------------------------------------
  const toNumber = (value) => {
    if (value === null || value === undefined || value === "") return 0;
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  };
  const hasValue = (value) => value !== null && value !== undefined && value !== "";
  const pick = (record, ...keys) => {
    for (const key of keys) if (hasValue(record?.[key])) return record[key];
    return null;
  };
  const rnum = (record, ...keys) => toNumber(pick(record, ...keys));

  const grouped = (n) =>
    Math.abs(Math.round(n)).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  const inr = (n) => (Math.round(n) < 0 ? `(${grouped(n)})` : grouped(n));

  const dmy = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  };

  const previousYearRange = (fy) => {
    const start = parseInt(String(fy || "").slice(0, 4), 10);
    return Number.isFinite(start)
      ? `01/04/${start} To 31/03/${start + 1}`
      : String(fy || "-");
  };
  const fyStart = (fy) => parseInt(String(fy || "").slice(0, 4), 10) || 0;

  const shortOrderType = (value) => {
    const text = String(value || "").trim();
    if (!text) return "-";
    return /143\s*\(\s*1\s*\)/.test(text) ? "143(1)" : text;
  };

  // Talent Corner records keep the company profile rows in the reports.
  const isTalentCornerRecord = (raw) =>
    /talent\s*corner/i.test(String(pick(raw, "data_category", "dataCategory") || "")) ||
    /talent\s*corner/i.test(String(pick(raw, "name", "taxpayer_name") || ""));

  // ---- record reader (database row -> report shape) ---------------------
  const readRecord = (r) => {
    const grossIncome = rnum(r, "gross_income", "grossIncome");
    const taxPayable = rnum(r, "tax_payable", "taxPayable");
    const tdsClaimed = rnum(r, "tds_claim", "tdsClaim");
    const assessed = {
      orderType: pick(r, "order_type", "orderType"),
      orderDate: pick(r, "date_of_order", "dateOfOrder"),
      income: rnum(r, "income_assessment", "total_assessed_income", "totalAssessedIncome"),
      tax: rnum(r, "income_tax", "total_assessed_tax_payable", "totalAssessedTaxPayable"),
      tdsCredit: rnum(r, "tds_credit", "tdsCredit"),
      refundBeforeInterest: rnum(
        r,
        "refund_amount",
        "refund_amount_before_interest",
        "refundAmountBeforeInterest"
      ),
      interest: rnum(r, "interest"),
    };
    assessed.netRefund = assessed.refundBeforeInterest + assessed.interest;
    assessed.recorded =
      hasValue(assessed.orderType) ||
      hasValue(assessed.orderDate) ||
      assessed.income !== 0 ||
      assessed.tax !== 0 ||
      assessed.tdsCredit !== 0 ||
      assessed.refundBeforeInterest !== 0 ||
      assessed.interest !== 0;

    return {
      name: pick(r, "name", "taxpayer_name") || COMPANY_PROFILE.name,
      pan: pick(r, "pan") || "-",
      fy: pick(r, "financial_year", "financialYear") || "-",
      ay: pick(r, "assessment_year", "assessmentYear") || "-",
      filingDate: pick(r, "itr_filing_date", "itrFilingDate", "filing_date"),
      filingStatus: pick(r, "filing_status", "filingStatus"),
      formType: pick(r, "form_type", "formType"),
      acknowledgementNumber: pick(r, "acknowledgement_number", "acknowledgementNumber"),
      grossIncome,
      taxPayable,
      tdsClaimed,
      expectedRefund: tdsClaimed - taxPayable,
      assessed,
    };
  };

  // ---- document + page furniture ----------------------------------------
  const createReportDocument = (res, filename) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: {
        top: PAGE.top,
        bottom: PAGE.bottomLimit,
        left: PAGE.margin,
        right: PAGE.margin,
      },
      bufferPages: true,
      info: { Title: filename.replace(/\.pdf$/i, "").replace(/_/g, " ") },
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    doc.pipe(res);
    return doc;
  };

  const contentWidth = (doc) => doc.page.width - PAGE.margin * 2;

  // Header bar + footer on every buffered page.
  const stampPageFurniture = (
    doc,
    headerLeft,
    headerRightForPage,
    preparedFor = COMPANY_PROFILE.name
  ) => {
    const range = doc.bufferedPageRange();
    const total = range.count;

    for (let i = 0; i < total; i += 1) {
      doc.switchToPage(range.start + i);
      const { width, height } = doc.page;
      const savedBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // allow drawing inside the footer zone

      doc.save();
      doc.rect(0, 0, width, 26).fill(C.slate);
      doc.fillColor(C.ink).font("Helvetica").fontSize(8);
      doc.text(typeof headerLeft === "function" ? headerLeft(i) : headerLeft, PAGE.margin, 9, {
        width: width / 2 - PAGE.margin,
        lineBreak: false,
      });
      doc.text(headerRightForPage(i), width / 2, 9, {
        width: width / 2 - PAGE.margin,
        align: "right",
        lineBreak: false,
      });

      doc
        .moveTo(PAGE.margin, height - 40)
        .lineTo(width - PAGE.margin, height - 40)
        .lineWidth(0.6)
        .strokeColor(C.border)
        .stroke();
      doc.fillColor(C.muted).font("Helvetica").fontSize(7.5);
      doc.text(
        `Confidential - prepared for ${preparedFor}  |  Source: saved Tax Return Summary records`,
        PAGE.margin,
        height - 30,
        { width: width - PAGE.margin * 2 - 80, lineBreak: false }
      );
      doc.text(`Page ${i + 1} of ${total}`, width - PAGE.margin - 80, height - 30, {
        width: 80,
        align: "right",
        lineBreak: false,
      });
      doc.restore();

      doc.page.margins.bottom = savedBottom;
    }
  };

  const ensureSpace = (doc, needed) => {
    if (doc.y + needed > doc.page.height - PAGE.bottomLimit) {
      doc.addPage();
      doc.y = PAGE.top;
    }
  };

  const drawTitle = (doc, title) => {
    const y = doc.y;
    doc
      .fillColor(C.ink)
      .font("Helvetica-Bold")
      .fontSize(24)
      .text(title, PAGE.margin, y, { width: contentWidth(doc), align: "center" });
    const ruleY = y + 36;
    doc
      .moveTo(PAGE.margin, ruleY)
      .lineTo(doc.page.width - PAGE.margin, ruleY)
      .lineWidth(1.2)
      .strokeColor(C.rule)
      .stroke();
    doc.y = ruleY + 14;
  };

  const drawHeading = (doc, text, subtitle) => {
    ensureSpace(doc, subtitle ? 60 : 44);
    const y0 = doc.y;
    doc
      .fillColor(C.ink)
      .font("Helvetica-Bold")
      .fontSize(15)
      .text(text, PAGE.margin, y0, { width: contentWidth(doc) });
    let y = y0 + 22;
    if (subtitle) {
      doc
        .fillColor(C.muted)
        .font("Helvetica")
        .fontSize(8)
        .text(subtitle, PAGE.margin, y, { width: contentWidth(doc) });
      y += 16;
    }
    doc.y = y;
  };

  const drawNote = (doc, text) => {
    doc.font("Helvetica").fontSize(8);
    const h = doc.heightOfString(text, { width: contentWidth(doc) });
    ensureSpace(doc, h + 10);
    const y0 = doc.y;
    doc.fillColor(C.muted).text(text, PAGE.margin, y0 + 4, { width: contentWidth(doc) });
    doc.y = y0 + 4 + h + 10;
  };

  // ---- table engines ----------------------------------------------------
  const drawTable = (
    doc,
    { columns, header, rows, fontSize = 8, padY = 6, headerPadY = 6 }
  ) => {
    const x0 = PAGE.margin;
    const total = contentWidth(doc);
    const widths = columns.map((c) => c.w * total);
    const padX = 7;

    const measure = (cells, bold, size) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
      return Math.max(
        ...cells.map((text, i) =>
          doc.heightOfString(String(text ?? ""), { width: widths[i] - padX * 2 })
        )
      );
    };

    const paintRow = (y, h, cells, opts) => {
      let x = x0;
      cells.forEach((text, i) => {
        const w = widths[i];
        if (opts.fill) doc.rect(x, y, w, h).fill(opts.fill);
        doc.lineWidth(0.6).strokeColor(C.grid).rect(x, y, w, h).stroke();

        const color = (opts.colColors && opts.colColors[i]) || opts.color || C.text;
        doc
          .fillColor(color)
          .font(opts.bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(opts.size);
        const t = String(text ?? "");
        const th = doc.heightOfString(t, { width: w - padX * 2 });
        doc.text(t, x + padX, y + (h - th) / 2, {
          width: w - padX * 2,
          align: columns[i].align || "left",
        });
        x += w;
      });
    };

    const drawHeader = () => {
      const h = measure(header, true, fontSize) + headerPadY * 2;
      ensureSpace(doc, h + 24);
      const y = doc.y;
      paintRow(y, h, header, { bold: true, fill: C.slate, color: C.ink, size: fontSize });
      doc.y = y + h; // text() moves doc.y, so always reset it explicitly
    };

    drawHeader();

    rows.forEach((row) => {
      const h = measure(row.cells, row.bold, fontSize) + padY * 2;
      if (doc.y + h > doc.page.height - PAGE.bottomLimit) {
        doc.addPage();
        doc.y = PAGE.top;
        drawHeader();
      }
      const y = doc.y;
      paintRow(y, h, row.cells, { ...row, size: fontSize });
      if (row.topRule) {
        doc
          .moveTo(x0, y)
          .lineTo(x0 + total, y)
          .lineWidth(1.4)
          .strokeColor(C.black)
          .stroke();
      }
      doc.y = y + h;
    });
  };

  const drawDetailsTable = (doc, rows) => {
    const x0 = PAGE.margin;
    const total = contentWidth(doc);
    const widths = [0.17, 0.34, 0.17, 0.32].map((f) => f * total);
    const padX = 7;
    const size = 8;

    rows.forEach((cells) => {
      doc.font("Helvetica-Bold").fontSize(size);
      const hLabel = Math.max(
        doc.heightOfString(cells[0], { width: widths[0] - padX * 2 }),
        doc.heightOfString(cells[2], { width: widths[2] - padX * 2 })
      );
      doc.font("Helvetica").fontSize(size);
      const hValue = Math.max(
        doc.heightOfString(cells[1], { width: widths[1] - padX * 2 }),
        doc.heightOfString(cells[3], { width: widths[3] - padX * 2 })
      );
      const h = Math.max(hLabel, hValue) + 12;

      ensureSpace(doc, h + 4);
      let x = x0;
      const y = doc.y;
      cells.forEach((text, i) => {
        const isLabel = i % 2 === 0;
        if (isLabel) doc.rect(x, y, widths[i], h).fill(C.label);
        doc.lineWidth(0.6).strokeColor(C.grid).rect(x, y, widths[i], h).stroke();
        doc
          .fillColor(isLabel ? C.black : C.text)
          .font(isLabel ? "Helvetica-Bold" : "Helvetica")
          .fontSize(size);
        const th = doc.heightOfString(text, { width: widths[i] - padX * 2 });
        doc.text(text, x + padX, y + (h - th) / 2, { width: widths[i] - padX * 2 });
        x += widths[i];
      });
      doc.y = y + h;
    });
    doc.y += 14;
  };

  // ---- shared pieces ----------------------------------------------------
  const comparisonRows = (rec) => {
    const a = rec.assessed;
    const diff = (assessedValue, filedValue) => inr(assessedValue - filedValue);
    return [
      { cells: ["Total Income", inr(rec.grossIncome), inr(a.income), diff(a.income, rec.grossIncome)] },
      { cells: ["Tax Payable", inr(rec.taxPayable), inr(a.tax), diff(a.tax, rec.taxPayable)] },
      { cells: ["TDS Credit", inr(rec.tdsClaimed), inr(a.tdsCredit), diff(a.tdsCredit, rec.tdsClaimed)] },
      {
        cells: [
          "Refund before Interest",
          inr(rec.expectedRefund),
          inr(a.refundBeforeInterest),
          "-",
        ],
      },
      { cells: ["Interest", "-", inr(a.interest), inr(a.interest)] },
      {
        cells: ["Net Refund", inr(rec.expectedRefund), inr(a.netRefund), diff(rec.expectedRefund, a.netRefund)],
        bold: true,
        fill: C.greyBg,
        topRule: true,
        color: C.teal,
      },
    ];
  };

  const differenceNote = (rec) => {
    const a = rec.assessed;
    const tdsDiff = a.tdsCredit - rec.tdsClaimed;
    let sentence = "";
    if (tdsDiff !== 0) {
      sentence += `The Income Tax Department allowed TDS credit Rs. ${grouped(tdsDiff)} ${
        tdsDiff < 0 ? "lower" : "higher"
      } than claimed`;
    }
    if (a.interest > 0) {
      sentence += `${sentence ? " and added" : "The Income Tax Department added"} interest of Rs. ${grouped(a.interest)} to the refund`;
    }
    if (sentence) sentence += ".";
    return `Difference = Assessed minus Filed; for Net Refund it is Filed minus Assessed. ${sentence} A dash means the line is not compared.`
      .replace(/\s+/g, " ");
  };

  // ---- 1) TAX RETURN SUMMARY REPORT -------------------------------------
  // Draws the summary pages for ONE taxpayer. Options:
  //   holderName     - name used in sub-headings (default: Talent Corner)
  //   companyProfile - show Talent Corner status / incorporation / GST rows
  const drawSummarySections = (doc, rawRecords, options = {}) => {
    const { holderName = COMPANY_PROFILE.name, companyProfile = true } = options;
    const records = rawRecords
      .map(readRecord)
      .sort((a, b) => fyStart(a.fy) - fyStart(b.fy));

    const first = records[0];
    const last = records[records.length - 1];

    const totals = countedRows(records).reduce(
      (t, r) => ({
        income: t.income + r.grossIncome,
        tax: t.tax + r.taxPayable,
        tds: t.tds + r.tdsClaimed,
      }),
      { income: 0, tax: 0, tds: 0 }
    );
    const totalRefund = totals.tds - totals.tax;

    // Page 1
    doc.y = PAGE.top;
    drawTitle(doc, "Tax Return Summary Report");

    drawDetailsTable(
      doc,
      companyProfile
        ? [
            ["Assessee", String(first.name).toUpperCase(), "PAN/GIR", String(first.pan)],
            ["Status", COMPANY_PROFILE.status, "Date of Incorporation", COMPANY_PROFILE.dateOfIncorporation],
            ["Nature of Business", COMPANY_PROFILE.natureOfBusiness, "GST No.", COMPANY_PROFILE.gstNo],
          ]
        : [
            ["Assessee", String(first.name).toUpperCase(), "PAN/GIR", String(first.pan)],
            [
              "Financial Years",
              `${first.fy} to ${last.fy}`,
              "Return Records",
              String(records.length),
            ],
          ]
    );

    drawHeading(doc, "Overview");
    drawTable(doc, {
      columns: [{ w: 0.7 }, { w: 0.3, align: "right" }],
      header: ["Particulars", "Amount (Rs.)"],
      rows: [
        { cells: ["Total Income", inr(totals.income)] },
        { cells: ["Total Tax Payable", inr(totals.tax)] },
        { cells: ["Total TDS Claimed", inr(totals.tds)] },
        {
          cells: ["Total Expected Refund (TDS claimed less tax payable)", inr(totalRefund)],
          bold: true,
          topRule: true,
          colColors: { 1: C.teal },
        },
      ],
      padY: 5,
    });
    drawNote(
      doc,
      '"Expected refund" is the amount by which TDS claimed exceeds tax payable. It is a computed figure and not the amount actually received.'
    );

    drawHeading(
      doc,
      "Yearly ITR Records",
      `Gross income, tax payable, TDS claimed and expected refund for each return filed by ${holderName}.`
    );
    drawTable(doc, {
      columns: [
        { w: 0.12 },
        { w: 0.12 },
        { w: 0.19, align: "right" },
        { w: 0.19, align: "right" },
        { w: 0.19, align: "right" },
        { w: 0.19, align: "right" },
      ],
      header: ["FY", "AY", "Gross Income", "Tax Payable", "TDS Claimed", "Expected Refund"],
      rows: [
        ...records.map((r) => ({
          cells: [r.fy, r.ay, inr(r.grossIncome), inr(r.taxPayable), inr(r.tdsClaimed), inr(r.expectedRefund)],
          colColors: { 5: C.teal },
        })),
        {
          cells: ["Total", "", inr(totals.income), inr(totals.tax), inr(totals.tds), inr(totalRefund)],
          bold: true,
          topRule: true,
          fill: C.greyBg,
          colColors: { 5: C.teal },
        },
      ],
      padY: 4.4,
    });
    drawNote(
      doc,
      `One record per financial year, FY ${first.fy} to FY ${last.fy}. Expected refund = TDS claimed less tax payable; a bracketed figure would indicate tax payable.\nYear-wise Income Tax Department assessment details follow on the next page.`
    );

    // Page 2 - assessments
    doc.addPage();
    doc.y = PAGE.top;

    const assessedRecords = records.filter((r) => r.assessed.recorded);

    drawHeading(
      doc,
      "Assessments - Income Tax Department",
      `Intimation / assessment details issued by the Income Tax Department for each return filed by ${holderName}.`
    );

    if (!assessedRecords.length) {
      drawNote(doc, "No Income Tax Department intimation / assessment details have been saved yet.");
    } else {
      drawTable(doc, {
        columns: [
          { w: 0.09 },
          { w: 0.11, align: "right" },
          { w: 0.14, align: "right" },
          { w: 0.15, align: "right" },
          { w: 0.13, align: "right" },
          { w: 0.13, align: "right" },
          { w: 0.11, align: "right" },
          { w: 0.14, align: "right" },
        ],
        header: ["FY", "Order Type", "Date of Order", "Assessed Income", "Assessed Tax", "TDS Credit", "Interest", "Net Refund"],
        rows: [
          ...assessedRecords.map((r) => ({
            cells: [
              r.fy,
              shortOrderType(r.assessed.orderType),
              dmy(r.assessed.orderDate),
              inr(r.assessed.income),
              inr(r.assessed.tax),
              inr(r.assessed.tdsCredit),
              inr(r.assessed.interest),
              inr(r.assessed.netRefund),
            ],
            colColors: { 7: C.teal },
          })),
          {
            cells: [
              "Total",
              "",
              "",
              inr(countedRows(assessedRecords).reduce((t, r) => t + r.assessed.income, 0)),
              inr(countedRows(assessedRecords).reduce((t, r) => t + r.assessed.tax, 0)),
              inr(countedRows(assessedRecords).reduce((t, r) => t + r.assessed.tdsCredit, 0)),
              inr(countedRows(assessedRecords).reduce((t, r) => t + r.assessed.interest, 0)),
              inr(countedRows(assessedRecords).reduce((t, r) => t + r.assessed.netRefund, 0)),
            ],
            bold: true,
            topRule: true,
            fill: C.greyBg,
            colColors: { 7: C.teal },
          },
        ],
        fontSize: 7.6,
        padY: 7,
      });

      const missing = records.filter((r) => !r.assessed.recorded);
      const recordedList = assessedRecords.map((r) => `FY ${r.fy}`).join(", ");
      let missingText = "";
      if (missing.length) {
        const idx = missing.map((m) => records.indexOf(m));
        const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
        missingText =
          missing.length === 1
            ? ` Details for FY ${missing[0].fy} are not recorded.`
            : contiguous
            ? ` Details for FY ${missing[0].fy} to FY ${missing[missing.length - 1].fy} are not recorded.`
            : ` Details for the other ${missing.length} years are not recorded.`;
      }
      drawNote(
        doc,
        `Intimation recorded for ${assessedRecords.length} of ${records.length} years (${recordedList}).${missingText} Net Refund = refund before interest + interest.`
      );

      // One single table: totals of ITR filed vs totals assessed, taken over
      // the same years (those that have an Income Tax Department intimation).
      const sumOf = (pickFn) => countedRows(assessedRecords).reduce((t, r) => t + pickFn(r), 0);
      const totalsRec = {
        grossIncome: sumOf((r) => r.grossIncome),
        taxPayable: sumOf((r) => r.taxPayable),
        tdsClaimed: sumOf((r) => r.tdsClaimed),
        expectedRefund: sumOf((r) => r.expectedRefund),
        assessed: {
          income: sumOf((r) => r.assessed.income),
          tax: sumOf((r) => r.assessed.tax),
          tdsCredit: sumOf((r) => r.assessed.tdsCredit),
          refundBeforeInterest: sumOf((r) => r.assessed.refundBeforeInterest),
          interest: sumOf((r) => r.assessed.interest),
          netRefund: sumOf((r) => r.assessed.netRefund),
        },
      };

      drawHeading(
        doc,
        "ITR Filed vs Assessed - Totals",
        `Totals for the ${assessedRecords.length} year${assessedRecords.length === 1 ? "" : "s"} with an Income Tax Department intimation (${recordedList}).`
      );
      drawTable(doc, {
        columns: [{ w: 0.31 }, { w: 0.23, align: "right" }, { w: 0.23, align: "right" }, { w: 0.23, align: "right" }],
        header: [
          "Particulars",
          `ITR Filed by\n${holderName}`,
          "Assessed by\nIncome Tax Department",
          "Difference",
        ],
        rows: comparisonRows(totalsRec).map((row, i, all) =>
          i === all.length - 1 ? { ...row, colColors: { 1: C.teal, 2: C.teal, 3: C.teal } } : row
        ),
        padY: 7,
        headerPadY: 9,
      });
      drawNote(doc, differenceNote(totalsRec));
    }

    return {
      fyRange: `FY ${first.fy} to FY ${last.fy} (A.Y. ${first.ay} to ${last.ay})`,
    };
  };

  // Talent Corner summary (unchanged output).
  const renderSummaryReport = (doc, rawRecords) => {
    const { fyRange } = drawSummarySections(doc, rawRecords);
    stampPageFurniture(doc, COMPANY_PROFILE.name, () => `All Records | ${fyRange}`);
  };

  // Summary for the records of one or more taxpayers (taxpayer records page).
  // Every taxpayer gets its own section, starting on a new page.
  const renderTaxpayerSummaryReport = (doc, rawRecords) => {
    const groups = new Map();
    rawRecords.forEach((raw) => {
      const key = taxpayerKey(raw);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(raw);
    });

    const sections = [...groups.values()].sort((a, b) =>
      String(pick(a[0], "name", "taxpayer_name") || "").localeCompare(
        String(pick(b[0], "name", "taxpayer_name") || "")
      )
    );

    const pageInfo = []; // { startPage, name, fyRange }
    sections.forEach((group, index) => {
      if (index > 0) doc.addPage();
      const startPage = doc.bufferedPageRange().count - 1;
      const isTalentCorner = isTalentCornerRecord(group[0]);
      const name = isTalentCorner
        ? COMPANY_PROFILE.name
        : String(pick(group[0], "name", "taxpayer_name") || "Taxpayer");

      const { fyRange } = drawSummarySections(doc, group, {
        holderName: name,
        companyProfile: isTalentCorner,
      });
      pageInfo.push({ startPage, name, fyRange });
    });

    const infoForPage = (i) => {
      let current = pageInfo[0];
      pageInfo.forEach((entry) => {
        if (entry.startPage <= i) current = entry;
      });
      return current;
    };

    stampPageFurniture(
      doc,
      (i) => infoForPage(i).name,
      (i) => `All Records | ${infoForPage(i).fyRange}`,
      pageInfo.length === 1 ? pageInfo[0].name : "the listed taxpayers"
    );
  };

  // ---- 2) INCOME TAX COMPUTATION (one page per record) ------------------
  // options (all optional; defaults give the Talent Corner layout):
  //   companyProfile  - show the Talent Corner status / incorporation / GST rows
  //   filedByLabel    - heading above the "ITR Filed" table
  //   showFilingRow   - add ITR form type + acknowledgement number row
  const renderComputationReport = (doc, rawRecords, options = {}) => {
    const {
      companyProfile = true,
      filedByLabel = "ITR Filed by TCHR",
      showFilingRow = false,
    } = options;
    const records = rawRecords.map(readRecord);
    const headerByPage = {};

    records.forEach((rec, index) => {
      if (index > 0) doc.addPage();
      doc.y = PAGE.top;
      const pageIndex = doc.bufferedPageRange().count - 1;
      headerByPage[pageIndex] = `Financial Year ${rec.fy} (A.Y. ${rec.ay})`;

      drawTitle(doc, "Income Tax Computation");

      const a = rec.assessed;
      const detailRows = [
        ["Assessee", String(rec.name).toUpperCase(), "PAN/GIR", String(rec.pan)],
        ["Previous Year", previousYearRange(rec.fy), "Assessment Year", String(rec.ay)],
      ];
      if (companyProfile) {
        detailRows.push(
          ["Status", COMPANY_PROFILE.status, "Date of Incorporation", COMPANY_PROFILE.dateOfIncorporation],
          ["Nature of Business", COMPANY_PROFILE.natureOfBusiness, "GST No.", COMPANY_PROFILE.gstNo]
        );
      }
      detailRows.push([
        "ITR Filing Date",
        dmy(rec.filingDate),
        "Filing Status",
        String(rec.filingStatus || "-"),
      ]);
      if (showFilingRow) {
        detailRows.push([
          "ITR Form Type",
          String(rec.formType || "-"),
          "Acknowledgement No.",
          String(rec.acknowledgementNumber || "-"),
        ]);
      }
      if (a.recorded) {
        detailRows.push(["Assessment Order", a.orderType || "-", "Date of Order", dmy(a.orderDate)]);
      }
      drawDetailsTable(doc, detailRows);

      drawHeading(doc, filedByLabel);
      drawTable(doc, {
        columns: [{ w: 0.7 }, { w: 0.3, align: "right" }],
        header: ["Particulars", "Rs."],
        rows: [
          { cells: ["Total Income", inr(rec.grossIncome)], bold: true },
          { cells: ["Tax Payable", inr(rec.taxPayable)], bold: true },
          { cells: ["Less: Tax Deducted at Source (TDS claimed)", `(${grouped(rec.tdsClaimed)})`] },
          {
            cells: [rec.expectedRefund >= 0 ? "Refund" : "Balance Tax Payable", grouped(rec.expectedRefund)],
            bold: true,
            fill: C.greyBg,
            color: C.teal,
          },
        ],
        padY: 5,
      });
      doc.y += 14;

      drawHeading(doc, "ITR Filed vs Assessed by Income Tax Department");
      if (a.recorded) {
        drawTable(doc, {
          columns: [{ w: 0.4 }, { w: 0.2, align: "right" }, { w: 0.2, align: "right" }, { w: 0.2, align: "right" }],
          header: ["Particulars", "ITR Filed", "Assessed", "Difference"],
          rows: comparisonRows(rec).map((row, i, all) => {
            const isLast = i === all.length - 1;
            const cells = [...row.cells];
            if (row.cells[0] === "Interest") cells[1] = "0";
            return isLast
              ? { ...row, cells, topRule: false, colColors: { 1: C.teal, 2: C.teal, 3: C.teal } }
              : { ...row, cells };
          }),
          padY: 5,
        });
      } else {
        drawNote(doc, `Assessment (intimation) details are not recorded for A.Y. ${rec.ay}.`);
      }
    });

    stampPageFurniture(doc, COMPANY_PROFILE.name, (i) => {
      for (let p = i; p >= 0; p -= 1) if (headerByPage[p]) return headerByPage[p];
      return "";
    });
  };

  // ---- 3) SINGLE RECORD REPORT (taxpayer record page) --------------------
  // Same "Income Tax Computation" layout as the Talent Corner report, for one
  // saved record. Talent Corner rows keep the company profile; other
  // taxpayers (e.g. Doshi Family members) show only their own details.
  const renderRecordReport = (doc, rawRecord) => {
    const isTalentCorner = isTalentCornerRecord(rawRecord);
    const rec = readRecord(rawRecord);

    renderComputationReport(doc, [rawRecord], {
      companyProfile: isTalentCorner,
      filedByLabel: isTalentCorner ? "ITR Filed by TCHR" : "ITR Filed",
      showFilingRow: true,
    });

    return { holderName: rec.name, fy: rec.fy, isTalentCorner };
  };

  // ---- 4) DOSHI FAMILY REPORTS -------------------------------------------
  //   renderDoshiOverallReport  -> all members, all years
  //   renderDoshiMemberReport   -> one member, all years
  //   renderDoshiYearReport     -> all members, one financial year
  //   renderDoshiReturnReport   -> one member, one financial year (one page per return)
  const FAMILY_NAME = "Doshi Family";
  const FAMILY_TITLE = "Family Tax Return Report";
  const DASH = "\u2014";

  const isRevisedStatus = (status) => /revis/i.test(String(status || ""));

  const readFamilyRows = (rawRecords) => {
    const sorted = rawRecords
      .map((raw) => ({
        ...readRecord(raw),
        key: taxpayerKey(raw),
        revised: isRevisedStatus(pick(raw, "filing_status", "filingStatus")),
      }))
      .sort(
        (a, b) =>
          fyStart(a.fy) - fyStart(b.fy) ||
          a.name.localeCompare(b.name) ||
          Number(a.revised) - Number(b.revised) ||
          String(a.acknowledgementNumber || "").localeCompare(String(b.acknowledgementNumber || ""))
      );
    const counted = new Set(countedRows(sorted));
    return sorted.map((r) => (counted.has(r) ? r : { ...r, filingStatus: "Replaced" }));
  };

  const familyTotals = (rows) =>
    countedRows(rows).reduce(
      (t, r) => ({
        gross: t.gross + r.grossIncome,
        tax: t.tax + r.taxPayable,
        tds: t.tds + r.tdsClaimed,
        refund: t.refund + r.expectedRefund,
      }),
      { gross: 0, tax: 0, tds: 0, refund: 0 }
    );

  const familyRanges = (rows) => {
    const sorted = [...rows].sort((a, b) => fyStart(a.fy) - fyStart(b.fy));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    return {
      fyRange: `FY ${first.fy} to FY ${last.fy}`,
      ayRange: `A.Y. ${first.ay} to ${last.ay}`,
      fyShort: `${first.fy} to ${last.fy}`,
    };
  };

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const drawFamilyOverview = (doc, totals) => {
    drawHeading(doc, "Overview");
    drawTable(doc, {
      columns: [{ w: 0.7 }, { w: 0.3, align: "right" }],
      header: ["Particulars", "Amount (Rs.)"],
      rows: [
        { cells: ["Total Gross Income", inr(totals.gross)] },
        { cells: ["Total Tax Payable", inr(totals.tax)] },
        { cells: ["Total TDS Claimed", inr(totals.tds)] },
        {
          cells: ["Total Expected Refund (TDS claimed less tax payable)", inr(totals.refund)],
          bold: true,
          topRule: true,
          colColors: { 1: C.teal },
        },
      ],
      padY: 5,
    });
    drawNote(
      doc,
      '"Expected refund" is the amount by which TDS claimed exceeds tax payable. It is a computed figure and not the amount actually received.'
    );
  };

  // Yearly records table. `withTaxpayer` adds the taxpayer + PAN columns (year report).
  const drawFamilyRecordsTable = (doc, rows, { withTaxpayer = false } = {}) => {
    const totals = familyTotals(rows);
    const money = { align: "right" };
    const columns = withTaxpayer
      ? [
          { w: 0.15 }, { w: 0.11 }, { w: 0.17 }, { w: 0.07 }, { w: 0.08 },
          { w: 0.12, ...money }, { w: 0.1, ...money }, { w: 0.1, ...money }, { w: 0.1, ...money },
        ]
      : [
          { w: 0.07 }, { w: 0.07 }, { w: 0.17 }, { w: 0.08 }, { w: 0.08 },
          { w: 0.13, ...money }, { w: 0.12, ...money }, { w: 0.12, ...money }, { w: 0.16, ...money },
        ];

    const lead = withTaxpayer ? ["Taxpayer", "PAN"] : ["FY", "AY"];
    const header = [
      ...lead,
      "Acknowledgement No.",
      "ITR Form",
      "Status",
      "Gross Income",
      "Tax Payable",
      "TDS Claimed",
      "Expected Refund",
    ];

    const body = rows.map((r) => ({
      cells: [
        ...(withTaxpayer ? [r.name, r.pan === "-" ? DASH : r.pan] : [r.fy, r.ay]),
        r.acknowledgementNumber || DASH,
        r.formType || DASH,
        r.filingStatus || DASH,
        inr(r.grossIncome),
        inr(r.taxPayable),
        inr(r.tdsClaimed),
        inr(r.expectedRefund),
      ],
      colColors: { 8: C.teal },
    }));

    body.push({
      cells: [
        "Total", "", "", "", "",
        inr(totals.gross), inr(totals.tax), inr(totals.tds), inr(totals.refund),
      ],
      bold: true,
      topRule: true,
      fill: C.greyBg,
      colColors: { 8: C.teal },
    });

    drawTable(doc, { columns, header, rows: body, padY: 5.2 });
  };

  const groupByTaxpayer = (rows) => {
    const groups = new Map();
    rows.forEach((r) => {
      if (!groups.has(r.key)) groups.set(r.key, []);
      groups.get(r.key).push(r);
    });
    return [...groups.values()].sort((a, b) => a[0].name.localeCompare(b[0].name));
  };

  // 1) OVERALL REPORT --------------------------------------------------------
  const renderDoshiOverallReport = (doc, rawRecords) => {
    const rows = readFamilyRows(rawRecords);
    const { fyRange, ayRange } = familyRanges(rows);
    const members = groupByTaxpayer(rows);

    doc.y = PAGE.top;
    drawTitle(doc, FAMILY_TITLE);
    drawFamilyOverview(doc, familyTotals(rows));

    drawHeading(
      doc,
      "Summary by Family Member",
      "Returns on record, income, tax payable, TDS claimed and expected refund for each family member."
    );

    const memberTotals = familyTotals(rows);
    drawTable(doc, {
      columns: [
        { w: 0.17 }, { w: 0.13 }, { w: 0.08, align: "right" }, { w: 0.17 },
        { w: 0.12, align: "right" }, { w: 0.11, align: "right" },
        { w: 0.11, align: "right" }, { w: 0.11, align: "right" },
      ],
      header: ["Taxpayer", "PAN", "Returns", "Years Covered", "Gross Income", "Tax Payable", "TDS Claimed", "Expected Refund"],
      rows: [
        ...members.map((group) => {
          const t = familyTotals(group);
          const yr = familyRanges(group);
          return {
            cells: [
              group[0].name,
              group[0].pan === "-" ? DASH : group[0].pan,
              String(group.length),
              yr.fyShort,
              inr(t.gross), inr(t.tax), inr(t.tds), inr(t.refund),
            ],
            colColors: { 7: C.teal },
          };
        }),
        {
          cells: [
            "Total", "", String(rows.length), "",
            inr(memberTotals.gross), inr(memberTotals.tax), inr(memberTotals.tds), inr(memberTotals.refund),
          ],
          bold: true,
          topRule: true,
          fill: C.greyBg,
          colColors: { 7: C.teal },
        },
      ],
      padY: 5.5,
    });

    members.forEach((group) => {
      const name = group[0].name;
      const pan = group[0].pan === "-" ? "" : ` (PAN ${group[0].pan})`;
      drawHeading(
        doc,
        `Yearly ITR Records - ${name}`,
        `One record per return filed by ${name}${pan}. ${plural(group.length, "return")}; a revised return is shown on its own row.`
      );
      drawFamilyRecordsTable(doc, group);
    });

    drawNote(
      doc,
      "Expected refund = TDS claimed less tax payable; a bracketed figure indicates tax payable. This report covers all saved Doshi Family records."
    );

    stampPageFurniture(
      doc,
      FAMILY_NAME,
      () => `All Members | ${fyRange} (${ayRange})`,
      FAMILY_NAME
    );
  };

  // 2) MEMBER REPORT ---------------------------------------------------------
  const renderDoshiMemberReport = (doc, rawRecords) => {
    const rows = readFamilyRows(rawRecords);
    const first = rows[0];
    const { fyRange, ayRange, fyShort } = familyRanges(rows);
    const pan = first.pan === "-" ? "" : first.pan;
    const revisedCount = rows.filter((r) => r.revised).length;
    const filedCount = rows.length - revisedCount;

    doc.y = PAGE.top;
    drawTitle(doc, FAMILY_TITLE);
    drawDetailsTable(doc, [
      ["Assessee", first.name, "PAN", pan || DASH],
      ["Financial Years", fyShort, "Filed / Revised", `${filedCount} / ${revisedCount}`],
    ]);

    drawFamilyOverview(doc, familyTotals(rows));

    drawHeading(
      doc,
      "Yearly ITR Records",
      `Gross income, tax payable, TDS claimed and expected refund for each return filed by ${first.name}.`
    );
    drawFamilyRecordsTable(doc, rows);
    drawNote(
      doc,
      "Returns are listed in financial year order. Where a year has an original and a revised return, both rows are shown (see Status). Expected refund = TDS claimed less tax payable; a bracketed figure indicates tax payable."
    );

    drawHeading(
      doc,
      "Assessments - Income Tax Department",
      `Intimation / assessment details issued by the Income Tax Department for each return filed by ${first.name}.`
    );

    const assessed = rows.filter((r) => r.assessed.recorded);
    if (!assessed.length) {
      drawNote(doc, `Assessment details are not recorded for any of the ${rows.length} returns.`);
    } else {
      const sum = (fn) => countedRows(assessed).reduce((t, r) => t + fn(r), 0);
      drawTable(doc, {
        columns: [
          { w: 0.09 }, { w: 0.11, align: "right" }, { w: 0.14, align: "right" },
          { w: 0.15, align: "right" }, { w: 0.13, align: "right" }, { w: 0.13, align: "right" },
          { w: 0.11, align: "right" }, { w: 0.14, align: "right" },
        ],
        header: ["FY", "Order Type", "Date of Order", "Assessed Income", "Assessed Tax", "TDS Credit", "Interest", "Net Refund"],
        rows: [
          ...assessed.map((r) => ({
            cells: [
              r.fy,
              shortOrderType(r.assessed.orderType),
              dmy(r.assessed.orderDate),
              inr(r.assessed.income),
              inr(r.assessed.tax),
              inr(r.assessed.tdsCredit),
              inr(r.assessed.interest),
              inr(r.assessed.netRefund),
            ],
            colColors: { 7: C.teal },
          })),
          {
            cells: [
              "Total", "", "",
              inr(sum((r) => r.assessed.income)),
              inr(sum((r) => r.assessed.tax)),
              inr(sum((r) => r.assessed.tdsCredit)),
              inr(sum((r) => r.assessed.interest)),
              inr(sum((r) => r.assessed.netRefund)),
            ],
            bold: true,
            topRule: true,
            fill: C.greyBg,
            colColors: { 7: C.teal },
          },
        ],
        fontSize: 7.6,
        padY: 7,
      });
      drawNote(
        doc,
        `Assessment details recorded for ${assessed.length} of ${rows.length} returns. Net Refund = refund before interest + interest.`
      );
    }

    stampPageFurniture(
      doc,
      `${first.name}${pan ? ` (PAN ${pan})` : ""}`,
      () => `All Records | ${fyRange} (${ayRange})`,
      FAMILY_NAME
    );
  };

  // 3) YEAR REPORT -----------------------------------------------------------
  const renderDoshiYearReport = (doc, rawRecords) => {
    const rows = readFamilyRows(rawRecords);
    const { fy, ay } = rows[0];

    doc.y = PAGE.top;
    drawTitle(doc, FAMILY_TITLE);
    drawDetailsTable(doc, [["Financial Year", fy, "Assessment Year", ay]]);
    drawFamilyOverview(doc, familyTotals(rows));

    drawHeading(
      doc,
      `Taxpayer ITR Records - FY ${fy}`,
      `Gross income, tax payable, TDS claimed and expected refund for each return filed for FY ${fy} by the ${FAMILY_NAME}.`
    );
    drawFamilyRecordsTable(doc, rows, { withTaxpayer: true });
    drawNote(
      doc,
      `One record per taxpayer for FY ${fy} (A.Y. ${ay}). Expected refund = TDS claimed less tax payable; a bracketed figure indicates tax payable. Where a taxpayer has both an original and a revised return for the year, both rows are shown.`
    );

    stampPageFurniture(
      doc,
      FAMILY_NAME,
      () => `Financial Year ${fy} (A.Y. ${ay})`,
      FAMILY_NAME
    );
  };

  // 4) INDIVIDUAL RETURN (one page per return of that member + year) ---------
  const renderDoshiReturnReport = (doc, rawRecords) => {
    const rows = readFamilyRows(rawRecords);

    rows.forEach((rec, index) => {
      if (index > 0) doc.addPage();
      doc.y = PAGE.top;
      const a = rec.assessed;

      drawTitle(doc, "Income Tax Computation");
      drawDetailsTable(doc, [
        ["Assessee", rec.name, "PAN", rec.pan === "-" ? DASH : rec.pan],
        ["Financial Year", rec.fy, "Assessment Year", rec.ay],
        ["Acknowledgement No.", rec.acknowledgementNumber || DASH, "Filing Status", rec.filingStatus || DASH],
        ["ITR Filing Date", dmy(rec.filingDate), "Assessment Order", a.recorded ? a.orderType || "Recorded" : "Not recorded"],
      ]);

      drawHeading(doc, `ITR Filed by ${rec.name}`);
      drawTable(doc, {
        columns: [{ w: 0.7 }, { w: 0.3, align: "right" }],
        header: ["Particulars", "Rs."],
        rows: [
          { cells: ["Gross Income", inr(rec.grossIncome)], bold: true },
          { cells: ["Tax Payable", inr(rec.taxPayable)], bold: true },
          { cells: ["Less: Tax Deducted at Source (TDS claimed)", `(${grouped(rec.tdsClaimed)})`] },
          {
            cells: ["Refund", inr(rec.expectedRefund)],
            bold: true,
            topRule: true,
            fill: C.greyBg,
            color: C.teal,
          },
        ],
        padY: 5,
      });
      drawNote(doc, "Refund = TDS claimed less tax payable; a bracketed figure would indicate tax payable.");

      drawHeading(doc, "ITR Filed vs Assessed by Income Tax Department");
      if (a.recorded) {
        drawTable(doc, {
          columns: [{ w: 0.4 }, { w: 0.2, align: "right" }, { w: 0.2, align: "right" }, { w: 0.2, align: "right" }],
          header: ["Particulars", "ITR Filed", "Assessed", "Difference"],
          rows: comparisonRows(rec).map((row, i, all) =>
            i === all.length - 1
              ? { ...row, colColors: { 1: C.teal, 2: C.teal, 3: C.teal } }
              : row
          ),
          padY: 5,
        });
      } else {
        drawNote(doc, `Assessment (intimation) details are not recorded for A.Y. ${rec.ay}.`);
      }
    });

    const { fy, ay, name } = rows[0];
    stampPageFurniture(
      doc,
      name,
      () => `Financial Year ${fy} (A.Y. ${ay})`,
      FAMILY_NAME
    );
  };

  return {
    createReportDocument,
    renderSummaryReport,
    renderComputationReport,
    renderRecordReport,
    renderTaxpayerSummaryReport,
    renderDoshiOverallReport,
    renderDoshiMemberReport,
    renderDoshiYearReport,
    renderDoshiReturnReport,
  };
})();


// POST /api/tax-return-summary/reports/record.pdf
// Body: { record } - the saved taxpayer record shown on the record page.
const generateRecordPdf = (req, res) => {
  try {
    const record = req.body?.record;

    if (!record || typeof record !== "object") {
      return res.status(400).json({
        success: false,
        message: "A saved record is required to generate the PDF.",
      });
    }

    const safe = (value) =>
      String(value || "")
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    const taxpayer = safe(record.name || record.taxpayer_name) || "Taxpayer";
    const fy = safe(record.financialYear || record.financial_year);
    const filename = `Tax_Return_Summary_${taxpayer}${fy ? `_FY_${fy}` : ""}.pdf`;

    const doc = createReportDocument(res, filename);
    renderRecordReport(doc, record);
    doc.end();
  } catch (error) {
    console.error("Record PDF error:", error);

    if (!res.headersSent) {
      res.removeHeader("Content-Disposition");
      res.setHeader("Content-Type", "application/json");
      return res.status(500).json({
        success: false,
        message: "Unable to generate the record PDF.",
        error: error.message,
      });
    }

    res.end();
  }
};

// POST /api/tax-return-summary/reports/taxpayer-summary.pdf
// Body: { records, category } - the records shown on the taxpayer records page.
// Produces the "Tax Return Summary Report" format (overview, yearly records,
// assessments, filed vs assessed), one section per taxpayer.
const generateTaxpayerSummaryPdf = (req, res) => {
  try {
    const records = req.body?.records;
    const category = req.body?.category || "";

    if (!Array.isArray(records) || !records.length) {
      return res.status(400).json({
        success: false,
        message: "There are no records available to export.",
      });
    }

    const safe = (value) =>
      String(value || "")
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    const keys = new Set(records.map(taxpayerKey));
    const label =
      keys.size === 1
        ? safe(records[0].name || records[0].taxpayer_name) || "Taxpayer"
        : safe(category) || "All_Taxpayers";
    const filename = `Tax_Return_Summary_Report_${label}.pdf`;

    const doc = createReportDocument(res, filename);
    renderTaxpayerSummaryReport(doc, records);
    doc.end();
  } catch (error) {
    console.error("Taxpayer summary PDF error:", error);

    if (!res.headersSent) {
      res.removeHeader("Content-Disposition");
      res.setHeader("Content-Type", "application/json");
      return res.status(500).json({
        success: false,
        message: "Unable to generate the taxpayer summary PDF.",
        error: error.message,
      });
    }

    res.end();
  }
};

module.exports = {
  generateTaxpayerSummaryPdf,
  generateRecordPdf,
  buildRecordReport,
  buildRecordsListReport,
  printRecordReport,
  printRecordsListReport,
  createReportDocument,
  renderSummaryReport,
  renderComputationReport,
  renderRecordReport,
  renderTaxpayerSummaryReport,
  renderDoshiOverallReport,
  renderDoshiMemberReport,
  renderDoshiYearReport,
  renderDoshiReturnReport,
  taxpayerKey,
};
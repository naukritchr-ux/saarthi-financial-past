
const express = require("express");

const {
  getTaxReturnSummary,
  saveTaxReturnSummary,
  generateTaxReturnSummaryPDF,
  buildTalentCornerSummaryPdf,
  buildTalentCornerComputationPdf,
} = require("../controllers/taxReturnSummaryController");

const {
  printRecordReport,
  printRecordsListReport,
} = require("../reports/taxReturnSummaryReports");

const router = express.Router();

router.get("/", getTaxReturnSummary);

router.post("/", saveTaxReturnSummary);

router.post("/pdf", generateTaxReturnSummaryPDF);

// Printable HTML reports (formats live in backend/src/reports).
router.post("/print/record", printRecordReport);
router.post("/print/records", printRecordsListReport);

// Database-driven PDF reports for Talent Corner.
router.get("/reports/talent-corner-summary.pdf", buildTalentCornerSummaryPdf);
router.get("/reports/talent-corner-computation.pdf", buildTalentCornerComputationPdf);

module.exports = router;

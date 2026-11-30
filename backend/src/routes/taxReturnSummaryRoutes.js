
const express = require("express");

const {
  getTaxReturnSummary,
  saveTaxReturnSummary,
  generateTaxReturnSummaryPDF,
  buildTalentCornerSummaryPdf,
  buildTalentCornerComputationPdf,
} = require("../controllers/taxReturnSummaryController");

const router = express.Router();

router.get("/", getTaxReturnSummary);

router.post("/", saveTaxReturnSummary);

router.post("/pdf", generateTaxReturnSummaryPDF);

// Database-driven PDF reports for Talent Corner.
router.get("/reports/talent-corner-summary.pdf", buildTalentCornerSummaryPdf);
router.get("/reports/talent-corner-computation.pdf", buildTalentCornerComputationPdf);

module.exports = router;

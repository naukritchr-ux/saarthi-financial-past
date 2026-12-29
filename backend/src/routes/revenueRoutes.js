const express = require("express");

const {
  getRevenueData,
  saveRevenueData,
  addFinancialYear,
  unlockYears,
  deleteFinancialYear,
} = require("../controllers/revenueController");

const router = express.Router();

router.get("/", getRevenueData);
router.post("/", saveRevenueData);
router.post("/years", addFinancialYear);
router.post("/unlock", unlockYears);
router.delete("/years/:year", deleteFinancialYear);

module.exports = router;

const express = require("express");

const {
  getRevenueData,
  saveRevenueData,
  addFinancialYear,
  unlockYears,
} = require("../controllers/revenueController");

const router = express.Router();

router.get("/", getRevenueData);
router.post("/", saveRevenueData);
router.post("/years", addFinancialYear);
router.post("/unlock", unlockYears);

module.exports = router;

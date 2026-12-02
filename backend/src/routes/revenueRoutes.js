const express = require("express");

const {
  getRevenueData,
  saveRevenueData,
  addFinancialYear,
} = require("../controllers/revenueController");

const router = express.Router();

router.get("/", getRevenueData);
router.post("/", saveRevenueData);
router.post("/years", addFinancialYear);

module.exports = router;

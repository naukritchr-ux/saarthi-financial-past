import React from "react";

const filled = (v) => v !== "" && v !== null && v !== undefined;
const money = (n) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// Returns the expected refund if the typed one differs by more than ₹1, else null.
export function refundMismatch(form) {
  const { tdsCredit, totalAssessedTaxPayable: tax, refundAmountBeforeInterest: refund } = form;
  if (![tdsCredit, tax, refund].every(filled)) return null;
  // Assessment fields loaded as all zero mean no assessment was entered.
  if (![tdsCredit, tax, refund].some((v) => Number(v) !== 0)) return null;
  const expected = Number(tdsCredit) - Number(tax);
  return Math.abs(Number(refund) - expected) > 1 ? expected : null;
}

function RefundCheck({ form }) {
  const expected = refundMismatch(form);
  if (expected === null) return null;
  return (
    <p className="trs-note" role="alert" style={{ color: "#a23b32", fontWeight: 600 }}>
      ⚠ Please check: TDS Credit − Assessed Tax Payable = {money(expected)}, but Refund Amount
      Before Interest is {money(Number(form.refundAmountBeforeInterest))}. Compare all three with the
      intimation.
    </p>
  );
}

export default RefundCheck;

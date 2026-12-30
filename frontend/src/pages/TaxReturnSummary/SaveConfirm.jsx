import React from "react";

function SaveConfirm({ warnings, financialYear, section, saving, onCancel, onConfirm }) {
  const risky = warnings.length > 0;
  return (
    <div className="tax-modal-overlay">
      <div className="tax-confirm-modal" role="alertdialog" aria-label={risky ? "Please check" : "Confirm Save"}>
        <h3>{risky ? "⚠ Please check before saving" : "Confirm Save"}</h3>
        {warnings.map((warning) => (
          <p key={warning} style={{ color: "#a23b32" }}>{warning}</p>
        ))}
        <p>
          Are you sure you want to save the Tax Return Summary for FY {financialYear} under {section}?
        </p>
        <div className="tax-modal-actions">
          <button type="button" className="tax-cancel-btn" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="button" className="tax-save-btn" onClick={onConfirm} disabled={saving}>
            {saving ? "Saving..." : risky ? "Save anyway" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SaveConfirm;

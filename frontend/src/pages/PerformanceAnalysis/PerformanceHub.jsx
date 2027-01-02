import React from "react";
import { useSearchParams } from "react-router-dom";
import PerformanceAnalysis from "./PerformanceAnalysis";
import Expenses from "../Expenses/Expenses";
import "./PerformanceHub.css";

const TABS = [["performance", "Performance"], ["expenses", "Expenses"]];

// Performance Analysis and Expenses on one page. Only the open tab is mounted,
// so Performance reloads salaries each time you come back to it.
function PerformanceHub() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "expenses" ? "expenses" : "performance";

  return (
    <>
      <nav className="hub-tabs" aria-label="Performance Analysis sections">
        {TABS.map(([id, label]) => (
          <button type="button" key={id} aria-current={tab === id ? "page" : undefined} onClick={() => setParams({ tab: id })}>{label}</button>
        ))}
      </nav>
      {tab === "expenses" ? <Expenses /> : <PerformanceAnalysis />}
    </>
  );
}

export default PerformanceHub;

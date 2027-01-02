import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import { COUNTS, PERCENTS } from "./columns";

const fileName = (title, ext) => `${title.replace(/[\\/:*?"<>|]+/g, " ").trim()}.${ext}`;

// sections: [{ name, head, rows, kinds }]
export function exportExcel(title, sections) {
  const book = XLSX.utils.book_new();
  sections.forEach(({ name, head, rows }) => {
    const round = (v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v ?? "");
    const sheet = XLSX.utils.aoa_to_sheet([head, ...rows.map((r) => r.map(round))]);
    sheet["!cols"] = head.map((_, i) => ({ wch: i ? 16 : 34 }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  });
  XLSX.writeFile(book, fileName(title, "xlsx"));
}

// The built-in PDF font has no rupee sign, so amounts are plain numbers under an "Rs." note.
const cell = (v, kind) => {
  if (typeof v === "string") return v;
  if (kind === "text" || COUNTS.includes(kind)) return String(v ?? "");
  if (v === null || v === undefined) return "-";
  if (PERCENTS.includes(kind)) return `${v.toFixed(1)}%`;
  return Math.round(v).toLocaleString("en-IN");
};

export function exportPdf(title, sections) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const left = 8;
  const width = 281;
  let y = 12;
  pdf.setFontSize(13).text(title, left, y);
  pdf.setFontSize(8).text("Amounts in Rs.", left, (y += 5));

  sections.forEach(({ name, head, rows, kinds, rowKinds }) => {
    const first = 55;
    const other = (width - first) / (head.length - 1);
    const line = (values, bold) => {
      pdf.setFont("helvetica", bold ? "bold" : "normal").setFontSize(6.5);
      const parts = values.map((v, i) => pdf.splitTextToSize(v, (i ? other : first) - 2));
      const height = Math.max(...parts.map((p) => p.length)) * 2.8 + 1.5;
      if (y + height > 200) {
        pdf.addPage();
        y = 10;
        if (!bold) line(head, true);
        pdf.setFont("helvetica", bold ? "bold" : "normal");
      }
      parts.forEach((p, i) => {
        if (i) pdf.text(p, left + first + i * other - 1, y + 3, { align: "right" });
        else pdf.text(p, left + 1, y + 3);
      });
      y += height;
      pdf.setDrawColor(220).line(left, y, left + width, y);
    };
    if (y > 180) {
      pdf.addPage();
      y = 10;
    }
    pdf.setFont("helvetica", "bold").setFontSize(10).text(name, left, (y += 8));
    y += 2;
    line(head, true);
    rows.forEach((r, n) => line(r.map((v, i) => cell(v, rowKinds ? rowKinds[n] : kinds[i])), false));
  });

  pdf.save(fileName(title, "pdf"));
}

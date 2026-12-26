"use strict";
const costReportHeaders = [
  "Kế hoạch",
  "Sản phẩm",
  "Kỳ",
  "Sản lượng",
  "NVL (₫)",
  "Nhân công (₫)",
  "SXC (₫)",
  "Tổng giá thành (₫)",
  "Giá thành đơn vị (₫)",
];
function costRow(c) {
  return [
    plan(c.plan)?.code || "—",
    prod(c.product)?.name || "—",
    monthLabel(c.period),
    c.qty,
    Math.round(c.material),
    Math.round(c.labor),
    Math.round(c.overhead),
    Math.round(c.total),
    Math.round(c.unit),
  ];
}
function showCostReport(id) {
  if (user.role !== "accountant") return;
  let r = by("reports", id),
    c = r.data;
  openModal(
    "Báo cáo chi phí " + r.code,
    details([
      ["Kế hoạch", r.planCode],
      ["Sản phẩm", prod(c.product)?.name],
      ["Kỳ sản xuất", monthLabel(c.period)],
      ["Sản lượng", fmt(c.qty)],
      ["Chi phí NVL", money(c.material)],
      ["Chi phí nhân công", money(c.labor)],
      ["Chi phí SXC", money(c.overhead)],
      ["Tổng giá thành", money(c.total)],
      ["Giá thành đơn vị", money(c.unit)],
      ["Ngày lập", dt(r.date)],
    ]) +
      chartCost([c]) +
      '<div class="actions">' +
      btn("Xuất CSV", "downloadCostReport(" + id + ")", "primary") +
      btn("In / lưu PDF", "printCostReport(" + id + ")") +
      "</div>",
  );
}
function downloadCostReport(id) {
  let r = by("reports", id);
  exportCsv(r.code, costReportHeaders, [costRow(r.data)]);
}
function printCostReport(id) {
  let r = by("reports", id);
  printReport("Báo cáo chi phí " + r.code, costReportHeaders, [
    costRow(r.data),
  ]);
}

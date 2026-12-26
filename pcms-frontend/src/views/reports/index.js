"use strict";
function chartSimple(rows) {
  let max = Math.max(1, ...rows.map((r) => Math.abs(r[1])));
  return (
    '<div class="chart">' +
    rows
      .map(
        ([label, v, formatted]) =>
          '<div class="chart-row"><span>' +
          e(label) +
          '</span><div class="chart-track"><i style="width:' +
          Math.max(0, Math.min(100, (v / max) * 100)) +
          '%"></i></div><strong>' +
          e(formatted ?? fmt(v)) +
          "</strong></div>",
      )
      .join("") +
    "</div>"
  );
}
function chartCost(a) {
  let max = Math.max(1, ...a.map((x) => x.total));
  return (
    '<div class="chart">' +
    a
      .map(
        (x) =>
          '<div class="chart-row"><span>' +
          e(prod(x.product)?.name || plan(x.plan)?.code) +
          '</span><div class="chart-track"><i style="width:' +
          (x.material / max) * 100 +
          '%"></i><i class="labor" style="width:' +
          (x.labor / max) * 100 +
          '%"></i><i class="overhead" style="width:' +
          (x.overhead / max) * 100 +
          '%"></i></div><strong>' +
          money(x.total) +
          "</strong></div>",
      )
      .join("") +
    '</div><div class="legend"><span>NVL</span><span class="labor">Nhân công</span><span class="overhead">Sản xuất chung</span></div>'
  );
}
function periodEnd(m) {
  let [y, mo] = m.split("-").map(Number);
  return m + "-" + new Date(y, mo, 0).getDate();
}
function getReport(type, m) {
  let a = db.plans.filter((p) => p.period === m);
  if (type === "production") {
    let rows = a.map((p) => [
      p.code,
      prod(p.product)?.name,
      p.qty,
      p.actual,
      Math.round((p.actual / p.qty) * 100) + "%",
      p.state,
      dt(p.end),
    ]);
    return {
      title: "Báo cáo tình hình sản xuất",
      headers: [
        "Mã kế hoạch",
        "Sản phẩm",
        "Kế hoạch",
        "Thực tế",
        "Tiến độ",
        "Trạng thái",
        "Hạn hoàn thành",
      ],
      rows,
      chart: chartSimple(
        a.map((p) => [p.code, p.actual, fmt(p.actual) + "/" + fmt(p.qty)]),
      ),
    };
  }
  if (type === "stock") {
    let end = periodEnd(m),
      start = m + "-01";
    let rows = allItems().map(([id, x]) => {
      let movs = movements(id, end),
        inPeriod = movs.filter((y) => y.date >= start),
        opening = sum(
          movs.filter((y) => y.date < start),
          (x) => x.delta,
        );
      return [
        x.code,
        x.name,
        x.unit,
        opening,
        sum(
          inPeriod.filter((y) => y.kind === "Nhập kho"),
          (x) => x.delta,
        ),
        -sum(
          inPeriod.filter((y) => y.kind === "Xuất kho"),
          (x) => x.delta,
        ),
        sum(
          inPeriod.filter((y) => y.kind === "Kiểm kê"),
          (x) => x.delta,
        ),
        stock(id, end),
      ];
    });
    return {
      title: "Báo cáo tồn kho",
      headers: [
        "Mã",
        "Mặt hàng",
        "ĐVT",
        "Đầu kỳ",
        "Nhập",
        "Xuất",
        "Điều chỉnh",
        "Cuối kỳ",
      ],
      rows,
      chart: chartSimple(rows.map((r) => [r[0] + " · " + r[1], r[7], fmt(r[7]) + " " + r[2]])),
    };
  }
  if (type === "cost") {
    let rows = a.map((p) => calcData(p)),
      unallocated = sum(
        db.costs.filter(
          (c) =>
            c.period === m && c.type === "overhead" && !overheadAlloc(c).length,
        ),
        costAmount,
      );
    return {
      title: "Báo cáo tổng hợp chi phí",
      headers: [
        "Kế hoạch",
        "Sản phẩm",
        "NVL (₫)",
        "Nhân công (₫)",
        "SXC (₫)",
        "Tổng (₫)",
      ],
      rows: rows.map((c) => [
        plan(c.plan)?.code,
        prod(c.product)?.name,
        Math.round(c.material),
        Math.round(c.labor),
        Math.round(c.overhead),
        Math.round(c.total),
      ]),
      chart: chartCost(rows),
      note: unallocated
        ? "Chi phí chung chưa phân bổ: " + money(unallocated)
        : "",
    };
  }
  let rows = db.calculations.filter((c) => c.period === m),
    agg = [];
  for (let c of rows) {
    let x = agg.find((x) => x.product === c.product);
    if (!x) {
      x = {
        product: c.product,
        qty: 0,
        material: 0,
        labor: 0,
        overhead: 0,
        total: 0,
      };
      agg.push(x);
    }
    for (let k of ["qty", "material", "labor", "overhead", "total"])
      x[k] += c[k];
  }
  return {
    title: "Báo cáo giá thành sản phẩm",
    headers: [
      "Sản phẩm",
      "Sản lượng",
      "NVL (₫)",
      "Nhân công (₫)",
      "SXC (₫)",
      "Tổng giá thành (₫)",
      "Giá thành đơn vị (₫)",
    ],
    rows: agg.map((c) => [
      prod(c.product)?.name,
      c.qty,
      Math.round(c.material),
      Math.round(c.labor),
      Math.round(c.overhead),
      Math.round(c.total),
      Math.round(c.total / c.qty),
    ]),
    chart: chartCost(agg),
  };
}
function reportsPage() {
  return (
    head(
      "Báo cáo tổng hợp",
      "Xem số liệu và biểu đồ sản xuất, tồn kho, chi phí và giá thành theo kỳ.",
    ) +
    panel(
      '<div class="filters"><label>Loại báo cáo<select id="reportType">' +
        options(
          [
            ["production", "Tình hình sản xuất"],
            ["stock", "Tồn kho"],
            ["cost", "Tổng hợp chi phí"],
            ["unit", "Giá thành sản phẩm"],
          ],
          reportType,
        ) +
        '</select></label><label>Kỳ báo cáo<input id="reportPeriod" type="month" value="' +
        e(reportPeriod) +
        '"></label>' +
        btn("Xem báo cáo", "viewReport()", "primary") +
        "</div>",
    ) +
    (report
      ? panel(
          table(
            report.headers,
            report.rows.map((r) =>
              r.map((v, i) => (typeof v === "number" ? fmt(v) : e(v))),
            ),
          ) +
            (report.note
              ? '<div class="body-pad"><div class="alert">' +
                e(report.note) +
                "</div></div>"
              : "") +
            (report.rows.length ? report.chart : ""),
          report.title + " · " + monthLabel(reportPeriod),
          report.rows.length
            ? '<div class="actions">' +
                btn("Xuất CSV", "exportCurrent()") +
                btn("In / lưu PDF", "printCurrent()") +
                "</div>"
            : "",
        )
      : "")
  );
}
function viewReport() {
  let m = $("#reportPeriod").value,
    t = $("#reportType").value;
  if (!/^\d{4}-\d{2}$/.test(m)) return toast("Kỳ báo cáo không hợp lệ.");
  reportType = t;
  reportPeriod = m;
  report = getReport(t, m);
  render();
  if (!report.rows.length) toast("Không có dữ liệu cho kỳ đã chọn.");
}
function exportCurrent() {
  if (report)
    exportCsv(
      "PCMS-" + reportType + "-" + reportPeriod,
      report.headers,
      report.rows,
    );
}
function printCurrent() {
  if (report)
    printReport(
      report.title + " " + monthLabel(reportPeriod),
      report.headers,
      report.rows,
    );
}

"use strict";
function overheadAlloc(c) {
  return db.allocations.filter((entry) => entry.id === c.id);
}
function overheadAllocationTable(m) {
  let arr = db.costs.filter((c) => c.type === "overhead" && c.period === m);
  return table(
    ["Khoản chi", "Kế hoạch", "Tiêu thức", "Cơ sở", "Chi phí phân bổ"],
    arr.flatMap((c) => {
      let a = overheadAlloc(c);
      return a.length
        ? a.map((x) => [
            e(c.name),
            e(planText(x.pid)),
            e(
              c.plan
                ? "Trực tiếp"
                : c.basis === "hours"
                  ? "Giờ công"
                  : "Sản lượng",
            ),
            fmt(x.weight),
            money(x.amount),
          ])
        : [[e(c.name), "—", e(c.basis), "0", "Chưa có cơ sở phân bổ"]];
    }),
  );
}
function calcData(p) {
  let a = db.costs.filter((c) => c.plan === p.id && c.period === p.period),
    material = planMaterialTotal(p.id),
    labor = a.filter((c) => c.type === "labor"),
    overheads = db.costs.filter(
      (c) => c.type === "overhead" && c.period === p.period,
    ),
    alloc = overheads.flatMap((c) =>
      overheadAlloc(c)
        .filter((x) => x.pid === p.id)
        .map((x) => ({ ...x, code: c.code })),
    ),
    m = material ?? 0,
    l = sum(labor, costAmount),
    o = sum(alloc, (x) => x.amount);
  let missing = [];
  if (material == null) missing.push("định mức hoặc đơn giá chung NVL");
  if (!labor.length) missing.push("chi phí nhân công");
  if (!alloc.length) missing.push("chi phí sản xuất chung");
  if (overheads.some((c) => !overheadAlloc(c).length))
    missing.push("cơ sở phân bổ SXC");
  if (p.actual <= 0 || p.state !== "Hoàn thành")
    missing.push("sản lượng hoàn thành");
  let total = m + l + o;
  return {
    plan: p.id,
    product: p.product,
    period: p.period,
    qty: p.actual,
    material: m,
    labor: l,
    overhead: o,
    total,
    unit: p.actual ? total / p.actual : 0,
    missing,
  };
}
function calculationPage() {
  let m = periodFilter || mon(),
    a = db.calculations.filter((c) => c.period === m);
  return (
    head(
      "Tính giá thành và lập báo cáo chi phí",
      "Tổng hợp ba loại chi phí trên sản lượng hoàn thành.",
      btn("Tính giá thành", "calculationForm()", "primary"),
    ) +
    panel(
      '<div class="body-pad"><div class="info">Giá thành đơn vị = (Chi phí NVL + Chi phí nhân công + Chi phí sản xuất chung) / Sản lượng hoàn thành.</div><div class="actions"><label>Kỳ sản xuất <select id="calcPeriod" style="width:auto" onchange="periodFilter=this.value;render()">' +
        options(
          periods().map((m) => [m, monthLabel(m)]),
          m,
        ) +
        "</select></label>" +
        btn("Chốt kỳ giá thành", "closePeriod()", "primary") +
        (locked(m)
          ? '<span class="status green">Kỳ đã chốt</span>'
          : '<span class="status orange">Kỳ chưa chốt</span>') +
        "</div></div>" +
        table(
          [
            "Kế hoạch",
            "Sản phẩm",
            "Kỳ",
            "Sản lượng",
            "NVL",
            "Nhân công",
            "SXC",
            "Tổng giá thành",
            "Giá thành / SP",
            "Trạng thái",
          ],
          a.map((c) => [
            e(plan(c.plan)?.code),
            e(prod(c.product)?.name),
            monthLabel(c.period),
            fmt(c.qty),
            money(c.material),
            money(c.labor),
            money(c.overhead),
            money(c.total),
            "<strong>" + money(c.unit) + "</strong>",
            stateBadge(locked(c.period) ? "Đã chốt" : "Bản nháp"),
          ]),
        ),
      "Kết quả giá thành",
    ) +
    panel(
      table(
        ["Mã báo cáo", "Kỳ", "Kế hoạch", "Ngày lập", "Thao tác"],
        db.reports
          .filter((r) => r.period === m)
          .map((r) => [
            e(r.code),
            monthLabel(r.period),
            e(plan(r.data.plan)?.code || r.planCode),
            dt(r.date),
            btn("Xem báo cáo", "showCostReport(" + r.id + ")"),
          ]),
      ),
      "Báo cáo chi phí đã lập",
    )
  );
}
function calculationForm() {
  if (user.role !== "accountant") return;
  let a = db.plans.filter((p) => !locked(p.period));
  if (!a.length) return toast("Không có kế hoạch thuộc kỳ chưa chốt.");
  let avail = periods().filter((m) => a.some((p) => p.period === m));
  let m = avail.includes(periodFilter) ? periodFilter : avail[0];
  let opts = (m) =>
    options(a.filter((p) => p.period === m).map((p) => [p.id, planText(p.id)]));
  openModal(
    "Tính giá thành và lập báo cáo",
    fields(
      field(
        "Kỳ sản xuất",
        "period",
        select(
          "period",
          options(
            avail.map((m) => [m, monthLabel(m)]),
            m,
          ),
        ),
      ),
      field("Kế hoạch", "plan", select("plan", opts(m))),
    ) + '<div id="calcPreview"></div>',
    async (d) => {
      let id = await requestCalculate(d);
      complete("Đã tính giá thành và lưu báo cáo.");
      showCostReport(id);
    },
    "Tính giá thành",
  );
  let refresh = () => {
    let p = plan($("#f_plan").value);
    if (!p) {
      $("#calcPreview").innerHTML =
        '<div class="alert">Không có kế hoạch.</div>';
      return;
    }
    let x = calcData(p);
    $("#calcPreview").innerHTML =
      details([
        ["Sản lượng hoàn thành", fmt(x.qty)],
        ["Chi phí NVL", money(x.material)],
        ["Chi phí nhân công", money(x.labor)],
        ["Chi phí SXC", money(x.overhead)],
        ["Tổng giá thành", money(x.total)],
        ["Giá thành / sản phẩm", money(x.unit)],
      ]) +
      (x.missing.length
        ? '<div class="alert">Thiếu: ' + e(x.missing.join(", ")) + "</div>"
        : "");
  };
  $("#f_period").onchange = () => {
    $("#f_plan").innerHTML = opts($("#f_period").value);
    refresh();
  };
  $("#f_plan").onchange = refresh;
  refresh();
}
function closePeriod() {
  if (user.role !== "accountant") return;
  let m = periodFilter || mon();
  if (locked(m)) return toast("Kỳ đã chốt.");
  let a = db.plans.filter((p) => p.period === m);
  if (
    !a.length ||
    a.some(
      (p) =>
        !db.calculations.some((c) => c.plan === p.id) ||
        calcData(p).missing.length,
    )
  )
    return toast(
      "Cần hoàn thành và tính giá thành cho mọi kế hoạch trong kỳ trước khi chốt.",
    );
  confirmAction(
    "Chốt kỳ " + monthLabel(m),
    "Sau khi chốt, không được sửa kế hoạch và chi phí của kỳ này.",
    async (d) => {
      await requestClosePeriod({ period: m });
      complete("Đã chốt kỳ giá thành.");
    },
    "Chốt kỳ",
  );
}

"use strict";
function planStatus(p) {
  return (
    stateBadge(p.state) +
    (isLate(p) ? ' <span class="status red">Chậm tiến độ</span>' : "")
  );
}
function canEditPlan(p) {
  return (
    !locked(p.period) &&
    !db.costs.some((c) => c.plan === p.id) &&
    !db.issues.some((n) => n.plan === p.id && n.state !== "cancelled") &&
    !db.receipts.some((n) => n.plan === p.id && n.state !== "cancelled") &&
    p.actual === 0
  );
}

function plansPage() {
  let a = db.plans.filter(
    (p) =>
      findBy(p, [p.code, prod(p.product)?.name]) &&
      (!statusFilter || p.state === statusFilter) &&
      (!periodFilter || p.period === periodFilter),
  );
  return (
    head(
      "Kế hoạch sản xuất",
      "Lập, sửa, xóa kế hoạch và kiểm tra nhu cầu vật tư.",
      btn("Lập kế hoạch", "planForm()", "primary"),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Trạng thái",
          [
            ["", "Tất cả"],
            ...["Chưa thực hiện", "Đang thực hiện", "Hoàn thành"].map((s) => [
              s,
              s,
            ]),
          ],
          statusFilter,
          "statusFilter",
        ) +
          selectFilter(
            "Kỳ sản xuất",
            [["", "Tất cả"], ...periods().map((m) => [m, monthLabel(m)])],
            periodFilter,
            "periodFilter",
          ),
      ) +
        table(
          [
            "Mã kế hoạch",
            "Sản phẩm",
            "SL kế hoạch",
            "Bắt đầu",
            "Kết thúc",
            "Trạng thái",
            "Thao tác",
          ],
          a.map((p) => [
            e(p.code),
            e(prod(p.product)?.name),
            fmt(p.qty),
            dt(p.start),
            dt(p.end),
            planStatus(p),
            acts(
              btn("Chi tiết", "planDetail(" + p.id + ")"),
              canEditPlan(p) ? btn("Sửa", "planForm(" + p.id + ")") : "",
              canEditPlan(p)
                ? btn("Xóa", "deletePlan(" + p.id + ")", "danger")
                : "",
            ),
          ]),
        ),
    )
  );
}
function bomNeeds(p, qty) {
  if (!p) return "";
  let rows = p.bom.map((b) => {
    let need = b.qty * qty,
      q = stock("m" + b.mid);
    return [
      e(by("materials", b.mid)?.name),
      fmt(b.qty),
      fmt(need),
      fmt(q),
      need > q
        ? '<span class="status orange">' + fmt(need - q) + "</span>"
        : "0",
    ];
  });
  return table(["Vật tư", "Định mức", "Nhu cầu", "Tồn kho", "Thiếu"], rows);
}
function planForm(id) {
  if (user.role !== "manager") return;
  let p = id ? plan(id) : null;
  if (p && !canEditPlan(p))
    return toast("Kế hoạch đã phát sinh nghiệp vụ hoặc đã chốt.");
  if (!db.products.length) return toast("Cần thêm sản phẩm trước.");
  openModal(
    p ? "Sửa kế hoạch" : "Lập kế hoạch sản xuất",
    fields(
      field(
        "Mã kế hoạch",
        "code",
        input("code", p?.code || nextCode("plans", "KH"), "text", "required"),
      ),
      field(
        "Sản phẩm",
        "product",
        select(
          "product",
          options(
            db.products.map((x) => [x.id, x.code + " — " + x.name]),
            p?.product,
          ),
        ),
      ),
      field(
        "Số lượng kế hoạch",
        "qty",
        input("qty", p?.qty || 1, "number", 'required min="1" step="1"'),
      ),
      field(
        "Kỳ sản xuất",
        "period",
        input("period", p?.period || mon(), "month", "required"),
      ),
      field(
        "Ngày bắt đầu",
        "start",
        input("start", p?.start || date(), "date", "required"),
      ),
      field(
        "Ngày kết thúc",
        "end",
        input("end", p?.end || date(), "date", "required"),
      ),
      field("Ghi chú", "note", textarea("note", displayNote(p?.note)), true),
    ) +
      '<div class="section-title"><h3>Nhu cầu vật tư</h3></div><div id="needs">' +
      bomNeeds(prod(p?.product || db.products[0].id), p?.qty || 1) +
      "</div>",
    async (d) => {
      await requestSavePlan({ ...d, id });
      complete("Đã lưu kế hoạch.");
    },
    "Xác nhận",
  );
  let update = () => {
    $("#needs").innerHTML = bomNeeds(
      prod($("#f_product").value),
      Math.max(0, num($("#f_qty").value)),
    );
  };
  $("#f_product").onchange = update;
  $("#f_qty").oninput = update;
}
function planDetail(id) {
  let p = plan(id);
  if (!p || user.role !== "manager") return;
  openModal(
    "Kế hoạch " + p.code,
    details([
      ["Sản phẩm", prod(p.product)?.name],
      ["Số lượng kế hoạch", fmt(p.qty)],
      ["Kỳ", monthLabel(p.period)],
      ["Thời gian", dt(p.start) + " – " + dt(p.end)],
      ["Trạng thái", p.state],
      ["Ghi chú", displayNote(p.note) || "—"],
    ]) + panel(bomNeeds({ bom: p.bom }, p.qty), "Nhu cầu vật tư"),
  );
}
function deletePlan(id) {
  let p = plan(id);
  if (user.role !== "manager" || !canEditPlan(p))
    return toast("Không thể xóa kế hoạch đã phát sinh dữ liệu.");
  confirmAction(
    "Xóa kế hoạch",
    "Xóa kế hoạch " + p.code + "?",
    async (d) => {
      await requestDeletePlan({ id });
      complete("Đã xóa kế hoạch.");
    },
    "Xóa",
  );
}

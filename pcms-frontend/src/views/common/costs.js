"use strict";
const costViews = { labor: laborView, overhead: overheadView };
const costAmount = (c) => c.amount;
function costPage(type) {
  let a = db.costs.filter(
    (c) =>
      c.type === type &&
      findBy(c, [c.code, c.name, planText(c.plan), c.department]) &&
      (!periodFilter || c.period === periodFilter),
  );
  const view = costViews[type];
  return (
    head(
      costLabels[type],
      view.description,
      btn("Ghi nhận chi phí", "costForm('" + type + "')", "primary"),
    ) +
    cards(
      card("Tổng chi phí", money(sum(a, costAmount))),
      card("Khoản chi", a.length),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Kỳ",
          [["", "Tất cả"], ...periods().map((m) => [m, monthLabel(m)])],
          periodFilter,
          "periodFilter",
        ),
      ) +
        table(
          [
            "Mã chi phí",
            "Khoản chi",
            "Kỳ / kế hoạch",
            "Ngày",
            ...view.columns,
            "Số lượng / công",
            "Đơn giá",
            "Thành tiền",
            "Thao tác",
          ],
          a.map((c) => [
            e(c.code),
            e(c.name),
            monthLabel(c.period) +
              '<span class="sub">' +
              e(c.plan ? planText(c.plan) : "Chi phí chung toàn kỳ") +
              "</span>",
            dt(c.date),
            ...(type === "labor"
                ? [e(c.department || "—"), "Giờ công"]
                : [
                    e(
                      c.basis === "hours"
                        ? "Giờ công"
                        : c.basis === "output"
                          ? "Sản lượng kế hoạch"
                          : "Theo kế hoạch",
                    ),
                  ]),
            fmt(c.qty),
            money(c.price),
            "<strong>" + money(costAmount(c)) + "</strong>",
            acts(
              btn("Chi tiết", "costDetail(" + c.id + ")"),
              !locked(c.period)
                ? btn("Sửa", "costForm('" + type + "'," + c.id + ")")
                : "",
              !locked(c.period)
                ? btn("Xóa", "deleteCost(" + c.id + ")", "danger")
                : '<span class="status green">Đã khóa</span>',
            ),
          ]),
        ),
    ) +
    (type === "overhead"
      ? panel(
          overheadAllocationTable(periodFilter || mon()),
          "Kết quả phân bổ SXC · " + monthLabel(periodFilter || mon()),
        )
      : "")
  );
}
function costDetail(id) {
  if (user.role !== "accountant") return;
  let c = by("costs", id);
  openModal(
    "Chi tiết " + c.code,
    details([
      ["Loại chi phí", costLabels[c.type]],
      ["Khoản chi", c.name],
      ["Kỳ", monthLabel(c.period)],
      ["Kế hoạch", c.plan ? planText(c.plan) : "Toàn kỳ"],
      ["Ngày", dt(c.date)],
      ["Số lượng / công", fmt(c.qty)],
      ["Đơn giá", money(c.price)],
      ["Thành tiền", money(costAmount(c))],
      ["Bộ phận", c.department || "—"],
      ["Trạng thái", locked(c.period) ? "Đã chốt" : "Chưa chốt"],
    ]),
  );
}
function costForm(type, id) {
  if (user.role !== "accountant") return;
  let c = id ? by("costs", id) : null;
  if (c && locked(c.period)) return toast("Kỳ đã chốt.");
  if (!periods().some((m) => !locked(m)))
    return toast("Không có kỳ sản xuất đang mở.");
  let pp =
      c?.period || periodFilter || periods().find((m) => !locked(m)) || mon(),
    planOpts = (m) =>
      options(
        db.plans
          .filter((p) => p.period === m && !locked(m))
          .map((p) => [p.id, planText(p.id)]),
        c?.plan || "",
        type === "overhead" ? "Toàn kỳ (phân bổ)" : "Chọn kế hoạch",
      );
  openModal(
    (c ? "Sửa " : "Ghi nhận ") + costLabels[type].toLowerCase(),
    fields(
      field(
        "Mã chi phí",
        "code",
        input("code", c?.code || nextCode("costs", "CP"), "text", "required"),
      ),
      field(
        "Tên khoản chi",
        "name",
        input("name", c?.name, "text", "required"),
      ),
      field(
        "Kỳ sản xuất",
        "period",
        select(
          "period",
          options(
            periods()
              .filter((m) => !locked(m))
              .map((m) => [m, monthLabel(m)]),
            pp,
          ),
        ),
      ),
      field("Kế hoạch sản xuất", "plan", select("plan", planOpts(pp))),
      field(
        "Ngày chi phí",
        "date",
        input("date", c?.date || date(), "date", "required"),
      ),
      ...costViews[type].fields(c),
      ...(type === "overhead"
        ? [
            field(
              "Số tiền (₫)",
              "price",
              input(
                "price",
                c?.price ?? "",
                "number",
                'min="0" step="any" required',
              ),
            ),
          ]
        : [
            field(
              "Số công / giờ công",
              "qty",
              input(
                "qty",
                c?.qty || 1,
                "number",
                'min="0.000001" step="any" required',
              ),
            ),
            field(
              "Đơn giá (₫)",
              "price",
              input(
                "price",
                c?.price ?? "",
                "number",
                'min="0" step="any" required',
              ),
            ),
          ]),
    ) +
      '<div class="info">Thành tiền: <strong id="costTotal">0 ₫</strong></div>',
    async (d) => {
      await requestSaveCost({ ...d, type, id });
      complete("Đã lưu chi phí.");
    },
    "Xác nhận lưu",
  );
  let total = () => {
    $("#costTotal").textContent = money(
      num($("#f_price").value) *
        (type === "overhead" ? 1 : num($("#f_qty").value)),
    );
  };
  total();
  $("#f_price").oninput = total;
  if ($("#f_qty")) $("#f_qty").oninput = total;
  $("#f_period").onchange = () => {
    $("#f_plan").innerHTML = planOpts($("#f_period").value);
    $("#f_date").value =
      $("#f_period").value === mon() ? date() : $("#f_period").value + "-01";
  };
}
function deleteCost(id) {
  if (user.role !== "accountant") return;
  let c = by("costs", id);
  if (locked(c.period)) return toast("Kỳ đã chốt.");
  confirmAction(
    "Xóa khoản chi",
    "Xóa " + c.code + "?",
    async (d) => {
      await requestDeleteCost({ id });
      complete("Đã xóa khoản chi.");
    },
    "Xóa",
  );
}

"use strict";
function progress(p) {
  let percent = Math.round((p.actual / p.qty) * 100);
  return (
    "<strong>" +
    fmt(p.actual) +
    " / " +
    fmt(p.qty) +
    '</strong><div class="progress"><i style="width:' +
    Math.min(percent, 100) +
    '%"></i></div><span class="sub">' +
    percent +
    "%</span>"
  );
}
function trackingPage() {
  let a = db.plans.filter(
    (p) =>
      findBy(p, [p.code, prod(p.product)?.name]) &&
      (!statusFilter || p.state === statusFilter),
  );
  return (
    head(
      "Theo dõi sản xuất",
      "Đối chiếu kế hoạch và thực tế, cập nhật tiến độ sản xuất.",
    ) +
    cards(
      card("Kế hoạch sản xuất", db.plans.length),
      card(
        "Đã hoàn thành",
        db.plans.filter((p) => p.state === "Hoàn thành").length,
      ),
      card("Chậm tiến độ", db.plans.filter(isLate).length),
      card(
        "Vượt định mức NVL",
        db.plans.filter((p) => exceeds(p).length).length,
      ),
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
        ),
      ) +
        table(
          [
            "Kế hoạch",
            "Sản phẩm",
            "Tiến độ thực tế",
            "Hạn hoàn thành",
            "Trạng thái",
            "Định mức",
            "Thao tác",
          ],
          a.map((p) => [
            e(p.code),
            e(prod(p.product)?.name),
            progress(p),
            dt(p.end),
            planStatus(p),
            exceeds(p).length
              ? '<span class="status orange">Vượt định mức</span>'
              : '<span class="status green">Đúng định mức</span>',
            acts(
              btn("Chi tiết", "trackingDetail(" + p.id + ")"),
              !locked(p.period)
                ? btn("Cập nhật", "progressForm(" + p.id + ")", "primary")
                : "",
            ),
          ]),
        ),
    )
  );
}
function trackingDetail(id) {
  if (user.role !== "manager") return;
  let p = plan(id);
  openModal(
    "Theo dõi " + p.code,
    details([
      ["Sản phẩm", prod(p.product)?.name],
      ["Sản lượng", p.actual + " / " + p.qty],
      ["Trạng thái", p.state],
      ["Ngày kết thúc", dt(p.end)],
    ]) +
      (isLate(p)
        ? '<div class="alert">Kế hoạch đang chậm tiến độ.</div>'
        : "") +
      panel(
        table(
          ["Nguyên liệu", "Theo định mức", "Đã xuất", "Chênh lệch"],
          p.bom.map((b) => {
            let used = issuedQty(p.id, b.mid),
              need = p.qty * b.qty;
            return [
              e(by("materials", b.mid)?.name),
              fmt(need),
              fmt(used),
              used > need
                ? '<span class="status orange">Vượt ' +
                  fmt(used - need) +
                  "</span>"
                : fmt(used - need),
            ];
          }),
        ),
        "Sử dụng nguyên vật liệu",
      ) +
      panel(
        table(
          ["Loại chi phí", "Phát sinh"],
          Object.entries(costLabels).map(([k, l]) => [
            e(l),
            k === "material" ? materialMoney(planMaterialTotal(p.id)) : money(
              sum(
                db.costs.filter((c) => c.plan === p.id && c.type === k),
                costAmount,
              ),
            ),
          ]),
        ),
        "Chi phí phát sinh",
      ),
  );
}
function progressForm(id) {
  if (user.role !== "manager") return;
  let p = plan(id);
  if (locked(p.period)) return toast("Kỳ đã chốt, không thể cập nhật.");
  openModal(
    "Cập nhật tiến độ " + p.code,
    details([
      ["Sản phẩm", itemLabel("p" + p.product)],
      ["Số lượng kế hoạch", p.qty],
    ]) +
      fields(
        field(
          "Sản lượng thực tế",
          "actual",
          input(
            "actual",
            p.actual,
            "number",
            'required min="0" step="1" max="' + p.qty + '"',
          ),
        ),
        field(
          "Trạng thái",
          "state",
          select(
            "state",
            options(
              ["Chưa thực hiện", "Đang thực hiện", "Hoàn thành"].map((s) => [
                s,
                s,
              ]),
              p.state,
            ),
          ),
        ),
      ) + '<div class="info">Khi chọn Hoàn thành, hệ thống tự nhập thành phẩm vào kho SPSX.</div>',
    async (d) => {
      req(
        (Number(d.actual) === p.qty) === (d.state === "Hoàn thành"),
        "Trạng thái phải khớp sản lượng hoàn thành.",
      );
      await requestUpdateProgress({ ...d, id: p.id });
      complete(d.state === "Hoàn thành" ? "Đã hoàn thành và ghi nhận tồn kho tự sản xuất." : "Đã cập nhật tiến độ.");
    },
    "Cập nhật",
  );
}

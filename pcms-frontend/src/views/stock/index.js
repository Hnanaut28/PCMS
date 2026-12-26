"use strict";
function stockPage() {
  let a = allItems().filter(
    ([id, x]) =>
      findBy(x, [x.code, x.name]) && (!statusFilter || stockOrigin(id) === statusFilter),
  );
  return (
    head(
      "Quản lý tồn kho",
      "SPN là hàng nhập ngoài đã xác nhận. SPSX tự tăng khi kế hoạch hoàn thành.",
    ) +
    cards(
      card("Loại vật tư", db.materials.length),
      card("Mã nhập ngoài", purchasedItems().length),
      card("Mã tự sản xuất", db.products.length),
      card(
        "Vật tư dưới tồn tối thiểu",
        db.materials.filter((m) => stock("m" + m.id) <= m.min).length,
      ),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Loại mặt hàng",
          [
            ["", "Tất cả"],
            ["m", "Vật tư"],
            ["purchased", "Nhập ngoài (SPN)"],
            ["manufactured", "Tự sản xuất (SPSX)"],
          ],
          statusFilter,
          "statusFilter",
        ),
      ) +
        table(
          [
            "Mã mặt hàng",
            "Tên",
            "Loại",
            "ĐVT",
            "Tồn kho",
            "Tồn tối thiểu",
            "Tình trạng",
            "Thao tác",
          ],
          a.map(([id, x]) => {
            const pending = db.checks.find(n => n.item === id && n.state === "draft");
            let q = stock(id);
            return [
              e(x.code),
              e(x.name),
              stockLabels[stockOrigin(id)],
              e(x.unit),
              "<strong>" + fmt(q) + "</strong>",
              id[0] === "m" ? fmt(x.min) : "—",
              q === 0
                ? '<span class="status red">Hết hàng</span>'
                : id[0] === "m" && q <= x.min
                  ? '<span class="status orange">Sắp hết</span>'
                  : '<span class="status green">Bình thường</span>',
              acts(
                btn("Lịch sử", "stockHistory('" + id + "')"),
                pending ? btn("Kiểm đếm", "countForm(" + pending.id + ")") : "",
              ),
            ];
          }),
        ),
    )
  );
}
function stockHistory(id) {
  if (user.role !== "warehouse") return;
  let q = 0;
  openModal(
    "Lịch sử " + itemLabel(id),
    details([["Nguồn", stockLabels[stockOrigin(id)]], ["Tồn hiện tại", fmt(stock(id)) + " " + item(id).unit]]) +
      table(
        ["Ngày", "Chứng từ", "Nghiệp vụ", "Thay đổi", "Số tồn", "Người lập"],
        movements(id).map((m) => {
          q += m.delta;
          return [
            dt(m.date),
            e(m.code),
            e(m.plan ? m.kind + " · " + plan(m.plan)?.code : m.kind),
            (m.delta >= 0 ? "+" : "") + fmt(m.delta),
            fmt(q),
            e(displayName(m.creator)),
          ];
        }),
      ),
  );
}

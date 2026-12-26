"use strict";
function materialPrice(mid) {
  return db.materialPrices?.find(row => row.mid === mid)?.price;
}
function planMaterialTotal(planId) {
  return db.materialTotals?.find(row => row.plan === planId)?.amount;
}
function materialMoney(value) {
  return value == null ? "Chưa có giá" :
    Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 6 }) + " ₫";
}
function materialPage() {
  const prices = db.materials.map(m => [
    e(m.code), "<strong>" + e(m.name) + "</strong>", e(m.unit),
    "<strong>" + materialMoney(materialPrice(m.id)) + "</strong>",
    fmt(db.products.filter(p => p.bom.some(b => b.mid === m.id)).length),
  ]);
  const products = db.products.filter(p => findBy(p, [p.code, p.name]));
  return head("Chi phí nguyên vật liệu",
    "Khai báo đơn giá một lần cho mỗi nguyên liệu. Sản phẩm tự dùng giá theo định mức.",
    btn("Cập nhật đơn giá", "materialPriceForm()", "primary")) +
    panel(table(["Mã vật tư", "Nguyên liệu", "Đơn vị", "Đơn giá chung", "Số sản phẩm sử dụng"], prices),
      "Bảng giá chung") +
    panel(filterBar("", "Tìm mã, tên sản phẩm") +
      table(["Mã sản phẩm", "Sản phẩm", "Định mức cho một sản phẩm", "Chi phí NVL / sản phẩm"],
        products.map(p => {
          const ready = p.bom.length && p.bom.every(b => materialPrice(b.mid) != null);
          const total = sum(p.bom, b => b.qty * materialPrice(b.mid));
          return [
            e(p.code), e(p.name),
            p.bom.map(b => {
              const m = by("materials", b.mid);
              const price = materialPrice(b.mid);
              return e(m.name) + " · " + fmt(b.qty) + " " + e(m.unit) +
                " × " + materialMoney(price) +
                (price == null ? "" : " = " + materialMoney(b.qty * price));
            }).join("<br>"),
            ready ? "<strong>" + materialMoney(total) + "</strong>" : "Thiếu định mức hoặc giá",
          ];
        })) +
      '<div class="body-pad"><div class="info">Giá thành kế hoạch dùng định mức đã lưu khi lập kế hoạch nhân với sản lượng thực tế. Đổi giá không làm thay đổi kỳ đã chốt hoặc giá nhập kho.</div></div>',
      "Chi phí theo định mức sản phẩm");
}

function materialPriceForm() {
  if (user.role !== "accountant") return;
  openModal("Cập nhật đơn giá chung",
    fields(...db.materials.map(m => {
      const name = "price_" + m.id;
      return field(m.name + " (₫/" + m.unit + ")", name,
        input(name, materialPrice(m.id) ?? "", "number", 'min="0.000001" step="0.000001" required'));
    })) +
    '<div class="info">Giá mới áp dụng cho tất cả kế hoạch thuộc kỳ chưa chốt. Báo cáo đã lập vẫn giữ số liệu lúc lập.</div>',
    async data => {
      const prices = db.materials.map(m => ({mid: m.id, price: data["price_" + m.id]}));
      await requestSaveMaterialPrices({prices});
      complete("Đã cập nhật đơn giá chung và chi phí các kế hoạch chưa chốt.");
    }, "Lưu bảng giá");
}

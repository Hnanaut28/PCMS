"use strict";
function productsPage() {
  let a = db.products.filter((p) => findBy(p, [p.code, purchasedFor(p.id)?.code, p.name, p.spec]));
  return (
    head(
      "Quản lý sản phẩm",
      "Danh mục sản phẩm và định mức nguyên vật liệu.",
      btn("Thêm sản phẩm", "productForm()", "primary"),
    ) +
    panel(
      filterBar() +
        table(
          [
            "Mã tự sản xuất",
            "Mã nhập ngoài",
            "Tên sản phẩm",
            "Quy cách",
            "ĐVT",
            "Định mức NVL",
            "Thao tác",
          ],
          a.map((p) => [
            e(p.code),
            e(purchasedFor(p.id)?.code || "—"),
            "<strong>" + e(p.name) + "</strong>",
            e(p.spec),
            e(p.unit),
            fmt(p.bom.length) + " vật tư",
            acts(
              btn("Chi tiết", "productDetail(" + p.id + ")"),
              btn("Sửa", "productForm(" + p.id + ")"),
              btn("Xóa", "deleteProduct(" + p.id + ")", "danger"),
            ),
          ]),
        ),
    )
  );
}
function productDetail(id) {
  let p = prod(id);
  if (!p || user.role !== "manager") return;
  openModal(
    "Chi tiết " + p.name,
    details([
      ["Mã sản phẩm", p.code],
      ["Tên sản phẩm", p.name],
      ["Quy cách", p.spec],
      ["Đơn vị tính", p.unit],
    ]) +
      panel(
        table(
          ["Vật tư", "ĐVT", "Định mức / sản phẩm", "Đơn giá chung", "Thành tiền"],
          p.bom.map((b) => [
            e(by("materials", b.mid)?.name),
            e(by("materials", b.mid)?.unit),
            fmt(b.qty),
            materialMoney(materialPrice(b.mid)),
            materialMoney(materialPrice(b.mid) == null ? null : b.qty * materialPrice(b.mid)),
          ]),
        ),
        "Định mức nguyên vật liệu",
      ),
  );
}
function productForm(id) {
  if (user.role !== "manager") return;
  let p = id ? prod(id) : null;
  openModal(
    p ? "Sửa sản phẩm" : "Thêm sản phẩm",
    fields(
      field(
        "Mã tự sản xuất (tự tạo mã SPN cùng đuôi)",
        "code",
        input(
          "code",
          p?.code || nextCode("products", "SPSX"),
          "text",
          "required",
        ),
      ),
      field("Tên sản phẩm", "name", input("name", p?.name, "text", "required")),
      field("Quy cách", "spec", input("spec", p?.spec, "text", "required")),
      field(
        "Đơn vị tính",
        "unit",
        input("unit", p?.unit || "cái", "text", "required"),
      ),
    ) + lineTable("bom", p?.bom),
    async (d) => {
      await requestSaveProduct({ ...d, id, bom: readLines("bom") });
      complete("Đã lưu sản phẩm.");
    },
  );
  setupLines();
}
function deleteProduct(id) {
  if (user.role !== "manager") return;
  let p = prod(id);
  const ids = ["p" + id, "p" + purchasedFor(id)?.id];
  if (
    db.plans.some((x) => x.product === id) ||
    db.receipts.some((n) => n.lines.some((l) => ids.includes(l.item))) ||
    db.issues.some((n) => n.lines.some((l) => ids.includes(l.item))) ||
    db.checks.some((n) => ids.includes(n.item))
  )
    return toast("Không thể xóa sản phẩm đã có kế hoạch hoặc chứng từ kho.");
  confirmAction(
    "Xóa sản phẩm",
    "Xóa " + p.name + " khỏi danh mục?",
    async (d) => {
      await requestDeleteProduct({ id });
      complete("Đã xóa sản phẩm.");
    },
    "Xóa",
  );
}

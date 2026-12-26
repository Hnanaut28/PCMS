"use strict";
function lineRow(type, line = {}) {
  let isBom = type === "bom";
  return (
    '<tr><td class="item-col"><select name="lineItem" aria-label="' +
    (isBom ? "Vật tư" : "Mặt hàng") +
    '">' +
    (isBom
      ? options(
          db.materials.map((m) => [m.id, m.code + " — " + m.name]),
          line.mid,
        )
      : itemOptions(line.item, type === "receipt" ? "receipt" : "")) +
    '</select></td><td><span class="line-unit">—</span></td><td><input aria-label="Số lượng" name="lineQty" type="number" min="0.000001" step="any" value="' +
    e(line.qty ?? 1) +
    '" required></td>' +
    (type === "receipt"
      ? '<td><input aria-label="Đơn giá nhập" name="linePrice" type="number" min="0" step="any" value="' +
        e(line.price ?? 0) +
        '" required></td>'
      : "") +
    '<td><button type="button" class="danger" aria-label="Xóa dòng" onclick="this.closest(\'tr\').remove();updateLines()">✕</button></td></tr>'
  );
}
function lineTable(type, lines = []) {
  return (
    '<div class="section-title"><h3>' +
    (type === "bom" ? "Định mức nguyên vật liệu" : "Danh sách mặt hàng") +
    "</h3>" +
    btn("Thêm dòng", "addLine('" + type + "')") +
    '</div><div class="line-table"><table><thead><tr><th>' +
    (type === "bom" ? "Vật tư" : "Mặt hàng") +
    "</th><th>ĐVT</th><th>Số lượng</th>" +
    (type === "receipt" ? "<th>Đơn giá nhập (₫)</th>" : "") +
    '<th></th></tr></thead><tbody id="lines" data-type="' +
    type +
    '">' +
    (lines.length ? lines : [{}]).map((x) => lineRow(type, x)).join("") +
    "</tbody></table></div>"
  );
}
function addLine(type) {
  $("#lines").insertAdjacentHTML("beforeend", lineRow(type));
  updateLines();
}
function updateLines() {
  let t = $("#lines");
  if (!t) return;
  for (let r of t.rows) {
    let v = r.querySelector("[name=lineItem]").value,
      x = t.dataset.type === "bom" ? by("materials", v) : item(v);
    r.querySelector(".line-unit").textContent = x?.unit || "—";
    let price = r.querySelector("[name=linePrice]");
    if (price) {
      price.disabled = stockOrigin(v) === "manufactured";
      if (price.disabled) price.value = 0;
    }
  }
  const planField = $("#f_plan");
  if (t.dataset.type === "receipt" && planField) {
    planField.disabled = Array.from(t.rows).some(row =>
      stockOrigin(row.querySelector("[name=lineItem]").value) === "purchased");
    if (planField.disabled) planField.value = "";
  }
}
function setupLines() {
  updateLines();
  $("#lines").addEventListener("change", (ev) => {
    if (ev.target.name === "lineItem") {
      let v = ev.target.value;
      let input = ev.target.closest("tr").querySelector("[name=linePrice]");
      if (input) input.value = refPrice(v);
    }
    updateLines();
  });
}
function readLines(type) {
  let list = $$("#lines tr").map((r) => {
    let v = r.querySelector("[name=lineItem]").value,
      q = r.querySelector("[name=lineQty]").value;
    req(positive(q), "Số lượng phải lớn hơn 0.");
    if (type === "bom") {
      req(by("materials", v), "Vật tư không tồn tại.");
      return { mid: Number(v), qty: Number(q) };
    }
    req(item(v), "Mặt hàng không tồn tại.");
    let price =
      type === "receipt" ? r.querySelector("[name=linePrice]").value : 0;
    req(
      type !== "receipt" || nonnegative(String(price)),
      "Đơn giá không hợp lệ.",
    );
    return { item: v, qty: Number(q), price: Number(price) };
  });
  req(list.length > 0, "Cần ít nhất một dòng.");
  let keys = list.map((x) => x.item || x.mid);
  req(
    new Set(keys).size === keys.length,
    "Mỗi mặt hàng/vật tư chỉ được chọn một lần.",
  );
  return list;
}

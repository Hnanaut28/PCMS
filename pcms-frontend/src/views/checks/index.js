"use strict";
const checkLabels = {
  draft: "Chờ kiểm đếm",
  review: "Chênh lệch · Chờ quản lý",
  match: "Bình thường",
  book: "Giữ số hệ thống",
  actual: "Đã điều chỉnh",
  confirmed: "Đã xác nhận",
  cancelled: "Đã hủy",
};
const checkStatus = n => n.decision || n.state;
const countFmt = n => n == null ? "—" : Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 6 });
function countDifference(actual, book) {
  if (actual == null || actual === "") return "—";
  const delta = Number((actual - book).toFixed(6));
  return (delta > 0 ? "+" : "") + countFmt(delta);
}
function checksPage() {
  const manager = user.role === "manager";
  const rows = db.checks.filter(n =>
    findBy(n, [n.code, itemLabel(n.item), n.location]) &&
    (!statusFilter || checkStatus(n) === statusFilter)
  ).reverse();
  return head("Kiểm kê kho", manager
    ? "Lập phiếu cho Thủ kho và duyệt các chênh lệch sau kiểm đếm."
    : "Nhập số đếm thực tế. Phiếu có chênh lệch sẽ được chuyển cho Quản lý.",
    manager ? btn("Lập phiếu kiểm kê", "checkForm()", "primary") : ""
  ) + panel(
    filterBar(selectFilter("Trạng thái", [["", "Tất cả"], ...Object.entries(checkLabels)],
      statusFilter, "statusFilter")) +
    table(["Mã phiếu", "Mặt hàng", "Khu vực", "Hệ thống", "Thực tế", "Chênh lệch", "Trạng thái", "Thao tác"],
      rows.map(n => [
        e(n.code) + '<span class="sub">' + dt(n.date) + "</span>",
        e(itemLabel(n.item)) + '<span class="sub">' + e(item(n.item)?.unit) + "</span>",
        e(n.location), countFmt(n.book), countFmt(n.actual),
        countDifference(n.actual, n.book), stateBadge(checkLabels[checkStatus(n)]),
        acts(
          btn("Chi tiết", "checkDetail(" + n.id + ")"),
          !manager && n.state === "draft" ? btn("Kiểm đếm", "countForm(" + n.id + ")", "primary") : "",
          manager && n.state === "review" ? btn("Duyệt", "reviewForm(" + n.id + ")", "primary") : "",
          manager && ["draft", "review"].includes(n.state)
            ? btn("Hủy", "cancelCheck(" + n.id + ")", "danger") : ""
        ),
      ]))
  );
}

function checkForm(id) {
  if (user.role !== "manager") return;
  const sel = id || allItems()[0]?.[0];
  if (!sel) return toast("Chưa có mặt hàng để kiểm kê.");
  openModal("Lập phiếu kiểm kê", fields(
    field("Mã phiếu", "code", input("code", nextCode("checks", "KK"), "text", "required")),
    field("Ngày lập", "date", input("date", date(), "date", "readonly")),
    field("Mặt hàng", "item", select("item", itemOptions(sel))),
    field("Khu vực / vị trí", "location", input("location", "Kho", "text", "required")),
    field("Tồn hệ thống", "book", input("book", countFmt(stock(sel)), "text", "readonly"))
  ), async d => {
    await requestCreateCheck({code: d.code, item: d.item, location: d.location});
    closeModal();
    go("checks");
    toast("Đã giao phiếu cho Thủ kho.");
  }, "Giao kiểm kê");
  $("#f_item").onchange = () => {
    $("#f_book").value = countFmt(stock($("#f_item").value));
  };
}

function countForm(id) {
  if (user.role !== "warehouse") return;
  const n = by("checks", id);
  if (n?.state !== "draft") return;
  const book = n.currentStock;
  openModal("Kiểm đếm " + n.code,
    details([["Mặt hàng", itemLabel(n.item)], ["Khu vực", n.location]]) +
    fields(
      field("Tồn hệ thống", "book", input("book", countFmt(book), "text", "readonly")),
      field("Số thực tế (" + item(n.item).unit + ")", "actual",
        input("actual", "", "number", 'required min="0" step="0.000001" placeholder="Nhập số đếm"')),
      field("Ghi chú (nếu có)", "reason", textarea("reason", ""), true)
    ) + '<div class="info" aria-live="polite">Chênh lệch: <strong id="diff">—</strong><div id="countHint"></div></div>',
    async d => {
      await requestCountCheck({id, book, actual: d.actual, reason: d.reason});
      complete(by("checks", id).decision === "match"
        ? "Bình thường. Số thực tế khớp hệ thống."
        : "Đã gửi chênh lệch cho Quản lý. Tồn kho chưa thay đổi.");
    }, "Xác nhận kiểm đếm");
  const actual = $("#f_actual");
  actual.oninput = () => {
    const value = actual.validity.valid ? actual.value : "";
    $("#diff").textContent = countDifference(value, book);
    $("#countHint").textContent = !value ? "" : Number(value) === book
      ? "Bình thường" : "Chờ Quản lý duyệt sau khi xác nhận.";
  };
  actual.focus();
}

function checkData(n) {
  return details([
    ["Mặt hàng", itemLabel(n.item)], ["Khu vực", n.location],
    ["Người lập", displayName(n.creator)], ["Trạng thái", checkLabels[checkStatus(n)]],
    ["Tồn hệ thống", countFmt(n.book)], ["Thực tế", countFmt(n.actual)],
    ["Chênh lệch", countDifference(n.actual, n.book)], ["Đơn vị", item(n.item).unit],
    ["Người kiểm đếm", displayName(n.countedBy) || "—"], ["Ghi chú", n.reason || "—"],
    ["Người xác nhận", displayName(n.confirmedBy) || "—"],
    ["Ngày", dt(n.date)],
  ]);
}
function checkDetail(id) {
  const n = by("checks", id);
  openModal("Biên bản " + n.code, checkData(n));
}
function reviewForm(id) {
  if (user.role !== "manager") return;
  const n = by("checks", id);
  if (n?.state !== "review") return;
  const stale = n.currentStock !== n.book;
  const choices = [["book", "Hệ thống đúng — giữ tồn " + countFmt(n.currentStock)]];
  if (!stale) choices.push(["actual", "Thực tế đúng — cập nhật tồn thành " + countFmt(n.actual)]);
  openModal("Duyệt chênh lệch " + n.code, checkData(n) +
    (stale ? '<div class="error">Tồn hiện tại đã thay đổi. Để điều chỉnh, hãy hủy phiếu và lập phiếu mới để đếm lại.</div>' : "") +
    fields(field("Kết luận", "decision",
      select("decision", options(choices, "", "Chọn số lượng đúng")), true)),
    async d => {
      if (!d.decision) throw Error("Hãy chọn số lượng đúng.");
      await requestReviewCheck({id, decision: d.decision});
      complete(d.decision === "actual" ? "Đã điều chỉnh tồn kho theo thực tế." : "Đã giữ nguyên tồn hệ thống.");
    }, "Xác nhận kết luận");
}
function cancelCheck(id) {
  if (user.role !== "manager") return;
  const n = by("checks", id);
  confirmAction("Hủy phiếu " + n.code, "Tồn kho sẽ được giữ nguyên.", async () => {
    await requestCancelCheck({id});
    complete("Đã hủy phiếu kiểm kê.");
  }, "Hủy phiếu");
}

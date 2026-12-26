"use strict";
function notesPage(k, view) {
  let receipt = k === "receipts",
    a = db[k].filter(
      (n) =>
        findBy(n, [
          n.code,
          n.partner,
          planText(n.plan),
          ...n.lines.map((l) => itemLabel(l.item)),
        ]) &&
        (!statusFilter || n.state === statusFilter),
    );
  return (
    head(
      view.title,
      view.description,
      btn(
        view.action,
        "noteForm('" + k + "')",
        "primary",
      ),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Trạng thái",
          [
            ["", "Tất cả"],
            ["draft", "Chờ xác nhận"],
            ["confirmed", "Đã xác nhận"],
            ["cancelled", "Đã hủy"],
          ],
          statusFilter,
          "statusFilter",
        ),
      ) +
        table(
          [
            "Mã phiếu",
            "Ngày",
            "" + (receipt ? "Nguồn nhập" : "Nơi nhận"),
            "Kế hoạch",
            "Mặt hàng",
            "Người lập",
            "Trạng thái",
            "Thao tác",
          ],
          a.map((n) => [
            e(n.code),
            dt(n.date),
            e(n.partner),
            e(n.plan ? plan(n.plan)?.code : "—"),
            n.lines
              .map(
                (l) =>
                  e(itemLabel(l.item)) +
                  ": " +
                  fmt(l.qty) +
                  " " +
                  e(item(l.item)?.unit),
              )
              .join("<br>"),
            e(displayName(n.creator)),
            stateBadge(labelState(n.state)),
            acts(
              btn("Chi tiết", "noteDetail('" + k + "'," + n.id + ")"),
              n.state === "draft"
                ? btn(
                    "Xác nhận",
                    "confirmNote('" + k + "'," + n.id + ")",
                    "primary",
                  )
                : "",
              n.state === "draft"
                ? btn("Hủy", "cancelNote('" + k + "'," + n.id + ")", "danger")
                : "",
            ),
          ]),
        ),
    )
  );
}
function noteForm(k) {
  if (user.role !== "warehouse") return;
  let receipt = k === "receipts";
  openModal(
    receipt ? "Lập phiếu nhập kho" : "Lập phiếu xuất kho",
    fields(
      field(
        "Mã phiếu",
        "code",
        input("code", nextCode(k, receipt ? "PN" : "PX"), "text", "required"),
      ),
      field(
        "Ngày " + (receipt ? "nhập" : "xuất"),
        "date",
        input("date", date(), "date", 'required max="' + date() + '"'),
      ),
      field(
        receipt ? "Nguồn nhập / nhà cung cấp" : "Nơi nhận",
        "partner",
        input("partner", "", "text", "required"),
      ),
      field(
        "Kế hoạch sản xuất (nếu liên quan)",
        "plan",
        select(
          "plan",
          options(
            db.plans
              .filter((p) => !locked(p.period))
              .map((p) => [p.id, planText(p.id)]),
            "",
            "Không liên kết",
          ),
        ),
      ),
    ) +
      lineTable(receipt ? "receipt" : "issue") +
      (receipt
        ? '<div class="info">Chỉ nhập vật tư và hàng mua ngoài (SPN). Hàng tự sản xuất (SPSX) tự vào kho khi kế hoạch hoàn thành.</div>'
        : ""),
    async (d) => {
      const save = receipt ? requestCreateReceipt : requestCreateIssue;
      await save({
        ...d,
        lines: readLines(receipt ? "receipt" : "issue"),
      });
      complete("Đã lưu phiếu, chờ xác nhận.");
    },
    "Lưu phiếu",
  );
  setupLines();
}
function noteDetail(k, id) {
  if (user.role !== "warehouse") return;
  let n = by(k, id);
  openModal(
    "Chi tiết " + n.code,
    details([
      ["Ngày chứng từ", dt(n.date)],
      ["Nguồn / nơi nhận", n.partner],
      ["Kế hoạch", n.plan ? planText(n.plan) : "—"],
      ["Trạng thái", labelState(n.state)],
      ["Người lập", displayName(n.creator)],
      ["Thời điểm lập", n.created?.replace("T", " ").slice(0, 19) || "—"],
    ]) +
      table(
        ["Mặt hàng", "ĐVT", "SL"],
        n.lines.map((l) => [
          e(itemLabel(l.item)),
          e(item(l.item)?.unit),
          fmt(l.qty),
        ]),
      ),
  );
}
function confirmNote(k, id) {
  if (user.role !== "warehouse") return;
  let n = by(k, id),
    receipt = k === "receipts";
  if (!n || n.state !== "draft") return;
  openModal(
    "Xác nhận " + n.code,
    details([
      ["Ngày", dt(n.date)],
      ["Nguồn / nơi nhận", n.partner],
    ]) +
      table(
        [
          "Mặt hàng",
          "Tồn hiện tại",
          "Số lượng " + (receipt ? "nhập" : "xuất"),
          "Tồn sau xác nhận",
        ],
        n.lines.map((l) => [
          e(itemLabel(l.item)),
          fmt(stock(l.item)),
          fmt(l.qty),
          fmt(stock(l.item) + (receipt ? 1 : -1) * l.qty),
        ]),
      ) +
      '<div class="info">Tồn kho chỉ thay đổi sau khi xác nhận phiếu.</div>',
    async (d) => {
      await requestConfirmDocument({ id });
      complete("Đã xác nhận phiếu và cập nhật tồn kho.");
    },
    "Xác nhận",
  );
}
function cancelNote(k, id) {
  if (user.role !== "warehouse") return;
  let n = by(k, id);
  if (n.state !== "draft") return;
  confirmAction(
    "Hủy " + n.code,
    "Phiếu sẽ không thay đổi tồn kho.",
    async (d) => {
      await requestCancelDocument({ id });
      complete("Đã hủy phiếu.");
    },
    "Hủy phiếu",
  );
}

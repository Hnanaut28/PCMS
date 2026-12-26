"use strict";
function receiptsPage() {
  return notesPage("receipts", {
    title: "Quản lý nhập kho",
    description: "Thủ kho xác nhận phiếu nhập ngoài. Phiếu từ xưởng được ghi nhận tự động.",
    action: "Lập phiếu nhập",
  });
}

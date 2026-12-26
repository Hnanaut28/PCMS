"use strict";
function issuesPage() {
  return notesPage("issues", {
    title: "Quản lý xuất kho",
    description: "Lập phiếu xuất vật tư hoặc thành phẩm; tồn kho giảm khi xác nhận.",
    action: "Lập phiếu xuất",
  });
}

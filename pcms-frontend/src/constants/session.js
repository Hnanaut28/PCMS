"use strict";
const SESSION_MS = 30 * 60 * 1000;
const roles = {
  manager: "Quản lý",
  accountant: "Kế toán",
  warehouse: "Thủ kho",
};
const costLabels = {
  material: "Chi phí nguyên vật liệu",
  labor: "Chi phí nhân công",
  overhead: "Chi phí sản xuất chung",
};
const shortcuts = ["manager", "accountant", "warehouse"].map((role, id) => ({
  role,
  user: role,
  id,
}));

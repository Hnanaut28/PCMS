"use strict";
const menus = {
  manager: [
    ["products", "Quản lý sản phẩm"],
    ["plans", "Kế hoạch sản xuất"],
    ["tracking", "Theo dõi sản xuất"],
    ["checks", "Kiểm kê kho"],
    ["reports", "Báo cáo tổng hợp"],
  ],
  warehouse: [
    ["receipts", "Quản lý nhập kho"],
    ["issues", "Quản lý xuất kho"],
    ["stock", "Quản lý tồn kho"],
    ["checks", "Kiểm kê kho"],
  ],
  accountant: [
    ["material", "Chi phí nguyên vật liệu"],
    ["labor", "Chi phí nhân công"],
    ["overhead", "Chi phí sản xuất chung"],
    ["calculation", "Tính giá thành & báo cáo"],
  ],
};
const pages = {
  products: productsPage,
  plans: plansPage,
  tracking: trackingPage,
  receipts: receiptsPage,
  issues: issuesPage,
  stock: stockPage,
  checks: checksPage,
  material: materialPage,
  labor: laborPage,
  overhead: overheadPage,
  calculation: calculationPage,
  reports: reportsPage,
};
function allowed(p) {
  return user && menus[user.role].some((x) => x[0] === p);
}
function go(p) {
  if (!allowed(p)) return;
  page = p;
  search = "";
  statusFilter = "";
  periodFilter = "";
  notificationOpen = false;
  mobileOpen = false;
  report = null;
  render();
}

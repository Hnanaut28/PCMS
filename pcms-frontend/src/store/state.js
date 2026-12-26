"use strict";
let db = null,
  refreshing = false;
const displayName = (n) =>
  ({
    "Quản lý mẫu": "Quản lý sản xuất",
    "Kế toán mẫu": "Kế toán sản xuất",
    "Thủ kho mẫu": "Thủ kho",
  })[n] || n;
const displayNote = (n) => (n === "Lô bàn gỗ mẫu" ? "Lô sản xuất bàn gỗ" : n);
const by = (k, id) => db[k].find((x) => x.id === Number(id)),
  code = (prefix, id) => prefix + "-" + String(id).padStart(3, "0"),
  nextCode = (k, p) => code(p, Math.max(...db[k].map((x) => num(x.id)), 0) + 1);
const purchasedItems = () => db.purchased || [];
const purchasedFor = id => purchasedItems().find(x => x.product === id);
const item = id => {
  const key = Number(String(id).slice(1));
  return id?.[0] === "m" ? by("materials", key) :
    by("products", key) || purchasedItems().find(x => x.id === key);
};
const stockOrigin = id => id[0] === "m" ? "m" : item(id)?.product ? "purchased" : "manufactured";
const stockLabels = { m: "Vật tư", purchased: "Nhập ngoài", manufactured: "Tự sản xuất" };
const itemLabel = (id) => {
    let x = item(id);
    return x ? x.code + " — " + x.name : "—";
  },
  prod = (id) => by("products", id),
  plan = (id) => by("plans", id),
  planText = (id) => {
    let p = plan(id);
    return p ? p.code + " — " + (prod(p.product)?.name || "") : "—";
  };
const allItems = () => [
    ...db.materials.map((x) => ["m" + x.id, x]),
    ...db.products.flatMap(x => {
      const external = purchasedFor(x.id);
      return external ? [["p" + x.id, x], ["p" + external.id, external]] : [["p" + x.id, x]];
    }),
  ],
  options = (arr, sel = "", blank = null) =>
    (blank === null ? "" : '<option value="">' + e(blank) + "</option>") +
    arr
      .map(
        ([v, l]) =>
          '<option value="' +
          e(v) +
          '" ' +
          (String(v) === String(sel) ? "selected" : "") +
          ">" +
          e(l) +
          "</option>",
      )
      .join("");
const itemOptions = (sel = "", type = "") =>
  options(
    allItems()
      .filter(([id]) => type === "receipt" ? stockOrigin(id) !== "manufactured" : !type || id[0] === type)
      .map(([id, x]) => [id, x.code + " — " + x.name]),
    sel,
  );
const periods = () =>
    [
      ...new Set([
        mon(),
        ...db.plans.map((x) => x.period),
        ...db.costs.map((x) => x.period),
        ...db.closed,
      ]),
    ]
      .sort()
      .reverse(),
  locked = (m) => db.closed.includes(m);
let user = null,
  page = "",
  search = "",
  statusFilter = "",
  periodFilter = "",
  report = null,
  notificationOpen = false,
  mobileOpen = false,
  desktopOpen = true,
  toastTimer,
  sessionAt = Date.now(),
  reportType = "production",
  reportPeriod = mon();

"use strict";
function toast(s) {
  $("#toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 4400);
}
function fail(s) {
  throw new Error(s);
}
function req(b, s) {
  if (!b) fail(s);
}
function validDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s).getTime());
}
const positive = (x) => Number.isFinite(Number(x)) && Number(x) > 0,
  nonnegative = (x) => x !== "" && Number.isFinite(Number(x)) && Number(x) >= 0;
function unique(k, c, id) {
  return !db[k].some(
    (x) => x.id !== id && x.code.toUpperCase() === c.toUpperCase(),
  );
}
function stateBadge(s) {
  let color =
    {
      "Hoàn thành": "green",
      "Đang thực hiện": "blue",
      "Chưa thực hiện": "",
      "Đã xác nhận": "green",
      "Chờ xác nhận": "orange",
      "Đã hủy": "red",
      "Bình thường": "green",
      "Chờ kiểm đếm": "blue",
      "Chênh lệch · Chờ quản lý": "orange",
      "Giữ số hệ thống": "blue",
      "Đã điều chỉnh": "green",
      "Đã chốt": "green",
      "Bản nháp": "orange",
    }[s] || "";
  return '<span class="status ' + color + '">' + e(s) + "</span>";
}
const labelState = (s) =>
  ({ draft: "Chờ xác nhận", confirmed: "Đã xác nhận", cancelled: "Đã hủy" })[
    s
  ] || s;
function findBy(o, values) {
  return (
    !search ||
    values
      .map((v) => String(v ?? "").toLowerCase())
      .join(" ")
      .includes(search.toLowerCase())
  );
}
function btn(label, action, cls = "") {
  return (
    '<button type="button" class="' +
    cls +
    '" onclick="' +
    action +
    '">' +
    e(label) +
    "</button>"
  );
}
function table(headers, rows, empty = "Không có dữ liệu") {
  return (
    '<div class="table-wrap"><table><thead><tr>' +
    headers.map((x) => "<th>" + e(x) + "</th>").join("") +
    "</tr></thead><tbody>" +
    (rows.length
      ? rows
          .map(
            (r) =>
              "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
          )
          .join("")
      : '<tr><td class="empty" colspan="' +
        headers.length +
        '">' +
        e(empty) +
        "</td></tr>") +
    "</tbody></table></div>"
  );
}
const panel = (content, title = "", right = "") =>
  '<section class="panel">' +
  (title
    ? '<div class="panel-head"><h2>' + e(title) + "</h2>" + right + "</div>"
    : "") +
  content +
  "</section>";
const head = (title, desc = "", actions = "") =>
  '<div class="page-head"><div><h1>' +
  e(title) +
  "</h1>" +
  (desc ? "<p>" + e(desc) + "</p>" : "") +
  '</div><div class="actions">' +
  actions +
  "</div></div>";
const card = (t, v, sub = "") =>
  '<div class="card"><span>' +
  e(t) +
  "</span><strong>" +
  e(v) +
  "</strong>" +
  (sub ? "<small>" + e(sub) + "</small>" : "") +
  "</div>";
const cards = (...a) => '<div class="cards">' + a.join("") + "</div>";
const acts = (...a) => '<div class="row-actions">' + a.join("") + "</div>";
const details = (arr) =>
  '<div class="details">' +
  arr
    .map(
      ([l, v]) =>
        "<div><span>" + e(l) + "</span><strong>" + e(v) + "</strong></div>",
    )
    .join("") +
  "</div>";
const filterBar = (extra = "", placeholder = "Tìm mã, tên...") =>
  '<div class="filters"><label>Tìm kiếm<input id="search" value="' +
  e(search) +
  '" placeholder="' +
  e(placeholder) +
  '"></label>' +
  extra +
  btn("Tìm kiếm", "applyFilters()", "primary") +
  btn("Đặt lại", "resetFilters()") +
  "</div>";
const selectFilter = (name, arr, val, id) =>
  "<label>" +
  e(name) +
  '<select id="' +
  id +
  '">' +
  options(arr, val) +
  "</select></label>";
function applyFilters() {
  search = $("#search")?.value.trim() || "";
  statusFilter = $("#statusFilter")?.value || "";
  periodFilter = $("#periodFilter")?.value || "";
  render();
}
function resetFilters() {
  search = statusFilter = periodFilter = "";
  render();
}
function field(label, name, html, full = false) {
  return (
    '<div class="field ' +
    (full ? "full" : "") +
    '"><label for="f_' +
    name +
    '">' +
    e(label) +
    "</label>" +
    html +
    "</div>"
  );
}
const input = (name, value = "", type = "text", extra = "") =>
  '<input id="f_' +
  name +
  '" name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  e(value) +
  '" ' +
  extra +
  ">";
const select = (name, opts) =>
  '<select id="f_' + name + '" name="' + name + '">' + opts + "</select>";
const textarea = (name, v) =>
  '<textarea id="f_' +
  name +
  '" name="' +
  name +
  '">' +
  e(v || "") +
  "</textarea>";
const fields = (...a) => '<div class="fields">' + a.join("") + "</div>";
const formData = () => Object.fromEntries(new FormData($("#modalForm")));
function openModal(title, body, submit = null, label = "Lưu") {
  const d = $("#dialog");
  if (d.open) d.close();
  d.innerHTML =
    '<div class="dialog-title"><h2 id="dialog-title">' +
    e(title) +
    '</h2><button type="button" aria-label="Đóng" onclick="closeModal()">✕</button></div><form id="modalForm"><div class="dialog-body"><div id="formError" hidden></div>' +
    body +
    '</div><div class="dialog-footer"><button type="button" onclick="closeModal()">' +
    (submit ? "Hủy" : "Đóng") +
    "</button>" +
    (submit
      ? '<button type="submit" class="primary">' + e(label) + "</button>"
      : "") +
    "</div></form>";
  d.showModal();
  $("#modalForm").onsubmit = async (ev) => {
    ev.preventDefault();
    if (!submit) return;
    let button = ev.target.querySelector("button[type=submit]");
    if (button.disabled) return;
    button.disabled = true;
    try {
      await submit(formData());
    } catch (err) {
      let el = $("#formError");
      if (el) {
        el.hidden = false;
        el.className = "error";
        el.textContent = err.message || "Có lỗi xảy ra.";
        el.scrollIntoView({ block: "nearest" });
      }
    } finally {
      button.disabled = false;
    }
  };
}
function closeModal() {
  $("#dialog").close();
}
function complete(message) {
  closeModal();
  render();
  toast(message);
}
function confirmAction(title, body, fn, label = "Xác nhận") {
  openModal(title, "<p>" + e(body) + "</p>", fn, label);
}

"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const e = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const num = (v) => Number(v) || 0,
  sum = (a, f) => a.reduce((s, x) => s + num(f(x)), 0),
  fmt = (v) => num(v).toLocaleString("vi-VN", { maximumFractionDigits: 3 }),
  money = (v) => fmt(Math.round(num(v))) + " ₫";
const date = () =>
    new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }),
  dayOffset = (n) => {
    let d = new Date();
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  },
  mon = () => date().slice(0, 7),
  dt = (v) => (v ? v.split("-").reverse().join("/") : "—"),
  monthLabel = (m) => (m ? m.slice(5) + "/" + m.slice(0, 4) : "—");

const SESSION_MS = 30 * 60 * 1000;
const roles = {
  manager: "Quản lý",
  accountant: "Kế toán",
  warehouse: "Thủ kho",
};
const menus = {
  manager: [
    ["products", "▦", "Quản lý sản phẩm"],
    ["plans", "▤", "Kế hoạch sản xuất"],
    ["tracking", "◷", "Theo dõi sản xuất"],
    ["reports", "▥", "Báo cáo tổng hợp"],
  ],
  warehouse: [
    ["receipts", "＋", "Quản lý nhập kho"],
    ["issues", "−", "Quản lý xuất kho"],
    ["stock", "▦", "Quản lý tồn kho"],
    ["checks", "✓", "Kiểm kê kho"],
  ],
  accountant: [
    ["material", "▤", "Chi phí nguyên vật liệu"],
    ["labor", "▤", "Chi phí nhân công"],
    ["overhead", "▤", "Chi phí sản xuất chung"],
    ["calculation", "▥", "Tính giá thành & báo cáo"],
  ],
};
const costLabels = {
  material: "Chi phí nguyên vật liệu",
  labor: "Chi phí nhân công",
  overhead: "Chi phí sản xuất chung",
};
let db = null,
  refreshing = false;
const shortcuts = ["manager", "accountant", "warehouse"].map((role, id) => ({
  role,
  user: role,
  id,
}));
async function api(url, body) {
  let response;
  try {
    response = await fetch("/api/" + url, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-PCMS": "v8" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw Error("Không thể kết nối máy chủ.");
  }
  if (response.status === 401) {
    reset(true);
    throw Error("Phiên đã hết hạn.");
  }
  if (response.status === 403)
    throw Error("Bạn không có quyền thực hiện thao tác này.");
  if (response.status === 409) {
    closeModal();
    await refresh();
    toast("Dữ liệu đã thay đổi. Mở lại biểu mẫu để kiểm tra.");
    throw Error("Dữ liệu đã thay đổi.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Error(data?.message || "Thao tác không thành công.");
  return data;
}
function reset(expired) {
  db = null;
  user = null;
  report = null;
  page = "";
  closeModal();
  $("#dialog").replaceChildren();
  $(".report-print")?.remove();
  renderLogin(
    expired ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." : "",
  );
}
function start(result) {
  user = result.user;
  db = result.data;
  sessionAt = Date.now();
  page = menus[user.role][0][0];
  report = null;
  search = statusFilter = periodFilter = "";
  mobileOpen = notificationOpen = false;
  reportPeriod = mon();
  render();
}
async function refresh() {
  if (!user || refreshing || document.hidden || $("#dialog").open) return;
  refreshing = true;
  try {
    let current = user;
    let result = await api("state");
    if (!user || current !== user || $("#dialog").open) return;
    if (result.user.id !== user.id || result.user.version !== user.version)
      return start(result);
    if (result.data.version > db.version) {
      db = result.data;
      report = null;
      render();
    }
  } catch (err) {
    if (user) toast(err.message);
  } finally {
    refreshing = false;
  }
}
async function commit(name, values) {
  const result = await api("commands/" + name, {
    ...values,
    version: db.version,
  });
  db = result.data;
  return result.id;
}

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
const item = (id) =>
    by(id?.[0] === "m" ? "materials" : "products", String(id).slice(1)),
  itemLabel = (id) => {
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
    ...db.products.map((x) => ["p" + x.id, x]),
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
      .filter(([id]) => !type || id[0] === type)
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
const menuMedia = window.matchMedia("(max-width:700px)");
try {
  desktopOpen = localStorage.getItem("pcms_sidebar_hidden") !== "1";
} catch {}
function menuExpanded() {
  return menuMedia.matches ? mobileOpen : desktopOpen;
}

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
function renderLogin(msg = "") {
  user = null;
  $("#app").innerHTML =
    '<div class="login"><section class="login-box"><div class="login-intro"><div class="logomark">PCMS</div><h1>Quản lý sản phẩm và chi phí sản xuất</h1><p>Ứng dụng quản lý sản xuất, kho và giá thành.</p></div><div class="login-form"><h2>Đăng nhập</h2><form id="loginForm"><div id="loginError" class="error" ' +
    (msg ? "" : "hidden") +
    ">" +
    e(msg) +
    "</div>" +
    field(
      "Tên tài khoản",
      "username",
      input("username", "", "text", 'required autocomplete="username"'),
    ) +
    field(
      "Mật khẩu",
      "password",
      input(
        "password",
        "",
        "password",
        'required autocomplete="current-password"',
      ),
    ) +
    '<button class="primary" type="submit">Đăng nhập</button></form><h3 class="quick-login-title">Đăng nhập nhanh</h3><div class="quick-accounts">' +
    shortcuts
      .map(
        (a) =>
          '<button onclick="prefill(' +
          a.id +
          ')"><strong>' +
          e(roles[a.role]) +
          "</strong></button>",
      )
      .join("") +
    "</div></div></section></div>";
  $("#loginForm").onsubmit = async (ev) => {
    ev.preventDefault();
    let btn = ev.target.querySelector("button");
    btn.disabled = true;
    try {
      start(
        await api("login", {
          username: $("#f_username").value,
          password: $("#f_password").value,
        }),
      );
      toast("Đăng nhập thành công.");
    } catch (err) {
      let q = $("#loginError");
      q.hidden = false;
      q.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };
}
function prefill(id) {
  $("#f_username").value = shortcuts.find((a) => a.id === id).user;
  $("#f_password").value = "";
  $("#f_password").focus();
  $("#loginError").hidden = true;
}
async function logout(expired = false) {
  try {
    await api("logout", {});
  } catch {
    if (!expired) return toast("Không thể kết thúc phiên. Hãy thử lại.");
  }
  reset(expired);
}
function accountMenu() {
  openModal(
    "Tài khoản",
    details([
      ["Họ tên", displayName(user.name)],
      ["Vai trò", roles[user.role]],
      ["Tên tài khoản", user.user],
    ]) +
      '<div class="actions">' +
      btn("Đổi mật khẩu", "changePassword()") +
      btn("Đăng xuất", "logout()", "danger") +
      "</div>",
  );
}
function changePassword() {
  openModal(
    "Đổi mật khẩu",
    fields(
      field(
        "Mật khẩu hiện tại",
        "old",
        input("old", "", "password", "required"),
        true,
      ),
      field(
        "Mật khẩu mới",
        "new",
        input("new", "", "password", 'required minlength="8"'),
      ),
      field(
        "Nhập lại mật khẩu mới",
        "repeat",
        input("repeat", "", "password", 'required minlength="8"'),
      ),
    ),
    async (d) => {
      req(
        d.new.length >= 8 && d.new === d.repeat,
        "Mật khẩu mới ít nhất 8 ký tự và phải trùng khớp.",
      );
      await api("password", d);
      reset(false);
      toast("Đã đổi mật khẩu. Hãy đăng nhập lại.");
    },
    "Đổi mật khẩu",
  );
}
function movements(id, until = "9999-12-31") {
  const a = [];
  for (let n of db.receipts.filter(
    (n) => n.state === "confirmed" && n.date <= until,
  ))
    n.lines.forEach((l, i) => {
      if (l.item === id)
        a.push({
          date: n.date,
          code: n.code,
          kind: "Nhập kho",
          delta: l.qty,
          price: l.price,
          creator: n.creator,
          created: n.created || n.date,
          priority: 0,
        });
    });
  for (let n of db.issues.filter(
    (n) => n.state === "confirmed" && n.date <= until,
  ))
    n.lines.forEach((l) => {
      if (l.item === id)
        a.push({
          date: n.date,
          code: n.code,
          kind: "Xuất kho",
          delta: -l.qty,
          price: l.price,
          creator: n.creator,
          created: n.created || n.date,
          priority: 1,
        });
    });
  for (let n of db.checks.filter(
    (n) => n.state === "confirmed" && n.date <= until && n.item === id,
  ))
    a.push({
      date: n.date,
      code: n.code,
      kind: "Kiểm kê",
      delta: n.actual - n.book,
      price: 0,
      creator: n.creator,
      created: n.created || n.date,
      priority: 2,
    });
  return a.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.created.localeCompare(b.created) ||
      a.priority - b.priority,
  );
}
const stock = (id, until) => sum(movements(id, until), (m) => m.delta),
  refPrice = (id) => item(id)?.price || 0;
function issuedQty(pid, mid) {
  return sum(
    db.issues.filter((x) => x.state === "confirmed" && x.plan === pid),
    (n) =>
      sum(
        n.lines.filter((l) => l.item === "m" + mid),
        (l) => l.qty,
      ),
  );
}
function isLate(p) {
  return p.state !== "Hoàn thành" && p.end < date();
}
function exceeds(p) {
  return (
    p.bom.filter((b) => issuedQty(p.id, b.mid) > b.qty * p.qty + 1e-8) || []
  );
}
function alerts() {
  if (!user) return [];
  let a = [];
  if (user.role === "manager")
    for (let p of db.plans) {
      if (isLate(p))
        a.push({ text: p.code + " · Chậm tiến độ", page: "tracking" });
      if (exceeds(p).length)
        a.push({ text: p.code + " · Vượt định mức NVL", page: "tracking" });
    }
  if (user.role === "warehouse") {
    for (let m of db.materials)
      if (stock("m" + m.id) <= m.min)
        a.push({ text: m.name + " · Tồn dưới mức tối thiểu", page: "stock" });
    for (let k of ["receipts", "issues", "checks"])
      for (let n of db[k].filter((n) => n.state === "draft"))
        a.push({ text: n.code + " · Chờ xác nhận", page: k });
  }
  return a;
}
function render() {
  if (!user) return renderLogin();
  if (!allowed(page)) page = menus[user.role][0][0];
  const m = menus[user.role],
    name = m.find((x) => x[0] === page)[2],
    a = alerts();
  $("#app").innerHTML =
    '<div class="shell ' +
    (!desktopOpen ? "menu-collapsed" : "") +
    '"><aside id="appSidebar" class="sidebar ' +
    (mobileOpen ? "open" : "") +
    '"><div class="sidebar-head"><button type="button" class="menu-button" onclick="toggleMenu()" aria-controls="sidebarNavigation" aria-expanded="' +
    menuExpanded() +
    '" aria-label="' +
    (menuExpanded() ? "Ẩn menu" : "Hiện menu") +
    '" title="' +
    (menuExpanded() ? "Ẩn menu" : "Hiện menu") +
    '"><span class="menu-lines" aria-hidden="true"></span></button><div class="brand"><strong>PCMS</strong><small>Quản lý sản xuất & giá thành</small></div></div><div id="sidebarNavigation" class="sidebar-navigation"><div class="nav-label">' +
    e(roles[user.role]) +
    '</div><nav aria-label="Menu chức năng">' +
    m
      .map(
        ([p, ic, l]) =>
          '<button class="' +
          (p === page ? "active" : "") +
          '" onclick="go(\'' +
          p +
          '\')"><span class="nav-icon" aria-hidden="true">' +
          ic +
          "</span>" +
          e(l) +
          "</button>",
      )
      .join("") +
    '</nav></div></aside><div class="menu-backdrop ' +
    (mobileOpen ? "visible" : "") +
    '" onclick="closeMobileMenu()" aria-hidden="true"></div><main class="main"><header class="topbar"><div class="top-left"><div class="crumb">PCMS / <strong>' +
    e(name) +
    '</strong></div></div><div class="top-right"><div class="bell"><button aria-label="Thông báo (' +
    a.length +
    ')" onclick="toggleBell()">🔔 ' +
    (a.length ? '<span class="badge-number">' + a.length + "</span>" : "") +
    "</button>" +
    (notificationOpen
      ? '<div class="notifications"><h3>Thông báo</h3>' +
        (a.length
          ? a.map((n) => btn(n.text, "go('" + n.page + "')")).join("")
          : "<p>Không có thông báo.</p>") +
        "</div>"
      : "") +
    '</div><button class="account" onclick="accountMenu()" aria-label="Tài khoản và đăng xuất"><div class="avatar">' +
    { manager: "QL", accountant: "KT", warehouse: "TK" }[user.role] +
    "</div><div><strong>" +
    e(displayName(user.name)) +
    "</strong><span>" +
    e(roles[user.role]) +
    '</span></div></button></div></header><div class="content" id="content">' +
    {
      products: productsPage,
      plans: plansPage,
      tracking: trackingPage,
      receipts: () => notesPage("receipts"),
      issues: () => notesPage("issues"),
      stock: stockPage,
      checks: checksPage,
      material: () => costPage("material"),
      labor: () => costPage("labor"),
      overhead: () => costPage("overhead"),
      calculation: calculationPage,
      reports: reportsPage,
    }[page]() +
    "</div></main></div>";
  $("#search")?.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      applyFilters();
    }
  });
}
function syncMenuState() {
  const shell = $(".shell"),
    sidebar = $("#appSidebar"),
    button = $(".menu-button"),
    backdrop = $(".menu-backdrop");
  if (!shell || !sidebar || !button) return;
  shell.classList.toggle("menu-collapsed", !desktopOpen);
  sidebar.classList.toggle("open", mobileOpen);
  if (backdrop)
    backdrop.classList.toggle("visible", mobileOpen && menuMedia.matches);
  const expanded = menuExpanded(),
    label = expanded ? "Ẩn menu" : "Hiện menu";
  button.setAttribute("aria-expanded", String(expanded));
  button.setAttribute("aria-label", label);
  button.title = label;
}
function toggleMenu() {
  if (menuMedia.matches) mobileOpen = !mobileOpen;
  else {
    desktopOpen = !desktopOpen;
    try {
      localStorage.setItem("pcms_sidebar_hidden", desktopOpen ? "0" : "1");
    } catch {}
  }
  syncMenuState();
}
function closeMobileMenu() {
  mobileOpen = false;
  syncMenuState();
}
menuMedia.addEventListener("change", () => {
  mobileOpen = false;
  syncMenuState();
});
document.addEventListener("keydown", (ev) => {
  if (
    ev.key === "Escape" &&
    menuMedia.matches &&
    mobileOpen &&
    !$("#dialog").open
  ) {
    closeMobileMenu();
    $(".menu-button")?.focus();
  }
});
function toggleBell() {
  notificationOpen = !notificationOpen;
  render();
}
function productsPage() {
  let a = db.products.filter((p) => findBy(p, [p.code, p.name, p.spec]));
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
            "Mã sản phẩm",
            "Tên sản phẩm",
            "Quy cách",
            "ĐVT",
            "Định mức NVL",
            "Thao tác",
          ],
          a.map((p) => [
            e(p.code),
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
          ["Vật tư", "ĐVT", "Định mức / sản phẩm"],
          p.bom.map((b) => [
            e(by("materials", b.mid)?.name),
            e(by("materials", b.mid)?.unit),
            fmt(b.qty),
          ]),
        ),
        "Định mức nguyên vật liệu",
      ),
  );
}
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
      : itemOptions(line.item)) +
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
      price.disabled = v[0] === "p";
      if (price.disabled) price.value = 0;
    }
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
function productForm(id) {
  if (user.role !== "manager") return;
  let p = id ? prod(id) : null;
  openModal(
    p ? "Sửa sản phẩm" : "Thêm sản phẩm",
    fields(
      field(
        "Mã sản phẩm",
        "code",
        input(
          "code",
          p?.code || nextCode("products", "SP"),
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
      await commit("product", { ...d, id, bom: readLines("bom") });
      complete("Đã lưu sản phẩm.");
    },
  );
  setupLines();
}
function deleteProduct(id) {
  if (user.role !== "manager") return;
  let p = prod(id);
  if (
    db.plans.some((x) => x.product === id) ||
    db.receipts.some((n) => n.lines.some((l) => l.item === "p" + id)) ||
    db.issues.some((n) => n.lines.some((l) => l.item === "p" + id)) ||
    db.checks.some((n) => n.item === "p" + id)
  )
    return toast("Không thể xóa sản phẩm đã có kế hoạch hoặc chứng từ kho.");
  confirmAction(
    "Xóa sản phẩm",
    "Xóa " + p.name + " khỏi danh mục?",
    async (d) => {
      await commit("deleteProduct", { id });
      complete("Đã xóa sản phẩm.");
    },
    "Xóa",
  );
}
function planStatus(p) {
  return (
    stateBadge(p.state) +
    (isLate(p) ? ' <span class="status red">Chậm tiến độ</span>' : "")
  );
}
function canEditPlan(p) {
  return (
    !locked(p.period) &&
    !db.costs.some((c) => c.plan === p.id) &&
    !db.issues.some((n) => n.plan === p.id && n.state !== "cancelled") &&
    !db.receipts.some((n) => n.plan === p.id && n.state !== "cancelled") &&
    p.actual === 0
  );
}

function plansPage() {
  let a = db.plans.filter(
    (p) =>
      findBy(p, [p.code, prod(p.product)?.name]) &&
      (!statusFilter || p.state === statusFilter) &&
      (!periodFilter || p.period === periodFilter),
  );
  return (
    head(
      "Kế hoạch sản xuất",
      "Lập, sửa, xóa kế hoạch và kiểm tra nhu cầu vật tư.",
      btn("Lập kế hoạch", "planForm()", "primary"),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Trạng thái",
          [
            ["", "Tất cả"],
            ...["Chưa thực hiện", "Đang thực hiện", "Hoàn thành"].map((s) => [
              s,
              s,
            ]),
          ],
          statusFilter,
          "statusFilter",
        ) +
          selectFilter(
            "Kỳ sản xuất",
            [["", "Tất cả"], ...periods().map((m) => [m, monthLabel(m)])],
            periodFilter,
            "periodFilter",
          ),
      ) +
        table(
          [
            "Mã kế hoạch",
            "Sản phẩm",
            "SL kế hoạch",
            "Bắt đầu",
            "Kết thúc",
            "Trạng thái",
            "Thao tác",
          ],
          a.map((p) => [
            e(p.code),
            e(prod(p.product)?.name),
            fmt(p.qty),
            dt(p.start),
            dt(p.end),
            planStatus(p),
            acts(
              btn("Chi tiết", "planDetail(" + p.id + ")"),
              canEditPlan(p) ? btn("Sửa", "planForm(" + p.id + ")") : "",
              canEditPlan(p)
                ? btn("Xóa", "deletePlan(" + p.id + ")", "danger")
                : "",
            ),
          ]),
        ),
    )
  );
}
function bomNeeds(p, qty) {
  if (!p) return "";
  let rows = p.bom.map((b) => {
    let need = b.qty * qty,
      q = stock("m" + b.mid);
    return [
      e(by("materials", b.mid)?.name),
      fmt(b.qty),
      fmt(need),
      fmt(q),
      need > q
        ? '<span class="status orange">' + fmt(need - q) + "</span>"
        : "0",
    ];
  });
  return table(["Vật tư", "Định mức", "Nhu cầu", "Tồn kho", "Thiếu"], rows);
}
function planForm(id) {
  if (user.role !== "manager") return;
  let p = id ? plan(id) : null;
  if (p && !canEditPlan(p))
    return toast("Kế hoạch đã phát sinh nghiệp vụ hoặc đã chốt.");
  if (!db.products.length) return toast("Cần thêm sản phẩm trước.");
  openModal(
    p ? "Sửa kế hoạch" : "Lập kế hoạch sản xuất",
    fields(
      field(
        "Mã kế hoạch",
        "code",
        input("code", p?.code || nextCode("plans", "KH"), "text", "required"),
      ),
      field(
        "Sản phẩm",
        "product",
        select(
          "product",
          options(
            db.products.map((x) => [x.id, x.code + " — " + x.name]),
            p?.product,
          ),
        ),
      ),
      field(
        "Số lượng kế hoạch",
        "qty",
        input("qty", p?.qty || 1, "number", 'required min="1" step="1"'),
      ),
      field(
        "Kỳ sản xuất",
        "period",
        input("period", p?.period || mon(), "month", "required"),
      ),
      field(
        "Ngày bắt đầu",
        "start",
        input("start", p?.start || date(), "date", "required"),
      ),
      field(
        "Ngày kết thúc",
        "end",
        input("end", p?.end || date(), "date", "required"),
      ),
      field("Ghi chú", "note", textarea("note", displayNote(p?.note)), true),
    ) +
      '<div class="section-title"><h3>Nhu cầu vật tư</h3></div><div id="needs">' +
      bomNeeds(prod(p?.product || db.products[0].id), p?.qty || 1) +
      "</div>",
    async (d) => {
      await commit("plan", { ...d, id });
      complete("Đã lưu kế hoạch.");
    },
    "Xác nhận",
  );
  let update = () => {
    $("#needs").innerHTML = bomNeeds(
      prod($("#f_product").value),
      Math.max(0, num($("#f_qty").value)),
    );
  };
  $("#f_product").onchange = update;
  $("#f_qty").oninput = update;
}
function planDetail(id) {
  let p = plan(id);
  if (!p || user.role !== "manager") return;
  openModal(
    "Kế hoạch " + p.code,
    details([
      ["Sản phẩm", prod(p.product)?.name],
      ["Số lượng kế hoạch", fmt(p.qty)],
      ["Kỳ", monthLabel(p.period)],
      ["Thời gian", dt(p.start) + " – " + dt(p.end)],
      ["Trạng thái", p.state],
      ["Ghi chú", displayNote(p.note) || "—"],
    ]) + panel(bomNeeds({ bom: p.bom }, p.qty), "Nhu cầu vật tư"),
  );
}
function deletePlan(id) {
  let p = plan(id);
  if (user.role !== "manager" || !canEditPlan(p))
    return toast("Không thể xóa kế hoạch đã phát sinh dữ liệu.");
  confirmAction(
    "Xóa kế hoạch",
    "Xóa kế hoạch " + p.code + "?",
    async (d) => {
      await commit("deletePlan", { id });
      complete("Đã xóa kế hoạch.");
    },
    "Xóa",
  );
}
function progress(p) {
  let percent = Math.round((p.actual / p.qty) * 100);
  return (
    "<strong>" +
    fmt(p.actual) +
    " / " +
    fmt(p.qty) +
    '</strong><div class="progress"><i style="width:' +
    Math.min(percent, 100) +
    '%"></i></div><span class="sub">' +
    percent +
    "%</span>"
  );
}
function trackingPage() {
  let a = db.plans.filter(
    (p) =>
      findBy(p, [p.code, prod(p.product)?.name]) &&
      (!statusFilter || p.state === statusFilter),
  );
  return (
    head(
      "Theo dõi sản xuất",
      "Đối chiếu kế hoạch và thực tế, cập nhật tiến độ sản xuất.",
    ) +
    cards(
      card("Kế hoạch sản xuất", db.plans.length),
      card(
        "Đã hoàn thành",
        db.plans.filter((p) => p.state === "Hoàn thành").length,
      ),
      card("Chậm tiến độ", db.plans.filter(isLate).length),
      card(
        "Vượt định mức NVL",
        db.plans.filter((p) => exceeds(p).length).length,
      ),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Trạng thái",
          [
            ["", "Tất cả"],
            ...["Chưa thực hiện", "Đang thực hiện", "Hoàn thành"].map((s) => [
              s,
              s,
            ]),
          ],
          statusFilter,
          "statusFilter",
        ),
      ) +
        table(
          [
            "Kế hoạch",
            "Sản phẩm",
            "Tiến độ thực tế",
            "Hạn hoàn thành",
            "Trạng thái",
            "Định mức",
            "Thao tác",
          ],
          a.map((p) => [
            e(p.code),
            e(prod(p.product)?.name),
            progress(p),
            dt(p.end),
            planStatus(p),
            exceeds(p).length
              ? '<span class="status orange">Vượt định mức</span>'
              : '<span class="status green">Đúng định mức</span>',
            acts(
              btn("Chi tiết", "trackingDetail(" + p.id + ")"),
              !locked(p.period)
                ? btn("Cập nhật", "progressForm(" + p.id + ")", "primary")
                : "",
            ),
          ]),
        ),
    )
  );
}
function trackingDetail(id) {
  if (user.role !== "manager") return;
  let p = plan(id);
  openModal(
    "Theo dõi " + p.code,
    details([
      ["Sản phẩm", prod(p.product)?.name],
      ["Sản lượng", p.actual + " / " + p.qty],
      ["Trạng thái", p.state],
      ["Ngày kết thúc", dt(p.end)],
    ]) +
      (isLate(p)
        ? '<div class="alert">Kế hoạch đang chậm tiến độ.</div>'
        : "") +
      panel(
        table(
          ["Nguyên liệu", "Theo định mức", "Đã xuất", "Chênh lệch"],
          p.bom.map((b) => {
            let used = issuedQty(p.id, b.mid),
              need = p.qty * b.qty;
            return [
              e(by("materials", b.mid)?.name),
              fmt(need),
              fmt(used),
              used > need
                ? '<span class="status orange">Vượt ' +
                  fmt(used - need) +
                  "</span>"
                : fmt(used - need),
            ];
          }),
        ),
        "Sử dụng nguyên vật liệu",
      ) +
      panel(
        table(
          ["Loại chi phí", "Phát sinh"],
          Object.entries(costLabels).map(([k, l]) => [
            e(l),
            money(
              sum(
                db.costs.filter((c) => c.plan === p.id && c.type === k),
                costAmount,
              ),
            ),
          ]),
        ),
        "Chi phí phát sinh",
      ),
  );
}
function progressForm(id) {
  if (user.role !== "manager") return;
  let p = plan(id);
  if (locked(p.period)) return toast("Kỳ đã chốt, không thể cập nhật.");
  openModal(
    "Cập nhật tiến độ " + p.code,
    details([
      ["Sản phẩm", prod(p.product)?.name],
      ["Số lượng kế hoạch", p.qty],
    ]) +
      fields(
        field(
          "Sản lượng thực tế",
          "actual",
          input(
            "actual",
            p.actual,
            "number",
            'required min="0" step="1" max="' + p.qty + '"',
          ),
        ),
        field(
          "Trạng thái",
          "state",
          select(
            "state",
            options(
              ["Chưa thực hiện", "Đang thực hiện", "Hoàn thành"].map((s) => [
                s,
                s,
              ]),
              p.state,
            ),
          ),
        ),
      ),
    async (d) => {
      req(
        (Number(d.actual) === p.qty) === (d.state === "Hoàn thành"),
        "Trạng thái phải khớp sản lượng hoàn thành.",
      );
      await commit("progress", { ...d, id: p.id });
      complete("Đã cập nhật tiến độ.");
    },
    "Cập nhật",
  );
}
function notesPage(k) {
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
      receipt ? "Quản lý nhập kho" : "Quản lý xuất kho",
      receipt
        ? "Lập phiếu nhập vật tư hoặc thành phẩm; tồn kho tăng khi xác nhận."
        : "Lập phiếu xuất vật tư hoặc thành phẩm; tồn kho giảm khi xác nhận.",
      btn(
        receipt ? "Lập phiếu nhập" : "Lập phiếu xuất",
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
                  e(item(l.item)?.name) +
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
        ? '<div class="info">Nhập đơn giá theo chứng từ vật tư. Đơn giá không hiển thị trong danh sách kho.</div>'
        : ""),
    async (d) => {
      await commit(k, {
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
      await commit("confirm", { id });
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
      await commit("cancel", { id });
      complete("Đã hủy phiếu.");
    },
    "Hủy phiếu",
  );
}
function stockPage() {
  let a = allItems().filter(
    ([id, x]) =>
      findBy(x, [x.code, x.name]) && (!statusFilter || id[0] === statusFilter),
  );
  return (
    head(
      "Quản lý tồn kho",
      "Tồn kho = tổng nhập − tổng xuất + điều chỉnh kiểm kê.",
    ) +
    cards(
      card("Loại vật tư", db.materials.length),
      card("Loại thành phẩm", db.products.length),
      card(
        "Vật tư dưới tồn tối thiểu",
        db.materials.filter((m) => stock("m" + m.id) <= m.min).length,
      ),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Loại mặt hàng",
          [
            ["", "Tất cả"],
            ["m", "Vật tư"],
            ["p", "Thành phẩm"],
          ],
          statusFilter,
          "statusFilter",
        ),
      ) +
        table(
          [
            "Mã mặt hàng",
            "Tên",
            "Loại",
            "ĐVT",
            "Tồn kho",
            "Tồn tối thiểu",
            "Tình trạng",
            "Thao tác",
          ],
          a.map(([id, x]) => {
            let q = stock(id);
            return [
              e(x.code),
              e(x.name),
              id[0] === "m" ? "Vật tư" : "Thành phẩm",
              e(x.unit),
              "<strong>" + fmt(q) + "</strong>",
              id[0] === "m" ? fmt(x.min) : "—",
              q === 0
                ? '<span class="status red">Hết hàng</span>'
                : id[0] === "m" && q <= x.min
                  ? '<span class="status orange">Sắp hết</span>'
                  : '<span class="status green">Bình thường</span>',
              acts(
                btn("Lịch sử", "stockHistory('" + id + "')"),
                btn("Kiểm kê", "checkForm('" + id + "')"),
              ),
            ];
          }),
        ),
    )
  );
}
function stockHistory(id) {
  if (user.role !== "warehouse") return;
  let q = 0;
  openModal(
    "Lịch sử " + itemLabel(id),
    details([["Tồn hiện tại", fmt(stock(id)) + " " + item(id).unit]]) +
      table(
        ["Ngày", "Chứng từ", "Nghiệp vụ", "Thay đổi", "Số tồn", "Người lập"],
        movements(id).map((m) => {
          q += m.delta;
          return [
            dt(m.date),
            e(m.code),
            e(m.kind),
            (m.delta >= 0 ? "+" : "") + fmt(m.delta),
            fmt(q),
            e(displayName(m.creator)),
          ];
        }),
      ),
  );
}
function checksPage() {
  let a = db.checks.filter(
    (n) =>
      findBy(n, [n.code, itemLabel(n.item), n.location]) &&
      (!statusFilter || n.state === statusFilter),
  );
  return (
    head(
      "Kiểm kê kho",
      "Đối chiếu số thực tế với sổ sách và xác nhận điều chỉnh.",
      btn("Lập phiếu kiểm kê", "checkForm()", "primary"),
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
            "Ngày kiểm kê",
            "Mặt hàng",
            "Khu vực",
            "Sổ sách",
            "Thực tế",
            "Chênh lệch",
            "Người lập",
            "Trạng thái",
            "Thao tác",
          ],
          a.map((n) => [
            e(n.code),
            dt(n.date),
            e(item(n.item)?.name),
            e(n.location),
            fmt(n.book),
            fmt(n.actual),
            fmt(n.actual - n.book),
            e(displayName(n.creator)),
            stateBadge(labelState(n.state)),
            acts(
              btn("Chi tiết", "checkDetail(" + n.id + ")"),
              n.state === "draft"
                ? btn("Chốt kiểm kê", "confirmCheck(" + n.id + ")", "primary")
                : "",
              n.state === "draft"
                ? btn("Hủy", "cancelCheck(" + n.id + ")", "danger")
                : "",
            ),
          ]),
        ),
    )
  );
}
function checkForm(id) {
  if (user.role !== "warehouse") return;
  let sel = id || allItems()[0]?.[0];
  if (!sel) return;
  openModal(
    "Lập phiếu kiểm kê",
    fields(
      field(
        "Mã phiếu",
        "code",
        input("code", nextCode("checks", "KK"), "text", "required"),
      ),
      field(
        "Ngày kiểm kê",
        "date",
        input("date", date(), "date", "required readonly"),
      ),
      field("Mặt hàng", "item", select("item", itemOptions(sel))),
      field(
        "Khu vực / vị trí",
        "location",
        input("location", "Kho", "text", "required"),
      ),
      field(
        "Tồn sổ sách",
        "book",
        input("book", stock(sel), "number", "readonly"),
      ),
      field(
        "Số thực tế",
        "actual",
        input("actual", stock(sel), "number", 'required min="0" step="any"'),
      ),
      field("Nguyên nhân chênh lệch", "reason", textarea("reason", ""), true),
    ) + '<div class="info">Chênh lệch: <strong id="diff">0</strong></div>',
    async (d) => {
      await commit("checks", d);
      closeModal();
      go("checks");
      toast("Đã lập phiếu, chờ chốt kiểm kê.");
    },
    "Gửi phiếu",
  );
  let change = () => {
    $("#diff").textContent = fmt(
      num($("#f_actual").value) - num($("#f_book").value),
    );
  };
  $("#f_item").onchange = () => {
    $("#f_book").value = stock($("#f_item").value);
    $("#f_actual").value = $("#f_book").value;
    change();
  };
  $("#f_actual").oninput = change;
}
function checkData(n) {
  return details([
    ["Mặt hàng", itemLabel(n.item)],
    ["Khu vực", n.location],
    ["Ngày", dt(n.date)],
    ["Người lập", displayName(n.creator)],
    ["Tồn sổ sách", fmt(n.book)],
    ["Tồn thực tế", fmt(n.actual)],
    ["Chênh lệch", fmt(n.actual - n.book)],
    ["Nguyên nhân", n.reason || "—"],
  ]);
}
function checkDetail(id) {
  if (user.role !== "warehouse") return;
  let n = by("checks", id);
  openModal("Biên bản " + n.code, checkData(n));
}
function confirmCheck(id) {
  if (user.role !== "warehouse") return;
  let n = by("checks", id);
  if (n.state !== "draft") return;
  openModal(
    "Chốt kiểm kê " + n.code,
    checkData(n) +
      "<p>Chốt kiểm kê sẽ lưu biên bản và cập nhật tồn kho theo số thực tế.</p>",
    async (d) => {
      await commit("confirm", { id });
      complete("Đã chốt kiểm kê và cập nhật tồn kho.");
    },
    "Chốt kiểm kê",
  );
}
function cancelCheck(id) {
  if (user.role !== "warehouse") return;
  let n = by("checks", id);
  if (n.state !== "draft") return;
  confirmAction(
    "Hủy phiếu " + n.code,
    "Không cập nhật số tồn.",
    async (d) => {
      await commit("cancel", { id });
      complete("Đã hủy phiếu kiểm kê.");
    },
    "Hủy phiếu",
  );
}
const costAmount = (c) => c.amount;
function sourceLines() {
  return db.issues
    .filter((n) => n.state === "confirmed" && n.plan)
    .flatMap((n) =>
      n.lines
        .map((l, i) => ({ key: n.id + ":" + i, n, l }))
        .filter((x) => x.l.item[0] === "m"),
    );
}
function costPage(type) {
  let a = db.costs.filter(
    (c) =>
      c.type === type &&
      findBy(c, [c.code, c.name, planText(c.plan), c.department]) &&
      (!periodFilter || c.period === periodFilter),
  );
  let extras =
    type === "material"
      ? ["Vật tư", "Nguồn chứng từ"]
      : type === "labor"
        ? ["Bộ phận", "Đơn vị"]
        : ["Tiêu thức phân bổ"];
  return (
    head(
      costLabels[type],
      type === "material"
        ? "Ghi nhận chi phí vật tư trực tiếp theo số lượng và đơn giá."
        : type === "labor"
          ? "Ghi nhận số công và đơn giá theo kế hoạch."
          : "Ghi nhận chi phí chung theo kế hoạch hoặc phân bổ theo kỳ.",
      btn("Ghi nhận chi phí", "costForm('" + type + "')", "primary"),
    ) +
    cards(
      card("Tổng chi phí", money(sum(a, costAmount))),
      card("Khoản chi", a.length),
    ) +
    panel(
      filterBar(
        selectFilter(
          "Kỳ",
          [["", "Tất cả"], ...periods().map((m) => [m, monthLabel(m)])],
          periodFilter,
          "periodFilter",
        ),
      ) +
        table(
          [
            "Mã chi phí",
            "Khoản chi",
            "Kỳ / kế hoạch",
            "Ngày",
            ...extras,
            "Số lượng / công",
            "Đơn giá",
            "Thành tiền",
            "Thao tác",
          ],
          a.map((c) => [
            e(c.code),
            e(c.name),
            monthLabel(c.period) +
              '<span class="sub">' +
              e(c.plan ? planText(c.plan) : "Chi phí chung toàn kỳ") +
              "</span>",
            dt(c.date),
            ...(type === "material"
              ? [
                  e(by("materials", c.mid)?.name),
                  e(
                    c.source
                      ? sourceLines().find((x) => x.key === c.source)?.n.code ||
                          "—"
                      : "Ghi nhận thủ công",
                  ),
                ]
              : type === "labor"
                ? [e(c.department || "—"), "Giờ công"]
                : [
                    e(
                      c.basis === "hours"
                        ? "Giờ công"
                        : c.basis === "output"
                          ? "Sản lượng kế hoạch"
                          : "Theo kế hoạch",
                    ),
                  ]),
            fmt(c.qty),
            money(c.price),
            "<strong>" + money(costAmount(c)) + "</strong>",
            acts(
              btn("Chi tiết", "costDetail(" + c.id + ")"),
              !locked(c.period)
                ? btn("Sửa", "costForm('" + type + "'," + c.id + ")")
                : "",
              !locked(c.period)
                ? btn("Xóa", "deleteCost(" + c.id + ")", "danger")
                : '<span class="status green">Đã khóa</span>',
            ),
          ]),
        ),
    ) +
    (type === "overhead"
      ? panel(
          overheadAllocationTable(periodFilter || mon()),
          "Kết quả phân bổ SXC · " + monthLabel(periodFilter || mon()),
        )
      : "")
  );
}
function costDetail(id) {
  if (user.role !== "accountant") return;
  let c = by("costs", id);
  openModal(
    "Chi tiết " + c.code,
    details([
      ["Loại chi phí", costLabels[c.type]],
      ["Khoản chi", c.name],
      ["Kỳ", monthLabel(c.period)],
      ["Kế hoạch", c.plan ? planText(c.plan) : "Toàn kỳ"],
      ["Ngày", dt(c.date)],
      ["Số lượng / công", fmt(c.qty)],
      ["Đơn giá", money(c.price)],
      ["Thành tiền", money(costAmount(c))],
      ["Bộ phận", c.department || "—"],
      ["Trạng thái", locked(c.period) ? "Đã chốt" : "Chưa chốt"],
    ]),
  );
}
function costForm(type, id) {
  if (user.role !== "accountant") return;
  let c = id ? by("costs", id) : null;
  if (c && locked(c.period)) return toast("Kỳ đã chốt.");
  if (!periods().some((m) => !locked(m)))
    return toast("Không có kỳ sản xuất đang mở.");
  let pp =
      c?.period || periodFilter || periods().find((m) => !locked(m)) || mon(),
    planOpts = (m) =>
      options(
        db.plans
          .filter((p) => p.period === m && !locked(m))
          .map((p) => [p.id, planText(p.id)]),
        c?.plan || "",
        type === "overhead" ? "Toàn kỳ (phân bổ)" : "Chọn kế hoạch",
      );
  let optSource = () =>
    options(
      sourceLines()
        .filter((x) => !db.costs.some((z) => z.source === x.key && z.id !== id))
        .map((x) => [
          x.key,
          x.n.code + " — " + item(x.l.item)?.name + " (" + fmt(x.l.qty) + ")",
        ]),
      c?.source || "",
      "Nhập thủ công",
    );
  openModal(
    (c ? "Sửa " : "Ghi nhận ") + costLabels[type].toLowerCase(),
    fields(
      field(
        "Mã chi phí",
        "code",
        input("code", c?.code || nextCode("costs", "CP"), "text", "required"),
      ),
      field(
        "Tên khoản chi",
        "name",
        input("name", c?.name, "text", "required"),
      ),
      field(
        "Kỳ sản xuất",
        "period",
        select(
          "period",
          options(
            periods()
              .filter((m) => !locked(m))
              .map((m) => [m, monthLabel(m)]),
            pp,
          ),
        ),
      ),
      field("Kế hoạch sản xuất", "plan", select("plan", planOpts(pp))),
      field(
        "Ngày chi phí",
        "date",
        input("date", c?.date || date(), "date", "required"),
      ),
      ...(type === "material"
        ? [
            field("Nguồn phiếu xuất", "source", select("source", optSource())),
            field(
              "Nguyên vật liệu",
              "mid",
              select(
                "mid",
                options(
                  db.materials.map((m) => [m.id, m.code + " — " + m.name]),
                  c?.mid,
                ),
              ),
            ),
          ]
        : type === "labor"
          ? [
              field(
                "Bộ phận",
                "department",
                input("department", c?.department || "", "text", "required"),
              ),
            ]
          : [
              field(
                "Tiêu thức phân bổ",
                "basis",
                select(
                  "basis",
                  options(
                    [
                      ["output", "Sản lượng kế hoạch"],
                      ["hours", "Giờ công"],
                    ],
                    c?.basis === "hours" ? "hours" : "output",
                  ),
                ),
              ),
            ]),
      ...(type === "overhead"
        ? [
            field(
              "Số tiền (₫)",
              "price",
              input(
                "price",
                c?.price ?? "",
                "number",
                'min="0" step="any" required',
              ),
            ),
          ]
        : [
            field(
              type === "material" ? "Số lượng" : "Số công / giờ công",
              "qty",
              input(
                "qty",
                c?.qty || 1,
                "number",
                'min="0.000001" step="any" required',
              ),
            ),
            field(
              "Đơn giá (₫)",
              "price",
              input(
                "price",
                c?.price ?? "",
                "number",
                'min="0" step="any" required',
              ),
            ),
          ]),
    ) +
      '<div class="info">Thành tiền: <strong id="costTotal">0 ₫</strong></div>',
    async (d) => {
      await commit("cost", { ...d, type, id });
      complete("Đã lưu chi phí.");
    },
    "Xác nhận lưu",
  );
  let total = () => {
    $("#costTotal").textContent = money(
      num($("#f_price").value) *
        (type === "overhead" ? 1 : num($("#f_qty").value)),
    );
  };
  total();
  $("#f_price").oninput = total;
  if ($("#f_qty")) $("#f_qty").oninput = total;
  $("#f_period").onchange = () => {
    $("#f_plan").innerHTML = planOpts($("#f_period").value);
    $("#f_date").value =
      $("#f_period").value === mon() ? date() : $("#f_period").value + "-01";
    if ($("#f_source")) $("#f_source").value = "";
  };
  if (type === "material") {
    $("#f_source").onchange = () => {
      let src = sourceLines().find((x) => x.key === $("#f_source").value);
      if (src) {
        let p = plan(src.n.plan);
        if (locked(p.period)) {
          toast("Kỳ của phiếu xuất đã khóa.");
          $("#f_source").value = "";
          return;
        }
        $("#f_period").value = p.period;
        $("#f_plan").innerHTML = planOpts(p.period);
        $("#f_plan").value = p.id;
        $("#f_mid").value = src.l.item.slice(1);
        $("#f_name").value = item(src.l.item).name;
        $("#f_qty").value = src.l.qty;
        $("#f_price").value = src.l.price;
        $("#f_date").value = src.n.date;
        total();
      }
    };
  }
}
function deleteCost(id) {
  if (user.role !== "accountant") return;
  let c = by("costs", id);
  if (locked(c.period)) return toast("Kỳ đã chốt.");
  confirmAction(
    "Xóa khoản chi",
    "Xóa " + c.code + "?",
    async (d) => {
      await commit("deleteCost", { id });
      complete("Đã xóa khoản chi.");
    },
    "Xóa",
  );
}
function overheadAlloc(c) {
  return db.allocations.filter((entry) => entry.id === c.id);
}
function overheadAllocationTable(m) {
  let arr = db.costs.filter((c) => c.type === "overhead" && c.period === m);
  return table(
    ["Khoản chi", "Kế hoạch", "Tiêu thức", "Cơ sở", "Chi phí phân bổ"],
    arr.flatMap((c) => {
      let a = overheadAlloc(c);
      return a.length
        ? a.map((x) => [
            e(c.name),
            e(planText(x.pid)),
            e(
              c.plan
                ? "Trực tiếp"
                : c.basis === "hours"
                  ? "Giờ công"
                  : "Sản lượng",
            ),
            fmt(x.weight),
            money(x.amount),
          ])
        : [[e(c.name), "—", e(c.basis), "0", "Chưa có cơ sở phân bổ"]];
    }),
  );
}
function calcData(p) {
  let a = db.costs.filter((c) => c.plan === p.id && c.period === p.period),
    material = a.filter((c) => c.type === "material"),
    labor = a.filter((c) => c.type === "labor"),
    overheads = db.costs.filter(
      (c) => c.type === "overhead" && c.period === p.period,
    ),
    alloc = overheads.flatMap((c) =>
      overheadAlloc(c)
        .filter((x) => x.pid === p.id)
        .map((x) => ({ ...x, code: c.code })),
    ),
    m = sum(material, costAmount),
    l = sum(labor, costAmount),
    o = sum(alloc, (x) => x.amount);
  let missing = [];
  if (!material.length) missing.push("chi phí NVL");
  if (!labor.length) missing.push("chi phí nhân công");
  if (!alloc.length) missing.push("chi phí sản xuất chung");
  if (overheads.some((c) => !overheadAlloc(c).length))
    missing.push("cơ sở phân bổ SXC");
  if (p.actual <= 0 || p.state !== "Hoàn thành")
    missing.push("sản lượng hoàn thành");
  let total = m + l + o;
  return {
    plan: p.id,
    product: p.product,
    period: p.period,
    qty: p.actual,
    material: m,
    labor: l,
    overhead: o,
    total,
    unit: p.actual ? total / p.actual : 0,
    missing,
  };
}
function calculationPage() {
  let m = periodFilter || mon(),
    a = db.calculations.filter((c) => c.period === m);
  return (
    head(
      "Tính giá thành và lập báo cáo chi phí",
      "Tổng hợp ba loại chi phí trên sản lượng hoàn thành.",
      btn("Tính giá thành", "calculationForm()", "primary"),
    ) +
    panel(
      '<div class="body-pad"><div class="info">Giá thành đơn vị = (Chi phí NVL + Chi phí nhân công + Chi phí sản xuất chung) / Sản lượng hoàn thành.</div><div class="actions"><label>Kỳ sản xuất <select id="calcPeriod" style="width:auto" onchange="periodFilter=this.value;render()">' +
        options(
          periods().map((m) => [m, monthLabel(m)]),
          m,
        ) +
        "</select></label>" +
        btn("Chốt kỳ giá thành", "closePeriod()", "primary") +
        (locked(m)
          ? '<span class="status green">Kỳ đã chốt</span>'
          : '<span class="status orange">Kỳ chưa chốt</span>') +
        "</div></div>" +
        table(
          [
            "Kế hoạch",
            "Sản phẩm",
            "Kỳ",
            "Sản lượng",
            "NVL",
            "Nhân công",
            "SXC",
            "Tổng giá thành",
            "Giá thành / SP",
            "Trạng thái",
          ],
          a.map((c) => [
            e(plan(c.plan)?.code),
            e(prod(c.product)?.name),
            monthLabel(c.period),
            fmt(c.qty),
            money(c.material),
            money(c.labor),
            money(c.overhead),
            money(c.total),
            "<strong>" + money(c.unit) + "</strong>",
            stateBadge(locked(c.period) ? "Đã chốt" : "Bản nháp"),
          ]),
        ),
      "Kết quả giá thành",
    ) +
    panel(
      table(
        ["Mã báo cáo", "Kỳ", "Kế hoạch", "Ngày lập", "Thao tác"],
        db.reports
          .filter((r) => r.period === m)
          .map((r) => [
            e(r.code),
            monthLabel(r.period),
            e(plan(r.data.plan)?.code || r.planCode),
            dt(r.date),
            btn("Xem báo cáo", "showCostReport(" + r.id + ")"),
          ]),
      ),
      "Báo cáo chi phí đã lập",
    )
  );
}
function calculationForm() {
  if (user.role !== "accountant") return;
  let a = db.plans.filter((p) => !locked(p.period));
  if (!a.length) return toast("Không có kế hoạch thuộc kỳ chưa chốt.");
  let avail = periods().filter((m) => a.some((p) => p.period === m));
  let m = avail.includes(periodFilter) ? periodFilter : avail[0];
  let opts = (m) =>
    options(a.filter((p) => p.period === m).map((p) => [p.id, planText(p.id)]));
  openModal(
    "Tính giá thành và lập báo cáo",
    fields(
      field(
        "Kỳ sản xuất",
        "period",
        select(
          "period",
          options(
            avail.map((m) => [m, monthLabel(m)]),
            m,
          ),
        ),
      ),
      field("Kế hoạch", "plan", select("plan", opts(m))),
    ) + '<div id="calcPreview"></div>',
    async (d) => {
      let id = await commit("calculate", d);
      complete("Đã tính giá thành và lưu báo cáo.");
      showCostReport(id);
    },
    "Tính giá thành",
  );
  let refresh = () => {
    let p = plan($("#f_plan").value);
    if (!p) {
      $("#calcPreview").innerHTML =
        '<div class="alert">Không có kế hoạch.</div>';
      return;
    }
    let x = calcData(p);
    $("#calcPreview").innerHTML =
      details([
        ["Sản lượng hoàn thành", fmt(x.qty)],
        ["Chi phí NVL", money(x.material)],
        ["Chi phí nhân công", money(x.labor)],
        ["Chi phí SXC", money(x.overhead)],
        ["Tổng giá thành", money(x.total)],
        ["Giá thành / sản phẩm", money(x.unit)],
      ]) +
      (x.missing.length
        ? '<div class="alert">Thiếu: ' + e(x.missing.join(", ")) + "</div>"
        : "");
  };
  $("#f_period").onchange = () => {
    $("#f_plan").innerHTML = opts($("#f_period").value);
    refresh();
  };
  $("#f_plan").onchange = refresh;
  refresh();
}
function closePeriod() {
  if (user.role !== "accountant") return;
  let m = periodFilter || mon();
  if (locked(m)) return toast("Kỳ đã chốt.");
  let a = db.plans.filter((p) => p.period === m);
  if (
    !a.length ||
    a.some(
      (p) =>
        !db.calculations.some((c) => c.plan === p.id) ||
        calcData(p).missing.length,
    )
  )
    return toast(
      "Cần hoàn thành và tính giá thành cho mọi kế hoạch trong kỳ trước khi chốt.",
    );
  confirmAction(
    "Chốt kỳ " + monthLabel(m),
    "Sau khi chốt, không được sửa kế hoạch và chi phí của kỳ này.",
    async (d) => {
      await commit("close", { period: m });
      complete("Đã chốt kỳ giá thành.");
    },
    "Chốt kỳ",
  );
}
function exportCsv(title, headers, rows) {
  let csv =
    "\ufeff" +
    [headers, ...rows]
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x ?? "")
                .replace(/"/g, '""')
                .replace(/^([\t\r\n]|\s*[=+@-])/, "'$1") +
              '"',
          )
          .join(";"),
      )
      .join("\r\n");
  let blob = new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = title + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("Đã xuất CSV.");
}
function printReport(title, headers, rows) {
  let old = $(".report-print");
  if (old) old.remove();
  let el = document.createElement("section");
  el.className = "report-print";
  el.innerHTML =
    "<h1>" +
    e(title) +
    "</h1><p>Ngày lập: " +
    dt(date()) +
    "</p>" +
    table(
      headers,
      rows.map((r) => r.map(e)),
    );
  document.body.append(el);
  window.print();
}
const costReportHeaders = [
  "Kế hoạch",
  "Sản phẩm",
  "Kỳ",
  "Sản lượng",
  "NVL (₫)",
  "Nhân công (₫)",
  "SXC (₫)",
  "Tổng giá thành (₫)",
  "Giá thành đơn vị (₫)",
];
function costRow(c) {
  return [
    plan(c.plan)?.code || "—",
    prod(c.product)?.name || "—",
    monthLabel(c.period),
    c.qty,
    Math.round(c.material),
    Math.round(c.labor),
    Math.round(c.overhead),
    Math.round(c.total),
    Math.round(c.unit),
  ];
}
function showCostReport(id) {
  if (user.role !== "accountant") return;
  let r = by("reports", id),
    c = r.data;
  openModal(
    "Báo cáo chi phí " + r.code,
    details([
      ["Kế hoạch", r.planCode],
      ["Sản phẩm", prod(c.product)?.name],
      ["Kỳ sản xuất", monthLabel(c.period)],
      ["Sản lượng", fmt(c.qty)],
      ["Chi phí NVL", money(c.material)],
      ["Chi phí nhân công", money(c.labor)],
      ["Chi phí SXC", money(c.overhead)],
      ["Tổng giá thành", money(c.total)],
      ["Giá thành đơn vị", money(c.unit)],
      ["Ngày lập", dt(r.date)],
    ]) +
      chartCost([c]) +
      '<div class="actions">' +
      btn("Xuất CSV", "downloadCostReport(" + id + ")", "primary") +
      btn("In / lưu PDF", "printCostReport(" + id + ")") +
      "</div>",
  );
}
function downloadCostReport(id) {
  let r = by("reports", id);
  exportCsv(r.code, costReportHeaders, [costRow(r.data)]);
}
function printCostReport(id) {
  let r = by("reports", id);
  printReport("Báo cáo chi phí " + r.code, costReportHeaders, [
    costRow(r.data),
  ]);
}
function chartSimple(rows) {
  let max = Math.max(1, ...rows.map((r) => Math.abs(r[1])));
  return (
    '<div class="chart">' +
    rows
      .map(
        ([label, v, formatted]) =>
          '<div class="chart-row"><span>' +
          e(label) +
          '</span><div class="chart-track"><i style="width:' +
          Math.max(0, Math.min(100, (v / max) * 100)) +
          '%"></i></div><strong>' +
          e(formatted ?? fmt(v)) +
          "</strong></div>",
      )
      .join("") +
    "</div>"
  );
}
function chartCost(a) {
  let max = Math.max(1, ...a.map((x) => x.total));
  return (
    '<div class="chart">' +
    a
      .map(
        (x) =>
          '<div class="chart-row"><span>' +
          e(prod(x.product)?.name || plan(x.plan)?.code) +
          '</span><div class="chart-track"><i style="width:' +
          (x.material / max) * 100 +
          '%"></i><i class="labor" style="width:' +
          (x.labor / max) * 100 +
          '%"></i><i class="overhead" style="width:' +
          (x.overhead / max) * 100 +
          '%"></i></div><strong>' +
          money(x.total) +
          "</strong></div>",
      )
      .join("") +
    '</div><div class="legend"><span>NVL</span><span class="labor">Nhân công</span><span class="overhead">Sản xuất chung</span></div>'
  );
}
function periodEnd(m) {
  let [y, mo] = m.split("-").map(Number);
  return m + "-" + new Date(y, mo, 0).getDate();
}
function getReport(type, m) {
  let a = db.plans.filter((p) => p.period === m);
  if (type === "production") {
    let rows = a.map((p) => [
      p.code,
      prod(p.product)?.name,
      p.qty,
      p.actual,
      Math.round((p.actual / p.qty) * 100) + "%",
      p.state,
      dt(p.end),
    ]);
    return {
      title: "Báo cáo tình hình sản xuất",
      headers: [
        "Mã kế hoạch",
        "Sản phẩm",
        "Kế hoạch",
        "Thực tế",
        "Tiến độ",
        "Trạng thái",
        "Hạn hoàn thành",
      ],
      rows,
      chart: chartSimple(
        a.map((p) => [p.code, p.actual, fmt(p.actual) + "/" + fmt(p.qty)]),
      ),
    };
  }
  if (type === "stock") {
    let end = periodEnd(m),
      start = m + "-01";
    let rows = allItems().map(([id, x]) => {
      let movs = movements(id, end),
        inPeriod = movs.filter((y) => y.date >= start),
        opening = sum(
          movs.filter((y) => y.date < start),
          (x) => x.delta,
        );
      return [
        x.code,
        x.name,
        x.unit,
        opening,
        sum(
          inPeriod.filter((y) => y.kind === "Nhập kho"),
          (x) => x.delta,
        ),
        -sum(
          inPeriod.filter((y) => y.kind === "Xuất kho"),
          (x) => x.delta,
        ),
        sum(
          inPeriod.filter((y) => y.kind === "Kiểm kê"),
          (x) => x.delta,
        ),
        stock(id, end),
      ];
    });
    return {
      title: "Báo cáo tồn kho",
      headers: [
        "Mã",
        "Mặt hàng",
        "ĐVT",
        "Đầu kỳ",
        "Nhập",
        "Xuất",
        "Điều chỉnh",
        "Cuối kỳ",
      ],
      rows,
      chart: chartSimple(rows.map((r) => [r[1], r[7], fmt(r[7]) + " " + r[2]])),
    };
  }
  if (type === "cost") {
    let rows = a.map((p) => calcData(p)),
      unallocated = sum(
        db.costs.filter(
          (c) =>
            c.period === m && c.type === "overhead" && !overheadAlloc(c).length,
        ),
        costAmount,
      );
    return {
      title: "Báo cáo tổng hợp chi phí",
      headers: [
        "Kế hoạch",
        "Sản phẩm",
        "NVL (₫)",
        "Nhân công (₫)",
        "SXC (₫)",
        "Tổng (₫)",
      ],
      rows: rows.map((c) => [
        plan(c.plan)?.code,
        prod(c.product)?.name,
        Math.round(c.material),
        Math.round(c.labor),
        Math.round(c.overhead),
        Math.round(c.total),
      ]),
      chart: chartCost(rows),
      note: unallocated
        ? "Chi phí chung chưa phân bổ: " + money(unallocated)
        : "",
    };
  }
  let rows = db.calculations.filter((c) => c.period === m),
    agg = [];
  for (let c of rows) {
    let x = agg.find((x) => x.product === c.product);
    if (!x) {
      x = {
        product: c.product,
        qty: 0,
        material: 0,
        labor: 0,
        overhead: 0,
        total: 0,
      };
      agg.push(x);
    }
    for (let k of ["qty", "material", "labor", "overhead", "total"])
      x[k] += c[k];
  }
  return {
    title: "Báo cáo giá thành sản phẩm",
    headers: [
      "Sản phẩm",
      "Sản lượng",
      "NVL (₫)",
      "Nhân công (₫)",
      "SXC (₫)",
      "Tổng giá thành (₫)",
      "Giá thành đơn vị (₫)",
    ],
    rows: agg.map((c) => [
      prod(c.product)?.name,
      c.qty,
      Math.round(c.material),
      Math.round(c.labor),
      Math.round(c.overhead),
      Math.round(c.total),
      Math.round(c.total / c.qty),
    ]),
    chart: chartCost(agg),
  };
}
function reportsPage() {
  return (
    head(
      "Báo cáo tổng hợp",
      "Xem số liệu và biểu đồ sản xuất, tồn kho, chi phí và giá thành theo kỳ.",
    ) +
    panel(
      '<div class="filters"><label>Loại báo cáo<select id="reportType">' +
        options(
          [
            ["production", "Tình hình sản xuất"],
            ["stock", "Tồn kho"],
            ["cost", "Tổng hợp chi phí"],
            ["unit", "Giá thành sản phẩm"],
          ],
          reportType,
        ) +
        '</select></label><label>Kỳ báo cáo<input id="reportPeriod" type="month" value="' +
        e(reportPeriod) +
        '"></label>' +
        btn("Xem báo cáo", "viewReport()", "primary") +
        "</div>",
    ) +
    (report
      ? panel(
          table(
            report.headers,
            report.rows.map((r) =>
              r.map((v, i) => (typeof v === "number" ? fmt(v) : e(v))),
            ),
          ) +
            (report.note
              ? '<div class="body-pad"><div class="alert">' +
                e(report.note) +
                "</div></div>"
              : "") +
            (report.rows.length ? report.chart : ""),
          report.title + " · " + monthLabel(reportPeriod),
          report.rows.length
            ? '<div class="actions">' +
                btn("Xuất CSV", "exportCurrent()") +
                btn("In / lưu PDF", "printCurrent()") +
                "</div>"
            : "",
        )
      : "")
  );
}
function viewReport() {
  let m = $("#reportPeriod").value,
    t = $("#reportType").value;
  if (!/^\d{4}-\d{2}$/.test(m)) return toast("Kỳ báo cáo không hợp lệ.");
  reportType = t;
  reportPeriod = m;
  report = getReport(t, m);
  render();
  if (!report.rows.length) toast("Không có dữ liệu cho kỳ đã chọn.");
}
function exportCurrent() {
  if (report)
    exportCsv(
      "PCMS-" + reportType + "-" + reportPeriod,
      report.headers,
      report.rows,
    );
}
function printCurrent() {
  if (report)
    printReport(
      report.title + " " + monthLabel(reportPeriod),
      report.headers,
      report.rows,
    );
}
function touchSession() {
  if (!user) return;
  if (Date.now() - sessionAt >= SESSION_MS) {
    logout(true);
    return;
  }
  sessionAt = Date.now();
}
document.addEventListener("pointerdown", touchSession);
document.addEventListener("keydown", touchSession);
setInterval(() => {
  if (user && Date.now() - sessionAt >= SESSION_MS) logout(true);
}, 15000);
api("state")
  .then(start)
  .catch(() => renderLogin());
setInterval(refresh, 20000);
window.addEventListener("focus", refresh);

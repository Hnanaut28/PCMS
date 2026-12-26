"use strict";
const menuMedia = window.matchMedia("(max-width:700px)");
try {
  desktopOpen = localStorage.getItem("pcms_sidebar_hidden") !== "1";
} catch {}
function menuExpanded() {
  return menuMedia.matches ? mobileOpen : desktopOpen;
}

function render() {
  if (!user) return renderLogin();
  if (!allowed(page)) page = menus[user.role][0][0];
  const m = menus[user.role],
    name = m.find((x) => x[0] === page)[1],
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
        ([p, l]) =>
          '<button class="' +
          (p === page ? "active" : "") +
          '" onclick="go(\'' +
          p +
          '\')">' +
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
    pages[page]() +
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

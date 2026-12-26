"use strict";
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
    let result = await requestGetState();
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

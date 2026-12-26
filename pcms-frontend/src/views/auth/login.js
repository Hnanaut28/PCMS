"use strict";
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
        await requestLogin({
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
    await requestLogout();
  } catch {
    if (!expired) return toast("Không thể kết thúc phiên. Hãy thử lại.");
  }
  reset(expired);
}

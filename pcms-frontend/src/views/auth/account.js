"use strict";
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
      await requestChangePassword(d);
      reset(false);
      toast("Đã đổi mật khẩu. Hãy đăng nhập lại.");
    },
    "Đổi mật khẩu",
  );
}

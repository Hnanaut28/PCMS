# Chia sẻ PCMS cho nhóm phát triển

## 1. Mã nguồn

Tạo repository GitHub Private, mời thành viên rồi gửi URL clone. Để đẩy lần đầu từ thư mục đã khởi tạo Git nhưng chưa có commit hoặc remote, thay URL bằng địa chỉ repository trống của bạn.

```powershell
git add .gitattributes .gitignore README.md QUAN_LY_NHOM.md Database pcms-backend pcms-frontend tests Start-PCMS.cmd Start-PCMS.ps1 Tai-khoan-PCMS.cmd
git diff --cached --stat
git commit -m "PCMS v8 with Neon browser login"
git remote add origin <URL-GITHUB>
git push -u origin main
```

## 2. Quyền database qua email

Truy cập [PCMS-v8 trên Neon](https://console.neon.tech/app/projects/little-feather-57476615). Cấp quyền theo từng project, giới hạn trong PCMS-v8. Với thành viên tổ chức, chọn Settings → Project permissions. Với email bên ngoài, dùng Settings → Sharing → Invite nếu giao diện còn hỗ trợ hoặc thêm Collaborator và gán quyền cho riêng project. Người được mời cần quyền lấy chuỗi kết nối PostgreSQL của pcms_app. Quyền chỉ xem metadata có thể không đủ. Xem [hướng dẫn chia sẻ project của Neon](https://neon.com/docs/manage/projects).

Chỉ mời lập trình viên đáng tin cậy. Người có quyền lấy chuỗi kết nối có thể đọc hoặc thay đổi trực tiếp dữ liệu, kể cả thông tin tài khoản, ngoài kiểm soát của giao diện. Chế độ chia sẻ toàn project có thể cho quyền rộng hơn quyền ứng dụng. Người dùng chỉ thao tác nghiệp vụ nên được cấp tài khoản trên một backend triển khai tập trung thay vì mời vào Neon.

Sau khi clone, thành viên chạy Start-PCMS.cmd. Lần đầu, [Neon CLI đăng nhập](https://neon.com/docs/cli/login) bằng trình duyệt với profile pcms-v8 ngoài repository. Mỗi lần mở server mới, CLI [lấy chuỗi kết nối](https://neon.com/docs/cli/connection-string) cho main, pcms_v8, pcms_app. Script kiểm tra đúng endpoint, cổng, database và role trước khi chuyển mật khẩu vào biến môi trường của Java. JDBC kiểm tra TLS verify-full. Không gửi mật khẩu chủ project, mật khẩu pcms_app hay tệp credentials cho thành viên.

## 3. Tài khoản giao diện

Nếu thành viên đã có tài khoản PCMS, bỏ qua bước này. Khi cần cấp tài khoản cá nhân mới, người quản lý dùng bản mã nguồn tin cậy và nhập mật khẩu pcms_owner vào lời nhắc ẩn. Ví dụ tạo tài khoản PCMS cho Lan với vai trò kế toán.

```powershell
.\Start-PCMS.cmd -Grant lan -Role accountant
```

Chỉ tài khoản nghiệp vụ được tạo. Gửi riêng mật khẩu PCMS ban đầu cho Lan và yêu cầu đổi mật khẩu sau khi đăng nhập. Tên cá nhân từ 3 đến 30 ký tự a–z, chữ số, dấu gạch dưới và bắt đầu bằng chữ cái. Vai trò gồm manager, accountant và warehouse. Tai-khoan-PCMS.cmd trên máy khởi tạo chỉ hiển thị mật khẩu ban đầu của ba tài khoản gốc.

## 4. Khi thành viên rời nhóm

- Thu hồi quyền ở cả Neon lẫn GitHub. Dùng `.\Start-PCMS.cmd -Revoke lan` để khóa tài khoản PCMS cá nhân và quyền PostgreSQL cá nhân kiểu cũ nếu có.
- Gỡ quyền email chặn việc yêu cầu thông tin kết nối mới. Việc này không tự vô hiệu hóa mật khẩu đã lấy, cũng không tự đóng phiên PostgreSQL đang chạy. Khi cần thu hồi hoàn toàn, đổi mật khẩu role pcms_app trên Neon, rà soát các role khác người đó đã có quyền truy cập, đóng các phiên liên quan rồi yêu cầu thành viên còn lại khởi động lại PCMS. Đổi cả mật khẩu PCMS dùng chung nếu từng chia sẻ.
- Không chạy các file Database/shared lên database đang sử dụng. Đó là tài liệu cấu trúc và dữ liệu khởi tạo cho môi trường trống.

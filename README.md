# PCMS v8 · Quản lý sản xuất và chi phí

Backend Java 17 và giao diện HTML chạy trên máy từng thành viên. Mọi người dùng chung database Neon PostgreSQL của nhóm. Mọi thay đổi nghiệp vụ được ghi vào dữ liệu chung.

## Chạy sau khi clone

1. Nhận quyền vào repository GitHub và project Neon **PCMS-v8**. Đăng nhập Neon bằng đúng email được mời và chấp nhận lời mời nếu có.
2. Trên Windows x64, cài Git và JDK 17. Kiểm tra bằng `java -version` và `javac -version`. Máy cần Internet, quyền tải tệp từ GitHub và Maven cùng kết nối ra cổng 5432.
3. Thay URL bên dưới bằng địa chỉ HTTPS của repository rồi chạy trong PowerShell.

```powershell
git clone <URL-GITHUB> PCMS
cd PCMS
.\Start-PCMS.cmd
```

Lần đầu, Maven Wrapper build ứng dụng. Script tải Neon CLI 9.3.2 và kiểm tra SHA-256. Khi trình duyệt mở, xác nhận bằng tài khoản Neon đã được cấp quyền. Nếu hết thời gian chờ, chạy `.\Start-PCMS.cmd -Reconnect` và xác nhận ngay khi trình duyệt mở. Các lần sau nhấp đúp **Start-PCMS.cmd**. Neon CLI dùng lại phiên trong hồ sơ Windows khi còn hiệu lực.

Ứng dụng mở tại [http://127.0.0.1:5174](http://127.0.0.1:5174). Đăng nhập bằng tài khoản nghiệp vụ PCMS để sử dụng chức năng theo vai trò. Đăng nhập Neon chỉ phục vụ kết nối database. Không nhập mật khẩu Neon vào trang PCMS.

Không cần cài PostgreSQL, Node.js hoặc Maven riêng để chạy. Không cần nhập chuỗi kết nối, tạo database, chạy SQL hay sao chép file XML từ máy khác.

## Vận hành

| Tác vụ | Lệnh từ thư mục gốc |
|---|---|
| Khởi động không mở trang PCMS | `.\Start-PCMS.cmd -NoBrowser` |
| Kiểm tra server và database, chỉ đọc | `.\tests\online.ps1` |
| Dừng Java trên máy | `.\Start-PCMS.cmd -Stop` |
| Đăng nhập lại Neon hoặc đổi email | `.\Start-PCMS.cmd -Reconnect` |
| Sau khi cập nhật source bằng git pull | `.\Start-PCMS.cmd -Build` |

Nếu gặp lỗi truy cập, kiểm tra đúng email, quyền đọc chuỗi kết nối của role pcms_app, cổng 5174 và Internet. Nếu CLI báo sai checksum, không bỏ qua bước xác minh. Xóa riêng bản CLI tải lỗi tại .pcms-runtime/online/neonctl-9.3.2.exe rồi thử lại. Không chia sẻ nhật ký, thư mục .pcms-runtime hay dữ liệu xác thực Neon CLI.

## Mã nguồn

- [pcms-backend](pcms-backend) chứa API, xử lý nghiệp vụ và quản lý tài khoản PCMS.
- [pcms-frontend](pcms-frontend) chứa HTML, CSS và JavaScript đóng gói vào JAR.
- [Database/neon.properties](Database/neon.properties) chứa project, nhánh, máy chủ, tên database và username. [Database/Neon.ps1](Database/Neon.ps1) lấy mật khẩu bằng phiên Neon mỗi khi khởi động backend. Không có đường dự phòng sang PostgreSQL local hoặc XML cũ.
- [tests/neon-auth.ps1](tests/neon-auth.ps1) kiểm tra cách xử lý URL và trạng thái đăng nhập bằng dữ liệu giả lập. Các bài test integration.mjs và screens.cjs thay đổi dữ liệu, chỉ dùng trên môi trường thử biệt lập cổng 15173 với PCMS_DISPOSABLE_TEST=YES.

[Hướng dẫn chia sẻ và quản lý quyền](QUAN_LY_NHOM.md)

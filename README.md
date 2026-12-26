# PCMS v8 · Quản lý sản xuất và chi phí

Backend Spring Boot và frontend Vite chạy thành hai tiến trình độc lập trên máy từng thành viên. Mọi người dùng chung database Neon PostgreSQL của nhóm. Mọi thay đổi nghiệp vụ được ghi vào dữ liệu chung.

## Chạy sau khi clone

1. Nhận quyền vào repository GitHub và project Neon **PCMS-v8**. Đăng nhập Neon bằng đúng email được mời và chấp nhận lời mời nếu có.
2. Trên Windows x64, cài Git, JDK 17 và Node.js 22.12 trở lên kèm npm. Kiểm tra bằng `java -version`, `javac -version`, `node -v` và `npm.cmd -v`. Máy cần Internet, quyền tải tệp từ GitHub, Gradle, npm và Maven Central cùng kết nối ra cổng 5432.
3. Thay URL bên dưới bằng địa chỉ HTTPS của repository rồi chạy trong PowerShell.

```powershell
git clone <URL-GITHUB> PCMS
cd PCMS
.\Start-PCMS.cmd
```

Lần đầu, Gradle Wrapper tải Gradle 8.14.3 và đóng gói backend. Công cụ tự cài thư viện frontend từ package-lock.json nếu thiếu Vite. Script tải Neon CLI 9.3.2 và kiểm tra SHA-256. Khi trình duyệt mở, xác nhận bằng tài khoản Neon đã được cấp quyền. Nếu hết thời gian chờ, chạy `.\Start-PCMS.cmd -Reconnect` và xác nhận ngay khi trình duyệt mở. Các lần sau nhấp đúp **Start-PCMS.cmd**. Neon CLI dùng lại phiên trong hồ sơ Windows khi còn hiệu lực.

Ứng dụng mở tại [http://127.0.0.1:5173](http://127.0.0.1:5173). Đăng nhập bằng tài khoản nghiệp vụ PCMS để sử dụng chức năng theo vai trò. Đăng nhập Neon chỉ phục vụ kết nối database. Không nhập mật khẩu Neon vào trang PCMS.

Không cần cài PostgreSQL hoặc Gradle riêng để chạy. Không cần nhập chuỗi kết nối, tạo database, chạy SQL hay sao chép file XML từ máy khác.

## Chạy riêng khi phát triển

Nếu công cụ đã mở cả hai, chạy `.\Start-PCMS.cmd -Stop` từ gốc dự án để giải phóng hai cổng. Mỗi khối lệnh dưới đây bắt đầu từ gốc dự án trong một cửa sổ PowerShell riêng.

### Backend

```powershell
cd pcms-backend
.\gradlew.bat bootRun
```

Hoặc mở pcms-backend trong IntelliJ, chọn Gradle JVM và Project SDK là JDK 17, chạy hàm main trong [Pcms.java](pcms-backend/src/main/java/com/pcms/backend/Pcms.java). Đặt working directory là pcms-backend hoặc gốc repository. Kiểm tra [API và Neon](http://127.0.0.1:8080/api/health). Cổng 8080 chỉ phục vụ API.

Backend tự dùng cấu hình trong Database và phiên Neon trên Windows. Khi chạy ở môi trường tự cấp cấu hình, đặt đủ PCMS_ONLINE_HOST, PCMS_ONLINE_PORT, PCMS_ONLINE_DATABASE, PCMS_DB_USER và PCMS_DB_PASSWORD trong tiến trình backend. Không đưa mật khẩu vào Git hoặc cấu hình Vite.

### Frontend

```powershell
cd pcms-frontend
npm.cmd ci
npm.cmd run dev
```

Chạy npm ci lần đầu và khi package-lock.json thay đổi. Mở [giao diện](http://127.0.0.1:5173). Khi backend tắt, bạn có thể mở trang đăng nhập. Đăng nhập và dữ liệu nghiệp vụ cần backend đang chạy. Vite chuyển tiếp /api/ tới 127.0.0.1:8080. Dùng `npm.cmd run build` để tạo thư mục dist, sau đó `npm.cmd run preview` để xem bản dựng khi cổng 5173 đang trống.

Dừng tiến trình chạy thủ công bằng Ctrl+C hoặc nút Stop trong IntelliJ. Công cụ dùng lại các dịch vụ PCMS đang chạy và chỉ dừng các tiến trình do chính nó khởi động.

## Vận hành

| Tác vụ | Lệnh từ thư mục gốc |
|---|---|
| Khởi động không mở trang PCMS | `.\Start-PCMS.cmd -NoBrowser` |
| Kiểm tra server và database, chỉ đọc | `.\tests\online.ps1` |
| Chạy backend | `.\Start-PCMS.cmd -BackendOnly` |
| Chạy frontend | `.\Start-PCMS.cmd -FrontendOnly` |
| Dừng riêng backend hoặc frontend | `.\Start-PCMS.cmd -Stop -BackendOnly` hoặc `.\Start-PCMS.cmd -Stop -FrontendOnly` |
| Dừng cả hai | `.\Start-PCMS.cmd -Stop` |
| Đăng nhập lại Neon hoặc đổi email | `.\Start-PCMS.cmd -Reconnect` |
| Sau khi cập nhật source bằng git pull | `.\Start-PCMS.cmd -Build` |

Nếu gặp lỗi truy cập, kiểm tra đúng email, quyền đọc chuỗi kết nối của role pcms_app, cổng 5173, 8080 và Internet. Nếu CLI báo sai checksum, không bỏ qua bước xác minh. Xóa riêng bản CLI tải lỗi tại .pcms-runtime/online/neonctl-9.3.2.exe rồi thử lại. Không chia sẻ nhật ký, thư mục .pcms-runtime hay dữ liệu xác thực Neon CLI.

## Mã nguồn

Xem [bảng tra cứu mã nguồn theo màn hình](CAU_TRUC_MA_NGUON.md) để tìm nơi sửa giao diện, xử lý nghiệp vụ và kiểm thử.

- [pcms-backend](pcms-backend) dùng một module Gradle duy nhất. Mở thư mục này trong IntelliJ và chọn JDK 17. Để chỉ biên dịch, chạy `.\gradlew.bat clean build` trong thư mục đó sau khi dừng PCMS.
- [pcms-frontend](pcms-frontend) chứa HTML, CSS và JavaScript chạy riêng bằng Vite.
- [Database/neon.properties](Database/neon.properties) chứa project, nhánh, máy chủ, tên database và username. [Database/Neon.ps1](Database/Neon.ps1) lấy mật khẩu bằng phiên Neon mỗi khi khởi động backend. Không có đường dự phòng sang PostgreSQL local hoặc XML cũ.
- [tests/neon-auth.ps1](tests/neon-auth.ps1) kiểm tra cách xử lý URL và trạng thái đăng nhập bằng dữ liệu giả lập. Các bài test integration.mjs và screens.cjs thay đổi dữ liệu, chỉ dùng trên môi trường thử biệt lập cổng 15173 (API) và 15174 (Vite) với PCMS_DISPOSABLE_TEST=YES.

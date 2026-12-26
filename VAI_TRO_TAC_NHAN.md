# Vai trò và nhiệm vụ của từng tác nhân trong PCMS

| Tác nhân | Mã vai trò | Chịu trách nhiệm chính |
|---|---|---|
| Quản lý | `manager` | Xác định sản phẩm cần làm, lập kế hoạch và ghi nhận sản lượng thực tế. |
| Thủ kho | `warehouse` | Ghi nhận hàng vào, hàng ra và đối chiếu tồn kho với số lượng thực tế. |
| Kế toán | `accountant` | Tập hợp chi phí, tính giá thành và chốt kỳ sản xuất. |

Cả ba vai trò đều có thể đăng nhập, đổi mật khẩu của mình và đăng xuất. Backend kiểm tra vai trò khi người dùng thay đổi dữ liệu. Quyền truy cập GitHub và Neon được cấp riêng, độc lập với vai trò trong PCMS.

## 1. Quản lý

| Màn hình | Nhiệm vụ |
|---|---|
| Quản lý sản phẩm | Thêm, sửa hoặc xóa sản phẩm khi dữ liệu liên quan cho phép. Khai báo định mức, tức lượng từng nguyên vật liệu cần cho một đơn vị sản phẩm. |
| Kế hoạch sản xuất | Chọn sản phẩm đã có định mức, xác định kỳ và số lượng cần sản xuất. Sửa hoặc xóa kế hoạch khi chưa có phát sinh ràng buộc. |
| Theo dõi sản xuất | Cập nhật tiến độ, sản lượng thực tế và trạng thái hoàn thành của kế hoạch. |
| Kiểm kê kho | Lập phiếu theo mặt hàng, giao Thủ kho kiểm đếm và duyệt chênh lệch. Quản lý có thể hủy phiếu chưa chốt. |
| Báo cáo tổng hợp | Xem kết quả sản xuất và chi phí để đối chiếu với kế hoạch. |

**Giới hạn.** Quản lý không thể giảm sản lượng xuống thấp hơn lượng thành phẩm đã nhập kho. Thủ kho xác nhận phiếu nhập ngoài và xuất kho. Việc ghi chi phí và chốt kỳ thuộc Kế toán.

## 2. Thủ kho

| Màn hình | Nhiệm vụ |
|---|---|
| Quản lý nhập kho | Lập phiếu nhập vật tư hoặc thành phẩm mua ngoài (SPN). Tồn chỉ tăng khi xác nhận. Phiếu nhập từ xưởng do hệ thống ghi nhận tự động. |
| Quản lý xuất kho | Lập phiếu xuất vật tư theo kế hoạch sản xuất hoặc xuất thành phẩm. Kiểm tra đủ tồn trước khi xác nhận. |
| Quản lý tồn kho | Lọc vật tư, hàng nhập ngoài (SPN) và hàng tự sản xuất (SPSX). Chọn đúng mã khi xem lịch sử, xuất kho và kiểm kê. |
| Kiểm kê kho | Mở phiếu do Quản lý giao, nhập tay số thực tế (kể cả 0), kiểm tra chênh lệch và xác nhận. |

**Xử lý chênh lệch.** Số khớp được ghi nhận là Bình thường. Nếu có chênh lệch, tồn kho giữ nguyên đến khi Quản lý vào Kiểm kê kho → Duyệt. Chọn Hệ thống đúng để giữ nguyên tồn, hoặc Thực tế đúng để điều chỉnh theo số đếm. Nếu tồn đã thay đổi trong lúc chờ duyệt, cần hủy và lập phiếu mới trước khi điều chỉnh. Mỗi mặt hàng chỉ có một phiếu đang mở. Khu vực là thông tin vị trí, số tồn được tính cho cả mặt hàng.

**Khi hết nguyên vật liệu**, Thủ kho vào **Quản lý nhập kho → Lập phiếu nhập**, chọn vật tư đã nhận, nhập số lượng và đơn giá, lưu rồi xác nhận phiếu. Phiếu chờ xác nhận chưa làm tăng tồn kho. Nếu lập sai, Thủ kho có thể hủy phiếu đang chờ và lập lại.

**Thành phẩm tự sản xuất.** Khi Quản lý chuyển kế hoạch sang Hoàn thành, hệ thống tự cộng tồn SPSX và ghi phiếu PN-SX theo kế hoạch. Không cần Thủ kho xác nhận. Nếu đã có phiếu nhập từ xưởng, chỉ phần còn thiếu được ghi nhận. Việc xuất hàng không làm kế hoạch được nhập thêm lần nữa.

**Thành phẩm nhập ngoài.** Mỗi sản phẩm có một mã SPN cùng phần đuôi với mã SPSX. Ví dụ SPN-001 và SPSX-001 là hai nguồn của Bàn gỗ. Nhập mua bằng mã SPN, điền nhà cung cấp, số lượng và đơn giá, sau đó xác nhận. Tồn của hai mã được kiểm tra độc lập.

## 3. Kế toán

| Màn hình | Nhiệm vụ |
|---|---|
| Chi phí nguyên vật liệu | Cập nhật đơn giá chung theo đơn vị của từng nguyên liệu. Xem chi phí tự tính theo định mức của từng sản phẩm. |
| Chi phí nhân công | Ghi nhận bộ phận, khối lượng công việc và đơn giá nhân công cho kế hoạch. |
| Chi phí sản xuất chung | Ghi chi phí trực tiếp cho một kế hoạch hoặc chọn tiêu thức phân bổ chi phí chung trong kỳ. |
| Tính giá thành & báo cáo | Tính tổng chi phí và giá thành đơn vị, xem báo cáo và chốt kỳ khi đủ điều kiện. |

Kế toán có thể thêm, sửa hoặc xóa khoản nhân công và sản xuất chung trong kỳ còn mở.

**Đơn giá vật liệu.** Vào Chi phí nguyên vật liệu → Cập nhật đơn giá → Lưu bảng giá. Chi phí từng vật liệu bằng định mức đã lưu trong kế hoạch × sản lượng thực tế × đơn giá chung. Hệ thống cộng các khoản này vào giá thành. Thay đổi bảng giá cập nhật các kỳ mở, giữ nguyên kỳ đã chốt, báo cáo đã lập và giá nhập xuất kho. Để tính giá thành, kế hoạch phải hoàn thành và có đủ ba nhóm chi phí ở trên.

**Trước khi chốt kỳ**, Kế toán cần kiểm tra cả ba điều kiện sau.

- Kỳ có ít nhất một kế hoạch sản xuất.
- Tất cả kế hoạch trong kỳ đã hoàn thành và đã được tính giá thành.
- Không còn phiếu kho chờ xác nhận gắn với các kế hoạch trong kỳ.

## 4. Ví dụ phối hợp khi sản xuất 100 sản phẩm

Giả sử mỗi sản phẩm cần 2 kg vật tư A. Kho hiện có 150 kg, trong khi kế hoạch cần 200 kg.

1. **Quản lý** khai báo định mức 2 kg mỗi sản phẩm và lập kế hoạch sản xuất 100 sản phẩm.
2. **Thủ kho** kiểm tra tồn và báo thiếu 50 kg. Khi nhận thêm 50 kg, Thủ kho lập và xác nhận phiếu nhập, sau đó xuất 200 kg cho kế hoạch.
3. **Kế toán** kiểm tra đơn giá chung của vật tư A và tập hợp chi phí nhân công và chi phí sản xuất chung.
4. **Quản lý** ghi nhận sản lượng thực tế và chuyển kế hoạch sang trạng thái hoàn thành. Nếu mới làm được 98 sản phẩm, ghi 98 và chọn Đang thực hiện. Khi đạt đủ 100, chọn Hoàn thành.
5. Hệ thống tự ghi nhận 100 thành phẩm vào tồn SPSX. **Thủ kho** có thể xem phiếu tự động trong Quản lý nhập kho. **Kế toán** tính giá thành trên sản lượng thực tế và kiểm tra điều kiện chốt kỳ.
6. **Quản lý** xem báo cáo tổng hợp, đối chiếu sản lượng thực tế với mục tiêu 100 sản phẩm và xem chi phí phát sinh.

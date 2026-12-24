# Vai trò và nhiệm vụ của từng tác nhân trong PCMS v8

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
| Báo cáo tổng hợp | Xem kết quả sản xuất và chi phí để đối chiếu với kế hoạch. |

**Giới hạn.** Quản lý không thể giảm sản lượng xuống thấp hơn lượng thành phẩm đã nhập kho. Việc xác nhận phiếu kho thuộc Thủ kho. Việc ghi chi phí và chốt kỳ thuộc Kế toán.

## 2. Thủ kho

| Màn hình | Nhiệm vụ |
|---|---|
| Quản lý nhập kho | Lập phiếu nhập vật tư mua về hoặc thành phẩm sản xuất xong. Xác nhận phiếu để tăng tồn kho. |
| Quản lý xuất kho | Lập phiếu xuất vật tư theo kế hoạch sản xuất hoặc xuất thành phẩm. Kiểm tra đủ tồn trước khi xác nhận. |
| Quản lý tồn kho | Tra cứu số lượng còn lại của vật tư và thành phẩm để kiểm tra khả năng đáp ứng nhu cầu xuất kho. |
| Kiểm kê kho | Nhập số đếm thực tế, đối chiếu với tồn sổ và xác nhận phiếu để điều chỉnh chênh lệch. |

**Khi hết nguyên vật liệu**, Thủ kho vào **Quản lý nhập kho → Lập phiếu nhập**, chọn vật tư đã nhận, nhập số lượng và đơn giá, lưu rồi xác nhận phiếu. Phiếu chờ xác nhận chưa làm tăng tồn kho. Nếu lập sai, Thủ kho có thể hủy phiếu đang chờ và lập lại.

**Khi nhập thành phẩm**, Thủ kho chọn đúng kế hoạch đã hoàn thành. Tổng lượng nhập theo kế hoạch không được vượt sản lượng thực tế do Quản lý ghi nhận.

## 3. Kế toán

| Màn hình | Nhiệm vụ |
|---|---|
| Chi phí nguyên vật liệu | Ghi nhận chi phí từ phiếu xuất đã xác nhận. Vật tư, số lượng và đơn giá phải khớp với dòng xuất kho. |
| Chi phí nhân công | Ghi nhận bộ phận, khối lượng công việc và đơn giá nhân công cho kế hoạch. |
| Chi phí sản xuất chung | Ghi chi phí trực tiếp cho một kế hoạch hoặc chọn tiêu thức phân bổ chi phí chung trong kỳ. |
| Tính giá thành & báo cáo | Tính tổng chi phí và giá thành đơn vị, xem báo cáo và chốt kỳ khi đủ điều kiện. |

Kế toán có thể thêm, sửa hoặc xóa khoản chi phí trong kỳ còn mở. Để tính giá thành, kế hoạch phải hoàn thành và có đủ ba nhóm chi phí ở trên.

**Trước khi chốt kỳ**, Kế toán cần kiểm tra cả ba điều kiện sau.

- Kỳ có ít nhất một kế hoạch sản xuất.
- Tất cả kế hoạch trong kỳ đã hoàn thành và đã được tính giá thành.
- Không còn phiếu kho chờ xác nhận gắn với các kế hoạch trong kỳ.

## 4. Ví dụ phối hợp khi sản xuất 100 sản phẩm

Giả sử mỗi sản phẩm cần 2 kg vật tư A. Kho hiện có 150 kg, trong khi kế hoạch cần 200 kg.

1. **Quản lý** khai báo định mức 2 kg mỗi sản phẩm và lập kế hoạch sản xuất 100 sản phẩm.
2. **Thủ kho** kiểm tra tồn và báo thiếu 50 kg. Khi nhận thêm 50 kg, Thủ kho lập và xác nhận phiếu nhập, sau đó xuất 200 kg cho kế hoạch.
3. **Kế toán** căn cứ vào phiếu xuất đã xác nhận để ghi nhận chi phí vật tư, đồng thời tập hợp chi phí nhân công và chi phí sản xuất chung.
4. **Quản lý** ghi nhận sản lượng thực tế và chuyển kế hoạch sang trạng thái hoàn thành. Nếu thực tế chỉ làm được 98 sản phẩm, Quản lý ghi 98.
5. **Thủ kho** nhập tối đa 98 thành phẩm cho kế hoạch này. **Kế toán** tính giá thành trên sản lượng thực tế và kiểm tra điều kiện chốt kỳ.
6. **Quản lý** xem báo cáo tổng hợp, đối chiếu sản lượng thực tế với mục tiêu 100 sản phẩm và xem chi phí phát sinh.

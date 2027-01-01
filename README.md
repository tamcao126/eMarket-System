# eMarket-System


Hệ thống Quản lý Chuỗi Siêu thị **eMarket** (kiến trúc 3 tầng `Boundary -> Control -> DAO -> eMarketDB`, gồm 4 module)

## 1. Cách dựng Cơ sở dữ liệu (MySQL)
Mở MySQL Workbench (hoặc CLI), chạy lần lượt **đúng thứ tự** 2 file SQL trong thư mục `database/`:
1. `database/01_eMarketDB_Schema.sql` — Tạo CSDL `eMarketDB` (17 bảng + ràng buộc khóa chính/khóa ngoại/UNIQUE/CHECK).
2. `database/02_eMarketDB_SeedData.sql` — Nạp dữ liệu mẫu dùng chung (3 chi nhánh `ST01`–`ST03`, nhà cung cấp, sản phẩm, đơn hàng và tài khoản mẫu).

> **Lưu ý:** Không tự ý sửa tên bảng, tên cột hay 17 Entity Class khi chưa thống nhất với cả nhóm.

## 2. Cài đặt & chạy thử kết nối
Tại thư mục gốc dự án, chạy lần lượt:
```cmd
npm install
copy .env.example .env
```
Mở file `.env` vừa tạo, điền đúng thông số MySQL cục bộ (`DB_HOST`, `DB_PORT`, `DB_NAME=eMarketDB`, `DB_USER`, `DB_PASSWORD`). Sau đó kiểm tra kết nối bằng hàm `testConnection()`:
```cmd
node -e "require('dotenv').config(); require('./src/common/config/DBConnection').testConnection().then(ok => console.log('DB OK:', ok)).catch(err => console.error(err.message))"
```
Kết quả in ra `DB OK: true` nghĩa là đã kết nối thành công tới `eMarketDB`.

## 3. Tài khoản & dữ liệu test mẫu
Toàn bộ tài khoản mẫu được seed sẵn trong `database/02_eMarketDB_SeedData.sql` (mật khẩu mặc định theo file SQL của nhóm là **`123456`**):

| Mã tài khoản | Vai trò | Số điện thoại | Mục đích kiểm thử |
| :--- | :--- | :--- | :--- |
| `KH001` | Khách hàng VIP | `0901234567` | Đã có thẻ thân thiết `LYL001`, hưởng giá `CustomPrice` |
| `KH002` | Khách hàng Thường | `0902345678` | Có đơn hoàn tất `< 100.000đ` (test chặn lập thẻ) |
| `KH003` | Khách hàng Thường | `0903456789` | Có đơn hoàn tất `>= 100.000đ`, chưa có thẻ (test cấp thẻ) |
| `NV001` | Nhân viên `ST01` | `0911000001` | Xử lý đơn hàng chi nhánh Hà Đông |
| `NV002` | Nhân viên `ST02` | `0911000002` | Xử lý đơn hàng chi nhánh Cầu Giấy |
| `QL001` | Quản lý chuỗi | `0988000001` | Quản lý danh mục, khách hàng và báo cáo thống kê |

## 4. Quy ước Git & Pull Request
1. **Đồng bộ nền trước khi làm:**
   ```cmd
   git checkout dev
   git pull origin dev
   ```
2. **Tạo nhánh riêng cho từng module:**
   ```cmd
   git checkout -b feature/<ten>-<module>
   ```
   *(Ví dụ: `feature/phat-sales`, `feature/dang-customer`, `feature/nhat-catalog`, `feature/son-report`)*
3. **Tự Unit Test trước khi ghép:** Từng thành viên kiểm thử sạch các luồng hợp lệ và luồng báo lỗi trên module của mình, sau đó đẩy nhánh lên GitHub và mở **Pull Request vào nhánh `dev`** (tuyệt đối không merge trực tiếp vào `main`).
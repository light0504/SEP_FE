# Fbus Admin Web

Web điều hành xe đưa đón dành cho tài khoản `ADMIN`. Ứng dụng dùng React 19, TypeScript và Vite 8; các thao tác quản trị gọi Fbus API. Để chạy trọn hệ thống, xem [README gốc](../README.md).

## Chạy local

Khuyến nghị Node.js 22.13+ trong nhánh 22.x để đồng nhất với hai app Expo. Chạy từ thư mục này:

~~~powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
~~~

Để dùng backend local, sửa `.env`:

~~~dotenv
VITE_API_BASE_URL=http://localhost:8081/api
~~~

Sau khi backend chạy, thực hiện `npm run dev` và mở URL Vite in ra (thường là `http://localhost:5173`). Đăng nhập bằng tài khoản có role `ADMIN`. Với backend dev local, xem tài khoản mẫu trong README backend.

| Biến | Công dụng |
| --- | --- |
| `VITE_API_BASE_URL` | URL gốc của API, gồm `/api`. Nếu bỏ trống, mã dùng API Render mặc định; mẫu `.env.example` cũng trỏ Render. |
| `VITE_GOOGLE_CLIENT_ID` | Client ID công khai cho Google Sign-In web. Google yêu cầu cấu hình origin OAuth và backend tương thích; dùng đăng nhập tài khoản/mật khẩu nếu chưa thiết lập. |

Khởi động lại Vite sau khi sửa biến. Các biến `VITE_*` có thể đọc từ trình duyệt; không đặt client secret, token hoặc mật khẩu trong đó.

## Chức năng

- **Vận hành:** Quản lý điểm dừng, thứ tự điểm trên tuyến, phương tiện và tài xế; quản lý học kỳ và lịch chuyến.
- **Lịch chuyến:** Tạo chuyến cho nhiều ngày hoặc theo lịch lặp; xem lịch tuần, chi tiết slot, trạng thái chuyến, số đặt chỗ và nhu cầu từ wishlist. Nhu cầu là dữ liệu tham khảo, không tự giữ ghế. Tạm dừng quy tắc lặp chỉ ngừng sinh chuyến mới, không hủy chuyến đã tạo.
- **Đặt chỗ ưu tiên:** Quản lý nhóm ưu tiên và thiết lập thời điểm mở đặt chỗ theo nhóm. Kiểm tra giờ theo múi giờ Việt Nam và dùng backend tương thích.
- **Người dùng:** Quản lý tài khoản, phân quyền và danh sách email được phép. Nhập danh sách email không đồng nghĩa với tạo tài khoản hoặc mật khẩu.
- **Báo cáo và thống kê:** Tiếp nhận báo cáo từ tài xế, cập nhật trạng thái/kết quả xử lý và xem thống kê theo dữ liệu backend.

Khi tạo chuyến, chọn đúng tài khoản tài xế thay vì chỉ nhập tên để app Driver thấy phân công. Sửa thông tin mặc định của xe không cập nhật chuyến đã tạo. Sau thao tác khác phía hoặc khi cần dữ liệu mới, dùng chức năng tải lại trên màn hình liên quan.

## Build và triển khai

| Lệnh | Công dụng |
| --- | --- |
| `npm run dev` | Chạy Vite dev server. |
| `npm run build` | Kiểm tra TypeScript và tạo thư mục `dist/`. |
| `npm run preview` | Xem thử bản build local sau khi build; không thay cho máy chủ production. |

Trên Vercel, chọn thư mục dự án `SEP_FA26SE310_Web`, build bằng `npm run build` và xuất `dist`. [vercel.json](vercel.json) cấu hình rewrite cho SPA. Đặt biến môi trường trên Vercel trước khi build, rồi thêm origin web vào danh sách CORS của backend.

## Vị trí mã nguồn

- [src/App.tsx](src/App.tsx): điều hướng và phiên quản trị.
- [src/pages/](src/pages/): màn hình nghiệp vụ.
- [src/components/](src/components/): form tạo chuyến, lịch tuần và thành phần dùng chung.
- [src/services/](src/services/): gọi API, xác thực, làm mới phiên và báo cáo.
- [docs/api/admin-users.md](docs/api/admin-users.md): ghi chú API người dùng; hợp đồng đầy đủ là `docs/API.md` trong checkout backend. [Tài liệu cơ sở dữ liệu](docs/database/README.md) chỉ để tham khảo; Flyway trong backend quản lý schema đang chạy.

Nếu web trả 401/403, kiểm tra phiên và quyền trên đúng backend. Nếu một thao tác trả 500, ghi lại thời điểm, endpoint và trạng thái để đối chiếu log backend; không đưa token hay dữ liệu cá nhân vào báo cáo lỗi.

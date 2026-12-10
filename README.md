# Fbus Frontend

Fbus là hệ thống đặt chỗ và vận hành xe đưa đón. Repo này chứa ba frontend dùng chung API: web quản trị, ứng dụng hành khách và ứng dụng tài xế. Backend và cơ sở dữ liệu không nằm trong repo này.

| Dự án | Đối tượng | Chạy trong thư mục dự án | Cổng dev |
| --- | --- | --- | --- |
| [Fbus Admin Web](SEP_FA26SE310_Web/README.md) | Quản trị viên (`ADMIN`) | `npm run dev` | 5173 (mặc định) |
| [Fbus Passenger](SEP_FA26SE310_Mobile/README.md) | Sinh viên, giảng viên (`STUDENT`, `LECTURER`) | `npm start` | 8082 |
| [Fbus Driver](SEP_FA26SE310_Driver/README.md) | Tài xế (`DRIVER`) | `npm start` | 8083 |

## Bắt đầu

Dùng Node.js **22.13 trở lên trong nhánh 22.x** và npm để chạy cả ba ứng dụng. Mỗi dự án có `package-lock.json` riêng; chạy `npm ci` trong từng thư mục, không chạy ở thư mục gốc.

**1. Chọn API trước khi khởi động frontend.**

- **Backend local:** Mở checkout backend riêng. Nếu bố trí thư mục là `SEP_FE` và `Temp_BE` cùng cấp, từ gốc frontend có thể chạy các lệnh dưới đây trong một terminal riêng. Backend local dùng Java 21, Maven 3.9+ (hoặc bộ công cụ portable của checkout) và API cổng 8081.

  ~~~powershell
  Set-Location ..\Temp_BE\SEP_FA26SE310_BE
  .\run.ps1 -Build
  ~~~

- **Backend từ xa:** Dùng URL API của môi trường được cấp, gồm hậu tố `/api`. `.env.example` trong các ứng dụng hiện trỏ đến Render; để trống biến URL cũng dùng URL Render được khai báo trong mã. Không mặc định môi trường từ xa và local có chung dữ liệu hoặc tài khoản.

**2. Tạo hoặc kiểm tra `.env` của từng ứng dụng.**

Sao chép `.env.example` thành `.env` nếu chưa có, rồi sửa URL theo môi trường. Với backend local:

| Dự án | Cấu hình local |
| --- | --- |
| Web | `VITE_API_BASE_URL=http://localhost:8081/api` |
| Passenger và Driver | `EXPO_PUBLIC_API_BASE_URL=local` |

Hai app Expo dùng host Expo để tìm backend cổng 8081 khi đặt `local`. Nếu điện thoại không nhận đúng host, đặt URL LAN rõ ràng, ví dụ `http://192.168.1.10:8081/api` (thay IP bằng IP máy chạy backend). Điện thoại và máy tính cần cùng mạng, cổng backend và Metro phải truy cập được. Khởi động lại Vite/Expo sau khi đổi `.env`. Không đưa secret vào các biến `VITE_*` hoặc `EXPO_PUBLIC_*`: chúng xuất hiện trong bản frontend.

**3. Chạy ứng dụng cần dùng.**

Mỗi khối chạy trong một terminal riêng, bắt đầu từ gốc repo:

~~~powershell
Set-Location .\SEP_FA26SE310_Web
npm ci
npm run dev
~~~

~~~powershell
Set-Location .\SEP_FA26SE310_Mobile
npm ci
npm start
~~~

~~~powershell
Set-Location .\SEP_FA26SE310_Driver
npm ci
npm start
~~~

Trong PowerShell nếu gặp lỗi chính sách thực thi `npm.ps1`, dùng `npm.cmd` thay `npm`. Để thử local, dùng tài khoản đúng vai trò do profile `dev` của backend cấp; xem bảng tài khoản mẫu trong README backend. Không bật profile `dev` hoặc dùng tài khoản mẫu trên môi trường công khai.

## Kiểm tra luồng từ đầu đến cuối

1. **Admin Web:** Tạo điểm dừng, tuyến, xe và chuyến; liên kết tài khoản tài xế với chuyến.
2. **Passenger:** Đăng nhập bằng tài khoản hành khách, tìm chuyến đúng ngày/chặng, đặt ghế và mở vé QR.
3. **Driver:** Đăng nhập bằng tài khoản được phân công, mở chuyến, ghi nhận đã đến bến và thử check-in vé QR trên thiết bị có camera.

Dùng dữ liệu kiểm thử và cùng một backend cho cả ba bước. Kiểm tra mã: `npm run build` trong Web; `npm run typecheck` riêng trong Passenger và Driver.

## Xử lý lỗi thường gặp

- **Không kết nối được API:** Kiểm tra tiến trình backend, URL có đúng `/api` và điện thoại có vào được IP LAN của backend hay không. Trên thiết bị thật, `localhost` là chính điện thoại.
- **Web báo CORS:** Kiểm tra origin thực tế Vite in ra và cấu hình `ALLOWED_ORIGINS` của backend. Cổng Expo không phải cổng API.
- **Đăng nhập được nhưng không thấy chuyến:** Kiểm tra vai trò, kỳ/ngày, API đang dùng và ID tài khoản tài xế trên chuyến. Tên nhập thủ công không bảo đảm có phân công.
- **API trả HTTP 500:** Kiểm tra log backend tại thời điểm lỗi; không suy ra nguyên nhân chỉ từ thông báo chung trên frontend.

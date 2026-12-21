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

## GPS theo chuyến

`SEP_FA26SE310_GPS` là app gửi vị trí độc lập. App tài xế chỉ mở app GPS bằng mã kết nối, không thu thập vị trí. Web admin có mục **Theo dõi xe** và cấu hình đường đi; hành khách xem vị trí/ETA trong chi tiết chỗ đã đặt. Dịch vụ tracking riêng ở `E:\SeatChain-Tracking`; cần chạy cả tracking và BE capstone đã áp dụng V10. Xem README của app GPS để cấu hình và kiểm thử trên điện thoại. Bản đồ chỉ tải khi mở trang theo dõi.

### Luồng GPS hoàn thiện

Tài xế START chuyến → lấy mã/QR trong **GPS chuyến xe** → FBus GPS kết nối không đăng nhập và bật vị trí nền → web/hành khách nhận vị trí và ETA. Web có **Vị trí xe**, **Đường đi của tuyến**, **Lịch sử hành trình**. Hành khách xem bản đồ trong chi tiết đặt chỗ; bản cũ chưa có WebView vẫn có nút mở bản đồ ngoài.

Admin có thể vẽ lại tuyến, nhập tọa độ/GeoJSON LineString, chọn bến ngay trên đường đi, điều chỉnh vận tốc dự phòng. Sửa đường đi không thay snapshot của phiên GPS đang chạy. Vị trí cũ bị làm mờ và ETA được ẩn khi mất tín hiệu; lịch sử có đánh dấu khoảng thiếu GPS.

BE chính bổ sung V10 (`trips.gps_closed_at`, `tracking_sessions.closed_at`) để xác định thời điểm dừng nhận GPS. Backend tracking bổ sung V2–V4 trong database riêng. Triển khai BE chính trước, tracking sau, rồi cập nhật web/apps. Việc kiểm thử/đóng gói không tự push Git hoặc deploy.

Trong **Đường đi của tuyến**, chọn **Vẽ đường** để bấm thêm tọa độ hoặc **Di chuyển bản đồ** để chỉ xem. Tuyến chưa có đường đi (`data: null`) vẫn vẽ được; nếu API lỗi, dùng **Tải lại đường đi** phía trên bản đồ. Thời gian dừng dự kiến đã bỏ: trạng thái xe theo thao tác tài xế, chỉ hiển thị ETA di chuyển khi xe đã khởi hành. Bản sửa này không thêm migration; cập nhật tracking, BE chính rồi FE để dùng đầy đủ.

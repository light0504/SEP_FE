# Fbus Mobile

React Native, Expo và TypeScript. Mobile kết nối backend Spring Boot tại `../../Temp_BE/SEP_FA26SE310_BE` để học sinh tìm chuyến và đặt chỗ.

## Chạy

Thư mục: `E:\SEP_FE\SEP_FA26SE310_Mobile`.

```powershell
npm ci
Copy-Item .env.example .env
# Sửa địa chỉ API trong .env
npm start
```

Node.js 22.13+. Mặc định API là `http://10.0.2.2:8081/api` trên Android emulator, `http://localhost:8081/api` trên nền tảng khác. Điện thoại thật phải đặt `EXPO_PUBLIC_API_BASE_URL=http://<IP-LAN-máy-tính>:8081/api` và dùng cùng mạng. Nếu cần, cho phép cổng 8081 trong Windows Firewall trên mạng riêng. Khởi động lại Expo sau khi sửa .env.

Máy hiện tại: API `http://192.168.1.83:8081/api`; Expo Go mở `exp://192.168.1.83:8082`. Cổng 8082 phục vụ app, cổng 8081 phục vụ backend. Sau khi đổi cấu hình, chạy lại Expo với `npx expo start --lan --port 8082 --clear`, đóng hẳn Expo Go rồi mở lại đường dẫn để nhận bản mới. Nếu máy tính đổi IP LAN, cập nhật `.env`. Kiểm tra đường kết nối trên trình duyệt điện thoại bằng `http://192.168.1.83:8081/api/health`.

Backend dev: `student` / `Student@12345`, `lecturer` / `Lecturer@12345`, `driver` / `Driver@12345`, `attendant` / `Attendant@12345`. Bấm đăng nhập bằng tài khoản/mật khẩu để dùng API thật. STUDENT và LECTURER dùng luồng đặt chỗ; DRIVER và BUS_ATTENDANT xem chuyến được phân công.

## Cấu trúc

- `src/screens/TripSearchScreen.tsx`: lọc và tìm chuyến.
- `src/screens/SeatBookingScreen.tsx`: ghế và xác nhận đặt chỗ.
- `src/screens/BookingsScreen.tsx`: lịch sử, hủy đặt chỗ.
- `src/services/studentTripService.ts`: tìm chuyến, ghế, tạo booking.
- `src/services/studentBookingService.ts`: lịch sử booking.
- `src/services/apiClient.ts`: URL cấu hình, bearer token, retry sau refresh.
- `src/components/CalendarDatePicker.tsx`: lịch dùng chung.
- `src/context/AppContext.tsx`: phiên đăng nhập và luồng demo.

Hợp đồng đang dùng: [Backend API](../../Temp_BE/SEP_FA26SE310_BE/docs/API.md). Các file trong `docs/api` ghi lại API Render cũ được giữ để tham khảo; trạng thái pending trong tài liệu lịch sử không áp dụng cho backend local mới.

## Wishlist

- Dùng tài khoản STUDENT hoặc LECTURER thật. Sau khi tìm chuyến, slot hết ghế hoặc không có chuyến đều có tùy chọn thêm wishlist tại chỗ. Nếu tìm tất cả slot mà không có kết quả, chọn slot muốn đi trước khi thêm.
- Wishlist lưu tuyến/chặng, ngày và slot; không giữ ghế. Nếu vẫn còn ghế hoặc đã có đặt chỗ trong tuyến/ngày/slot, backend từ chối đăng ký.
- Thêm và rút wishlist ngay tại kết quả tìm chuyến; Home → Wishlist cũng mở trang tìm chuyến, không dùng trang wishlist riêng. Sau khi đặt chỗ thành công cùng chặng/ngày/slot, wishlist chuyển sang Đã có chỗ.
- Chưa tự động chuyển wishlist thành booking hoặc gửi push khi admin thêm chuyến. Tìm lại chuyến để đặt ghế.

## Lịch dài hạn của giảng viên

Home → Lịch dài hạn (chỉ LECTURER) → Tạo lịch. Chọn tuyến, điểm đón/trả, khoảng ngày tối đa 90 ngày, các thứ lặp lại và slot, rồi xem trước và xác nhận. App tự chọn ghế còn trống ở chuyến phù hợp sớm nhất mỗi ngày; số ghế có thể khác nhau giữa các chuyến.

Ngày đã có chỗ tạo booking thật và xuất hiện ở Chỗ của tôi. Ngày chưa có chuyến hoặc hết ghế được ghi rõ, không hiển thị như đã đặt; dùng Đặt ngày còn thiếu sau khi admin bổ sung. Không có lịch chạy nền tự đặt chuyến chưa tồn tại. Có thể hủy các chỗ sắp tới chưa check-in của một lịch hoặc hủy riêng từng booking; đặt bổ sung không đặt lại booking người dùng đã hủy.

File chính: screens/BookingPlansScreen.tsx, components/BookingPlanForm.tsx, components/SlotWishlistActions.tsx, hooks/useWishlists.ts, types/scheduling.ts.

Khi giảng viên xem trước lịch, app hỏi có thêm wishlist cho các ngày chưa có chuyến hay không. Mặc định không chọn; kết quả mỗi ngày hiển thị wishlist đã thêm/đã rút hoặc lý do chưa thêm được. Tùy chọn không giữ ghế cho những ngày chưa có chuyến.


## Tài xế / Phụ xe (API thật)

Đăng nhập bằng tài khoản có role DRIVER hoặc BUS_ATTENDANT để vào Home nhân sự (khác nút tài xế demo). Home có chuyến phân công, hành khách, báo cáo và hồ sơ/dark mode. Chuyến xe có bộ lọc hôm nay, 30 ngày sắp tới và lịch sử 30 ngày. Admin phải gắn đúng tài khoản khi tạo chuyến.

- Tài xế: bắt đầu chuyến trong ngày, từ 30 phút trước giờ chạy; xác nhận đến từng điểm; hoàn thành tại điểm cuối. Cần xử lý hết người đón/trả ở điểm hiện tại trước khi chuyển điểm.
- Phụ xe: tìm theo tên/email/ghế/mã đặt chỗ, lọc điểm đón/trả và trạng thái; xác nhận lên/xuống xe ở đúng điểm. Vắng mặt có xác nhận và chỉ ghi nhận từ giờ đón, trả ghế thật. Tài xế được điểm danh thay nếu không có phụ xe gắn tài khoản.
- Báo cáo: trang riêng trong chi tiết chuyến, chọn loại/mức độ, vị trí và mô tả, gửi/lưu backend, xem lịch sử cùng kết quả xử lý của admin.
- Dữ liệu tải khi mở trang, kéo làm mới/Tải lại hoặc trở lại ứng dụng, không có realtime/push/GPS/QR. Không tự đưa khách wishlist vào ghế trả lại.

Các file chính: src/screens/CrewHomeScreen.tsx, CrewTripScreen.tsx, CrewReportsScreen.tsx, src/components/CrewPassengerList.tsx, src/hooks/useCrewData.ts và src/types/crew.ts. Backend tối thiểu migration V7.

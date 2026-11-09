# Fbus Mobile

React Native, Expo và TypeScript. Mobile kết nối backend Spring Boot tại `../../Temp_BE/SEP_FA26SE310_BE` để học sinh tìm chuyến và đặt chỗ.

## Chạy

Thư mục: `E:\SEP_FE\SEP_FA26SE310_Mobile`.

```powershell
npm ci
Copy-Item .env.example .env
npm start
```

Node.js 22.13+. Đặt `EXPO_PUBLIC_API_BASE_URL=local` để app tự dùng địa chỉ máy chạy Expo và cổng `8081/api`. Không cần sửa IP khi đổi mạng. Điện thoại và máy tính cần kết nối cùng mạng Wi-Fi hoặc điểm phát. Chạy `npx expo start --lan --port 8082 --clear` và quét mã QR mới sau khi đổi mạng. Nếu máy có nhiều card mạng, chọn địa chỉ Expo mà điện thoại truy cập được.

Chế độ local áp dụng khi chạy Expo qua LAN. Khi dùng tunnel hoặc backend ở máy khác, đặt `EXPO_PUBLIC_API_BASE_URL` thành URL API đầy đủ. Bản ứng dụng cài độc lập cũng cần URL API đầy đủ. Khởi động lại Expo sau khi đổi `.env`.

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

Đăng nhập bằng tài khoản có role DRIVER hoặc BUS_ATTENDANT để vào Home nhân sự (khác nút tài xế demo). Home có chuyến phân công, hành khách, Quét QR, Khách chưa lên xe, báo cáo và hồ sơ/dark mode. Chuyến xe có bộ lọc hôm nay, 30 ngày sắp tới và lịch sử 30 ngày. Admin phải gắn đúng tài khoản khi tạo chuyến.

- Tài xế xác nhận **Đã đến** điểm đầu trong ngày, từ 30 phút trước giờ chạy. Tại mỗi bến, xử lý khách đón/trả, chọn **Bắt đầu di chuyển** rồi xác nhận **Đã đến** bến kế tiếp. Tại bến cuối, xác nhận khách đã xuống xe rồi chọn **Kết thúc chuyến**.
- Phụ xe: tìm theo tên/email/ghế/mã đặt chỗ, lọc điểm đón/trả và trạng thái; xác nhận lên/xuống xe ở đúng điểm. Vắng mặt có xác nhận và chỉ ghi nhận từ giờ đón, trả ghế thật. Cả tài xế và phụ xe được phân công đều có quyền điểm danh.
- Báo cáo: trang riêng trong chi tiết chuyến, chọn loại/mức độ, vị trí và mô tả, gửi/lưu backend, xem lịch sử cùng kết quả xử lý của admin.
- Dữ liệu tải khi mở trang, kéo làm mới/Tải lại hoặc trở lại ứng dụng, không có realtime/push/GPS. Không tự đưa khách wishlist vào ghế trả lại.

Các file chính: src/screens/CrewHomeScreen.tsx, CrewTripScreen.tsx, CrewReportsScreen.tsx, src/components/CrewPassengerList.tsx, src/hooks/useCrewData.ts và src/types/crew.ts. Backend tối thiểu migration V7.


## QR check-in động

- Student/lecturer: Chỗ của tôi → Mở QR lên xe. QR tự đổi mỗi 30 giây, có đếm ngược, ẩn khi hết hạn hoặc ra nền. Mở QR trong ngày đi từ 30 phút trước giờ đón; đặt chỗ phải RESERVED, chuyến đang mở và xe chưa qua điểm đón.
- Màn hình QR dùng expo-screen-capture chặn chụp/quay màn hình trên hệ điều hành hỗ trợ. Không xuất/chia sẻ ảnh QR. Không thể ngăn người khác dùng thiết bị thứ hai chụp hoặc chuyển mã còn hạn; phụ xe vẫn cần đối chiếu hành khách.
- Tài xế/phụ xe được phân công: Home → Quét QR → chọn chuyến đang chạy → cho phép camera → đối chiếu tên/email/ghế → Xác nhận lên xe. Có thể mở Quét QR từ chi tiết chuyến hoặc tab Hành khách. QR hết hạn trong bước xác nhận cần quét lại.
- Camera chỉ hoạt động khi đang quét và app ở foreground. Có nút mở cài đặt nếu quyền đã bị từ chối. Sau mỗi lượt dùng Quét tiếp; quét lặp không tạo thêm lượt điểm danh.
- Home → Khách chưa lên xe → chọn chuyến để lọc các đặt chỗ RESERVED. Chọn Không lên xe tại đúng điểm đón, từ giờ đón dự kiến, rồi xác nhận. Backend ghi NO_SHOW, trả ghế trên chặng đó và lưu người thực hiện. Các đặt chỗ ở chặng khác của ghế vẫn được giữ.
- Backend tối thiểu V8. API xác minh chữ ký, thời hạn, phiên đăng nhập, chuyến, điểm đón và trạng thái booking. Trang QR kiểm tra trạng thái mỗi 5 giây, sau check-in/hủy sẽ ngừng hiển thị mã. Cần mạng để sinh mã và check-in.

Thư viện: expo-camera và expo-screen-capture theo Expo SDK 57; react-native-svg và react-native-qrcode-svg. Đã cấu hình camera permission trong app.json, không yêu cầu microphone. Reload Expo Go sau khi cài dependency; native build riêng cần build lại để nhận quyền camera mới.


## Giờ mở đặt chỗ

Kết quả tìm chuyến hiển thị Mở đặt theo nhóm email do admin cấu hình trên từng chuyến. Trước giờ đó không chọn/đặt ghế được, kể cả gọi trực tiếp API; tới giờ trang tự đọc lại quyền. Ba nhóm: STAFF (giảng viên/nhân viên ưu tiên), STUDENT (sinh viên ưu tiên), REGULAR (còn lại). Danh sách ưu tiên theo email do admin thêm thủ công/Excel; role không tự cấp mức ưu tiên. Quyền được đọc từ backend, không lưu trong JWT.

Giảng viên đặt lịch dài hạn theo kỳ được đặt hàng loạt trước các mốc mở như tính năng trước đây; tạo/xem trước/đặt bổ sung lịch đều giữ ngoại lệ này. Giảng viên đặt riêng từng chuyến vẫn theo giờ mở nhóm. Các kiểm tra sức chứa, chặng, chuyến tương lai và phạm vi tối đa 90 ngày không đổi. Cần backend V9, không ảnh hưởng đặt chỗ/QR đã có.

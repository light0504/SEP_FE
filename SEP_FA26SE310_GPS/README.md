# FBus GPS

App Expo độc lập, chỉ gửi vị trí chuyến xe. Package Android/iOS `vn.fbus.gps`, scheme `fbus-gps`. Không thêm module vị trí vào app tài xế và không dùng Google client ID riêng.

## Cấu hình

```sh
npm ci
```

Sao chép `.env.example` thành `.env`:

```env
EXPO_PUBLIC_API_BASE_URL=local
EXPO_PUBLIC_TRACKING_BASE_URL=local
```

`local` dùng IP máy chạy Expo, BE capstone cổng 8080 và tracking cổng 8090. Nếu máy bạn chạy BE cổng khác, đặt URL đầy đủ, ví dụ `http://192.168.1.83:8080/api`. Điện thoại phải truy cập được cả hai cổng. Production dùng URL HTTPS đầy đủ; không đặt `TRACKING_INTERNAL_KEY` trên app.

## Sử dụng

1. Trong app tài xế, START chuyến và chọn menu **GPS chuyến xe → Mở FBus GPS**. Nếu chưa mở được, mở app GPS riêng rồi dán mã kết nối. Mã dùng một lần trong 120 giây.
2. Bấm **Kết nối**, rồi **Bắt đầu gửi GPS**, cấp quyền vị trí nền.
3. Quay về app tài xế. App GPS gửi theo cập nhật vị trí khoảng 10 giây, có thông báo dịch vụ trên Android. Tần suất thực tế do hệ điều hành quyết định.
4. Mất mạng: lưu SQLite, gửi lại theo lô 100 khi có cập nhật GPS/mở lại app. Tối đa 8.640 mẫu; loại mẫu quá 23 giờ. Token lưu SecureStore.
5. **Dừng GPS** ngừng thu thập ngay cả khi mất mạng; yêu cầu đóng phiên được gửi lại khi có mạng. Chuyến kết thúc/hủy, đổi thiết bị hoặc token hết hạn sẽ tự dừng khi xác thực tiếp theo.

## Build

Theo dõi vị trí nền cần development build hoặc APK/IPA riêng; Expo Go không đủ cho kiểm thử nền. Không cần mở Android Studio để sửa JS. Chạy `npx expo start --dev-client --port 8084` sau khi đã có development build. Với EAS, liên kết project mới bằng `npx eas-cli init`, rồi `npx eas-cli build -p android --profile preview`. Cấu hình project EAS của GPS độc lập với app tài xế.

Build mới cần thiết cho app GPS mới. Driver chỉ thêm liên kết; bản driver đã cài phải được cập nhật để thấy mục GPS. Không cần đổi chứng chỉ ký hoặc Google OAuth của driver.

## Kiểm tra

`npm run typecheck`. Trước khi sử dụng thực tế, kiểm tra trên máy thật: màn hình tắt, chạy nền, mất/có mạng, quyền bị thu hồi, chế độ tiết kiệm pin, đổi chuyến, hủy/kết thúc chuyến và buộc dừng app. Hệ điều hành có thể dừng app; người dùng buộc dừng ứng dụng thì không bảo đảm tự khởi động lại.

## Khôi phục, gửi bù và QR

Có thể mở app bằng liên kết từ tài xế, quét QR trên máy tài xế hoặc dán mã; không có bước đăng nhập. Mã hết hạn sau 120 giây. Khi bỏ trống URL môi trường, app dùng BE production và `https://seatchain-tracking.onrender.com`; muốn chạy local phải đặt hai biến thành `local` hoặc URL local đầy đủ.

Token được lưu với quyền đọc sau lần mở khóa đầu tiên để tiếp tục gửi khi màn hình khóa trên iOS. Mẫu GPS được chọn tối đa một mẫu mỗi 10 giây ở cả Android và iOS, không chỉ giới hạn request mạng. Hàng đợi chỉ xóa ID đã được máy chủ xác nhận. Khi có dữ liệu cũ, mỗi lô luôn kèm vị trí mới nhất để bản đồ không chờ gửi hết lịch sử. Lỗi mạng giãn lần thử lại 10/20/40/60 giây.

App giữ lựa chọn đã bật GPS: khi mở lại app, khôi phục gửi nếu phiên còn hiệu lực và quyền đã được cấp; không tự yêu cầu quyền hoặc bật GPS trước lần đồng ý đầu tiên. Thu hồi quyền, tắt GPS hệ thống, chế độ tiết kiệm pin hoặc buộc dừng ứng dụng vẫn có thể ngắt cập nhật. Khi chuyến kết thúc/hủy/ngắt thiết bị, app dừng khi lần kiểm tra tiếp theo xác nhận phiên không còn hợp lệ. Khi hoàn toàn mất mạng, không thể biết ngay trạng thái chuyến ở máy chủ.

Cần build mới cho app GPS (camera/vị trí nền) và app hành khách (WebView); app tài xế chỉ thay JS nếu bản đang cài đã hỗ trợ cập nhật JS phù hợp. Các bộ test không thay cho kiểm thử thực địa: khóa màn hình 15 phút, mất mạng rồi nối lại, đổi thiết bị, kết thúc/hủy chuyến, thu hồi quyền và mở lại sau khi bị hệ điều hành dừng.

Chạy `npm test` để kiểm tra mã QR, phản hồi phiên, lệch giờ, hàng đợi, ACK, lấy mẫu và retry độc lập với thiết bị.

## Đồng bộ cuối chuyến

Cần BE chính V10 và tracking V2–V4. Khi dừng GPS, app lưu ý định dừng trong SQLite và ngừng dịch vụ vị trí trước khi gọi mạng. Hàng đợi còn lại được giữ để gửi bù; khi máy chủ xác nhận chuyến đã kết thúc, app cũng ngừng lấy tọa độ. Máy chủ chỉ nhận mẫu đến thời điểm đóng chuyến/ngắt phiên; không phát lại thành vị trí live. Token còn hạn tối đa 24 giờ; đổi thiết bị sẽ vô hiệu token cũ.

Mỗi lần đồng bộ cuối chuyến thử thêm tối đa bốn lô, giới hạn thời gian chạy nền. Với hàng đợi lớn, giữ app mở hoặc mở lại khi có mạng để tiếp tục. Không tự xóa hàng đợi trước ACK; mẫu quá 23 giờ hoặc token hết hạn không thể gửi bù. Điện thoại mất mạng không thể biết ngay chuyến đã kết thúc trên máy chủ.

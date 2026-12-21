# FBus GPS

Ứng dụng Android chạy cùng FBus Driver. Kết nối trực tiếp thông qua Android ContentProvider và xác thực chữ ký SHA-256 của hai ứng dụng. Mã kích hoạt chuyến được truyền nội bộ trên cùng điện thoại, không hiển thị mã hoặc QR kết nối.

1. Cài cả hai APK release đã ký bằng khóa hiện tại. Tại trang chủ FBus Driver, chọn **Kết nối FBus GPS** một lần, cấp quyền vị trí chính xác và vị trí nền trong GPS.
2. Khi tài xế xác nhận bắt đầu chuyến, Driver lấy mã kích hoạt chuyến từ BE, chuyển cho GPS và mở GPS tự động. GPS xác thực, bật dịch vụ vị trí rồi trở lại Driver. Khi chưa có chuyến, GPS ở trạng thái chờ.
3. Khi kết thúc chuyến, Driver gửi lệnh dừng tại chỗ. GPS bỏ đăng ký tác vụ vị trí native ngay khi nhận lệnh, giữ hàng đợi đã ghi để gửi bù. BE tiếp tục kiểm tra thời điểm đóng chuyến và từ chối tọa độ phát sinh sau thời điểm đó. Nếu chuyến bị hủy từ xa, thiết bị nhận biết khi đồng bộ với server.

GPS định kỳ gửi tọa độ khoảng 10 giây, lưu SQLite (tối đa 8.640 mẫu, loại mẫu quá 23 giờ) và gửi lại khi có mạng. Mỗi lô tối đa 100 mẫu, chỉ xóa mẫu đã ACK. Token chuyến có hiệu lực tối đa 24 giờ. Hàng đợi lớn tiếp tục gửi khi mở lại GPS. Keychain lưu token chuyến. Nếu kết nối bị lỗi hoặc khóa ký thay đổi, dùng nút GPS ở trang chủ Driver để khôi phục. Hai fingerprint release nằm trong `plugins/native`; nếu xoay khóa, phải cập nhật fingerprint của ứng dụng đối tác trước khi build lại. Native bridge hiện dành cho Android; Expo Go và các bản APK cũ chưa có bridge.

## Cấu hình và build

`EXPO_PUBLIC_API_BASE_URL` mặc định là BE capstone production, `EXPO_PUBLIC_TRACKING_BASE_URL` mặc định là tracking production. Có thể đặt URL local đầy đủ hoặc `local` khi dùng Expo host. Không đặt khóa nội bộ BE trên điện thoại.

Chạy `npm ci`, `npx expo prebuild --platform android`, rồi build release với khóa đã lưu. Plugin `withCompanion` đăng ký provider và module native. Build lại cả Driver và GPS khi thay đổi bridge. Kiểm tra `npm run typecheck`, `npm test` và kiểm thử trực tiếp trên một điện thoại Android có hai app: ghép trước chuyến, khởi hành tự động, khách tự quét QR, kết thúc, tắt màn hình và mất mạng/gửi bù.

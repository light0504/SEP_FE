# Fbus Passenger

Ứng dụng React Native / Expo dành cho STUDENT và LECTURER. Tài xế sử dụng dự án SEP_FA26SE310_Driver riêng.

## Chạy

```powershell
npm ci
npm start
```

Expo dùng cổng 8082. EXPO_PUBLIC_API_BASE_URL=local tự nhận host Expo và backend cổng 8081 khi điện thoại cùng mạng LAN.

Các chức năng gồm tìm chuyến, chọn ghế theo chặng, đặt và hủy chỗ, wishlist theo ngày/slot, QR lên xe và hồ sơ. Giảng viên có thêm lịch đặt chỗ dài hạn.

QR của hành khách tự đổi sau 30 giây và được tài xế quét tại bến.

Tài khoản phát triển gồm student / Student@12345 và lecturer / Lecturer@12345. Google / FEID hiện dùng bản demo.

App từ chối tài khoản tài xế và quản trị viên. Dùng tài khoản và mật khẩu để truy cập dữ liệu thật.

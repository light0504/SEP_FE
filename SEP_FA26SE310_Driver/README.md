# Fbus Driver

Ứng dụng React Native / Expo cho tài xế. Chỉ tài khoản DRIVER được đăng nhập.

## Chạy

```powershell
npm ci
npm start
```

Expo dùng cổng 8083. Backend local dùng cổng 8081 và được nhận từ host Expo qua EXPO_PUBLIC_API_BASE_URL=local.

Tài khoản phát triển gồm driver / Driver@12345. Đăng nhập Google đang chờ tích hợp, dùng tài khoản và mật khẩu.

Home có lịch phân công, hành khách, quét QR, khách chưa lên xe, báo cáo và hồ sơ.

Luồng tài xế gồm Đã đến bến, điểm danh, Bắt đầu di chuyển, Đã đến bến kế tiếp và Kết thúc chuyến ở bến cuối.

Tài xế thực hiện check-in, check-out, xác nhận không lên xe và ghi nhận khách tại bến bằng MSSV.

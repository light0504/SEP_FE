# Fbus

| Project | Application | Roles | Expo port |
| --- | --- | --- | --- |
| SEP_FA26SE310_Web | Admin web | ADMIN | — |
| SEP_FA26SE310_Mobile | Fbus Passenger | STUDENT, LECTURER | 8082 |
| SEP_FA26SE310_Driver | Fbus Driver | DRIVER | 8083 |

## Chạy

Web dùng npm ci và npm run dev trong SEP_FA26SE310_Web. API mặc định ở http://localhost:8081/api.

Chạy mỗi app trong cửa sổ terminal riêng.

```powershell
cd E:\SEP_FE\SEP_FA26SE310_Mobile
npm ci
npm start
```

```powershell
cd E:\SEP_FE\SEP_FA26SE310_Driver
npm ci
npm start
```

Cả hai app dùng EXPO_PUBLIC_API_BASE_URL=local để nhận địa chỉ backend cổng 8081 từ host Expo. Điện thoại và máy tính cần cùng mạng LAN.

Fbus Passenger có tìm chuyến, đặt ghế, wishlist, QR và lịch dài hạn cho giảng viên. Fbus Driver có lịch phân công, tiến trình chuyến, quét QR, điểm danh, khách không lên xe, khách tại bến và báo cáo.

Tài khoản phát triển gồm admin / Admin@12345, student / Student@12345, lecturer / Lecturer@12345 và driver / Driver@12345.

Vai trò phụ xe đã ngừng sử dụng. Tài khoản, phân công và báo cáo cũ được lưu làm lịch sử, vai trò cũ bị từ chối khi đăng nhập và gọi API.

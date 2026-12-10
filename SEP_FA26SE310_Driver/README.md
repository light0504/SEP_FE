# Fbus Driver

Ứng dụng tài xế quản lý chuyến được phân công, điểm danh và báo cáo trong quá trình vận hành. Chỉ dùng tài khoản `DRIVER`. Sinh viên và giảng viên dùng [Fbus Passenger](../SEP_FA26SE310_Mobile/README.md). Xem [README gốc](../README.md) để chạy cùng web và backend.

React Native 0.88, Expo SDK 58, React 19 và TypeScript. Mã gói Android và bundle ID iOS: `vn.fbus.driver`.

## Chạy local

Dùng Node.js **22.13+ trong nhánh 22.x**. Chạy từ thư mục này:

~~~powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
~~~

Để dùng backend local, sửa `.env`:

~~~dotenv
EXPO_PUBLIC_API_BASE_URL=local
~~~

Khởi động backend trước, rồi chạy `npm start`. Metro chạy chế độ LAN trên cổng **8083**. Mở ứng dụng bằng thiết bị/emulator tương thích với Expo SDK hoặc development build. Để thử bằng mật khẩu, dùng tài khoản đúng vai trò do profile dev của backend local cấp.

| Biến | Công dụng |
| --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | `local` dùng host Expo và API cổng 8081. Có thể đặt URL đầy đủ, gồm `/api`. `.env.example` và giá trị mặc định trong mã trỏ Render. |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth web client ID công khai. |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google OAuth client ID cho iOS, dùng để cấu hình URL scheme khi build. |

Nếu chạy trên điện thoại, kết nối cùng Wi-Fi với máy dev. Nếu `local` không xác định đúng host, đặt URL LAN đầy đủ (ví dụ `http://192.168.1.10:8081/api` với IP thật của máy). Khởi động lại Expo sau khi đổi `.env`. Không đưa mật khẩu hoặc secret vào các biến `EXPO_PUBLIC_*`.

Google Sign-In native cần bản cài có module Google Sign-In, cấu hình OAuth và backend hỗ trợ; **không dùng Expo Go cho luồng Google native**. Khi chưa cấu hình, dùng đăng nhập tài khoản/mật khẩu. Sau khi đổi URL scheme hoặc cấu hình native, build và cài lại ứng dụng.

## Chức năng

- Xem chuyến được phân công, bến dừng, tiến trình, danh sách hành khách và lịch sử.
- Quét QR, ghi nhận lên/xuống xe và xác nhận khách không lên xe; có thể ghi nhận khách tại bến bằng MSSV.
- Gửi báo cáo sự cố, xem kết quả xử lý và gửi yêu cầu hủy khi chuyến còn đủ điều kiện.

Mở chuyến được phân công → xác nhận đã đến bến → điểm danh hành khách → bắt đầu di chuyển → xác nhận đến bến tiếp theo → kết thúc chuyến ở bến cuối. App cần quyền camera để quét QR. Nếu không thấy chuyến, kiểm tra ngày, môi trường API và ID tài khoản tài xế được gắn trên chuyến, không chỉ tên hiển thị.

## Kiểm tra và build

| Lệnh | Công dụng |
| --- | --- |
| `npm run android` | Khởi động Expo và mở Android trên thiết bị/emulator đã thiết lập. |
| `npm run ios` | Mở iOS Simulator; cần macOS và Xcode. |
| `npm run web` | Mở bản web để kiểm tra giao diện; không thay cho kiểm thử camera và đăng nhập native. |
| `npm run typecheck` | Kiểm tra TypeScript, không tạo bản build. |

[eas.json](eas.json) có profile `preview` tạo APK phân phối nội bộ. Khi đã có quyền EAS cho project và muốn tạo bản preview, chạy `eas build --platform android --profile preview` từ thư mục này với EAS CLI. Kiểm tra URL API và Google Client ID trong profile trước khi build; profile hiện dùng cấu hình API từ xa.

## Vị trí mã nguồn

- [App.tsx](App.tsx) và [src/navigation/](src/navigation/): điểm khởi động và điều hướng.
- [src/screens/](src/screens/) và [src/components/](src/components/): màn hình và thành phần giao diện.
- [src/hooks/](src/hooks/): tải dữ liệu cho chuyến, lịch sử và các luồng vận hành.
- [src/services/](src/services/): HTTP client, xác thực và lưu phiên.

# Fbus Passenger

Ứng dụng dành cho hành khách tìm chuyến xe đưa đón, đặt chỗ và xuất trình vé khi lên xe. Chỉ dùng tài khoản `STUDENT` và `LECTURER`. Tài xế dùng [Fbus Driver](../SEP_FA26SE310_Driver/README.md). Xem [README gốc](../README.md) để chạy cùng web và backend.

React Native 0.88, Expo SDK 58, React 19 và TypeScript. Mã gói Android và bundle ID iOS: `vn.fbus.passenger`.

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

Khởi động backend trước, rồi chạy `npm start`. Metro chạy chế độ LAN trên cổng **8082**. Mở ứng dụng bằng thiết bị/emulator tương thích với Expo SDK hoặc development build. Để thử bằng mật khẩu, dùng tài khoản đúng vai trò do profile dev của backend local cấp.

| Biến | Công dụng |
| --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | `local` dùng host Expo và API cổng 8081. Có thể đặt URL đầy đủ, gồm `/api`. `.env.example` và giá trị mặc định trong mã trỏ Render. |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth web client ID công khai. |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google OAuth client ID cho iOS, dùng để cấu hình URL scheme khi build. |

Nếu chạy trên điện thoại, kết nối cùng Wi-Fi với máy dev. Nếu `local` không xác định đúng host, đặt URL LAN đầy đủ (ví dụ `http://192.168.1.10:8081/api` với IP thật của máy). Khởi động lại Expo sau khi đổi `.env`. Không đưa mật khẩu hoặc secret vào các biến `EXPO_PUBLIC_*`.

Google Sign-In native cần bản cài có module Google Sign-In, cấu hình OAuth và backend hỗ trợ; **không dùng Expo Go cho luồng Google native**. Khi chưa cấu hình, dùng đăng nhập tài khoản/mật khẩu. Sau khi đổi URL scheme hoặc cấu hình native, build và cài lại ứng dụng.

## Chức năng

- Tìm chuyến theo ngày và chặng; xem ghế trống, đặt và hủy chỗ.
- Thêm wishlist theo ngày/slot khi chưa có chuyến phù hợp; wishlist không tự giữ ghế.
- Xem chuyến đã đặt, vé QR, lịch sử, thông báo và hồ sơ.
- Giảng viên có thêm lịch đặt chỗ dài hạn theo kỳ.

Đăng nhập → tìm chuyến → chọn chặng và ghế → xác nhận đặt chỗ → mở vé QR trong mục đặt chỗ. Dùng chuyến có dữ liệu kiểm thử; app Driver phải dùng cùng backend để xác nhận vé.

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
- [src/services/](src/services/): xác thực, phiên, tìm chuyến, đặt chỗ và hồ sơ.
- [docs/api/](docs/api/): ghi chú hợp đồng API hành khách; đối chiếu backend nếu có khác biệt.

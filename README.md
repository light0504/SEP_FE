# Fbus
| SEP_FA26SE310_Web | React, Vite, TypeScript | [Admin web](SEP_FA26SE310_Web/README.md) |
| SEP_FA26SE310_Mobile | React Native, Expo, TypeScript | [Mobile](SEP_FA26SE310_Mobile/README.md) |

## Khởi chạy

1. Trong `E:\SEP_FE\SEP_FA26SE310_Web`: `npm ci`, `npm run dev`. URL API mặc định `http://localhost:8081/api`.
2. Trong `E:\SEP_FE\SEP_FA26SE310_Mobile`: `npm ci`, sao chép `.env.example` thành `.env`, cấu hình địa chỉ API, `npm start`.

Tài khoản dev: admin / Admin@12345 trên web; student / Student@12345; driver / Driver@12345, attendant / Attendant@12345, lecturer / Lecturer@12345.
## Wishlist và lịch dài hạn

- Mobile: Wishlist theo ngày/slot khi toàn bộ chuyến phù hợp hết ghế; xem hoặc rút ở Home → Wishlist.
- Giảng viên: Home → Lịch dài hạn, chọn tuyến/chặng, khoảng ngày tối đa 90 ngày, thứ và slot; xem trước, đặt các ngày có ghế, đặt bổ sung hoặc hủy các chỗ sắp tới.
- Admin: lịch tuần theo ngày/slot hiển thị số chuyến, số người đã đặt và wishlist; bấm ô để xem chi tiết nhu cầu. Wishlist không tự giữ ghế; lịch dài hạn chỉ đặt trên chuyến đã được admin tạo.

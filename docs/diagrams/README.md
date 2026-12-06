# SeatChain — System Architecture

Ảnh chụp kiến trúc từ mã nguồn ngày **06/12/2026**. Phạm vi là ba frontend ở `E:\SEP_FE`, backend ở `E:\Temp_BE\SEP_FA26SE310_BE` và bộ mô phỏng ở `E:\Temp_BE\SeatChain_Simulation`.

## Tệp sơ đồ

- [system-architecture.drawio](system-architecture.drawio): 2 trang, mọi khối, chữ và đường nối là đối tượng Draw.io có thể chỉnh sửa.
- [System overview](system-overview.html): bản xem bằng trình duyệt của trang 1.
- [Backend modules](backend-modules.html): bản xem bằng trình duyệt của trang 2.

Mở tệp `.drawio` trong diagrams.net bằng **File → Open from → Device**. Hai trang dùng khổ `fit` 1600 × 1120, nội dung kỹ thuật cân bằng, nhãn tiếng Anh và bộ màu mặc định Diagram Design theo lựa chọn của người dùng. Bố cục trang tổng thể áp dụng cách chia lớp trong ảnh mẫu; phần chi tiết backend được tách sang trang 2 để giữ sơ đồ dễ đọc.

## Cách đọc kiến trúc

API Layer và Backend Service là hai phần của **cùng một ứng dụng Spring Boot**, không phải hai dịch vụ triển khai độc lập. Frontend gọi REST API; các lời gọi controller → service và các sự kiện Spring chạy trong tiến trình backend đó.

PostgreSQL và H2 là **hai lựa chọn cho cùng một datasource**. Compose cấu hình PostgreSQL 17 với volume; cấu hình local mặc định dùng H2 file. Các cổng 5173, 8082 và 8083 là cổng phát triển của frontend; API dùng 8081. Môi trường chạy trên sơ đồ là cấu hình Docker thực sự có trong mã nguồn.

Đường QR biểu diễn hành khách và tài xế quét mã trên màn hình của nhau; mỗi bên vẫn gửi yêu cầu xác thực về API. Mã QR được backend cấp và kiểm tra, đổi theo chu kỳ 30 giây. Đây không phải kết nối mạng trực tiếp giữa hai app.

Bộ mô phỏng CP-SAT chạy độc lập bằng Python và lưu job trong RAM. Mã nguồn hiện chưa kết nối nó với API hoặc database của hệ thống chính. Bộ xếp wishlist trong backend hiện là FIFO với kiểm tra điều kiện đặt chỗ, không phải solver CP-SAT của bộ mô phỏng.

Đăng nhập API đang dùng tài khoản / mật khẩu. Nút Google ở web / driver hiện là placeholder; ở app hành khách có nhánh demo. Vì vậy không vẽ Google OAuth thành một tích hợp ngoài đã hoạt động. Không đưa các tích hợp chỉ có trong kế hoạch hoặc ảnh mẫu như bản đồ GPS realtime, ESP32, Cloudinary, PayOS, Render hoặc Vercel vào kiến trúc triển khai này. Thông báo hiện dùng DB và polling, không vẽ thành WebSocket hay dịch vụ push.

## Đối chiếu mã nguồn

Đã quét 308 tệp mã nguồn / cấu hình: admin 80, hành khách 61, tài xế 41, backend 105, mô phỏng 21. Bao gồm 23 migration SQL / Java và các tệp test hiện có; không dùng `node_modules`, build output, dữ liệu runtime, `.env`, tài liệu kế hoạch hoặc ảnh để suy ra chức năng.

| Nội dung thể hiện | Mã nguồn đối chiếu |
|---|---|
| Ba frontend tách riêng | [package.json](../../SEP_FA26SE310_Web/package.json:1); [package.json](../../SEP_FA26SE310_Mobile/package.json:1); [package.json](../../SEP_FA26SE310_Driver/package.json:1) |
| Luồng thực của admin / hành khách / tài xế | [App.tsx](../../SEP_FA26SE310_Web/src/App.tsx:1); [AppNavigator.tsx](../../SEP_FA26SE310_Mobile/src/navigation/AppNavigator.tsx:1); [AppNavigator.tsx](../../SEP_FA26SE310_Driver/src/navigation/AppNavigator.tsx:1) |
| HTTP JSON, Bearer token và tự refresh khi 401 | [apiClient.ts](../../SEP_FA26SE310_Web/src/services/apiClient.ts:29); [apiClient.ts](../../SEP_FA26SE310_Mobile/src/services/apiClient.ts:59); [apiClient.ts](../../SEP_FA26SE310_Driver/src/services/apiClient.ts:59) |
| Spring Boot, Java, JDBC, Flyway, POI và hai driver database | [pom.xml](../../../Temp_BE/SEP_FA26SE310_BE/pom.xml:1); [FbusApplication.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/FbusApplication.java:11) |
| JWT, phân quyền, CORS và kiểm tra phiên / tài khoản từ DB | [SecurityConfig.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/config/SecurityConfig.java:13); [AuthFilter.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/auth/AuthFilter.java:33) |
| Tuyến, điểm dừng, chuyến, hủy chuyến và vòng đời hiệu lực | [TransportService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/transport/TransportService.java:1); [TransportLifecycleService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/transport/TransportLifecycleService.java:1) |
| Xe, học kỳ, lịch học và lịch lặp | [FleetService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/fleet/FleetService.java:1); [SemesterService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/semester/SemesterService.java:1); [AcademicCalendarService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/academic/AcademicCalendarService.java:1); [TripRecurrenceService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/recurrence/TripRecurrenceService.java:110) |
| Đặt ghế theo chặng, transaction / khóa hàng, idempotency | [BookingService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/booking/BookingService.java:30); [BookingRepository.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/booking/BookingRepository.java:1); [TransportRepository.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/transport/TransportRepository.java:67) |
| Lịch dài hạn và cửa sổ mở đặt chỗ theo ưu tiên | [BookingPlanService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/planning/BookingPlanService.java:1); [BookingOpeningService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/priority/BookingOpeningService.java:1) |
| Excel danh sách email / danh sách ưu tiên | [EmailWorkbook.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/access/EmailWorkbook.java:1); [PriorityWorkbook.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/priority/PriorityWorkbook.java:1) |
| Tiến trình chuyến, check-in, vắng mặt, khách vãng lai và sự cố | [CrewService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/crew/CrewService.java:1); [AdminReportController.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/crew/AdminReportController.java:1) |
| Tài xế quét QR hành khách; mã sống 30 giây | [BookingQrService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/booking/BookingQrService.java:23); [BookingQrScreen.tsx](../../SEP_FA26SE310_Mobile/src/screens/BookingQrScreen.tsx:1); [CrewQrScannerScreen.tsx](../../SEP_FA26SE310_Driver/src/screens/CrewQrScannerScreen.tsx:1) |
| Hành khách quét QR tài xế; mã sống 30 giây | [TripBoardingQrService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/booking/TripBoardingQrService.java:23); [CrewQrDisplayScreen.tsx](../../SEP_FA26SE310_Driver/src/screens/CrewQrDisplayScreen.tsx:1); [BookingDriverScannerScreen.tsx](../../SEP_FA26SE310_Mobile/src/screens/BookingDriverScannerScreen.tsx:1) |
| Wishlist tự xếp FIFO, sự kiện nội bộ sau commit, retry 30 giây | [WishlistAllocationService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/wishlist/WishlistAllocationService.java:48); [WishlistAllocationRunner.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/wishlist/WishlistAllocationRunner.java:14); [TransportService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/transport/TransportService.java:119) |
| Thống kê từ DB và lịch sử theo học kỳ | [StatisticsService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/statistics/StatisticsService.java:1); [UsageHistoryService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/history/UsageHistoryService.java:1); [reporting.ts](../../SEP_FA26SE310_Web/src/services/reporting.ts:15) |
| Thông báo lưu DB; client tải định kỳ 5 giây | [NotificationService.java](../../../Temp_BE/SEP_FA26SE310_BE/src/main/java/vn/fbus/notification/NotificationService.java:1); [useUnreadNotifications.ts](../../SEP_FA26SE310_Mobile/src/hooks/useUnreadNotifications.ts:26); [CancellationRequestAlerts.tsx](../../SEP_FA26SE310_Web/src/components/CancellationRequestAlerts.tsx:33) |
| PostgreSQL trong Compose; H2 file là cấu hình mặc định khi không ghi đè | [compose.yml](../../../Temp_BE/SEP_FA26SE310_BE/compose.yml:1); [application.yml](../../../Temp_BE/SEP_FA26SE310_BE/src/main/resources/application.yml:1) |
| Một ứng dụng backend trong container JRE; build bằng Maven | [Dockerfile](../../../Temp_BE/SEP_FA26SE310_BE/Dockerfile:1); [compose.yml](../../../Temp_BE/SEP_FA26SE310_BE/compose.yml:18) |
| Mô phỏng độc lập, server Python :8095, job trong RAM, CP-SAT | [server.py](../../../Temp_BE/SeatChain_Simulation/server.py:15); [server.py](../../../Temp_BE/SeatChain_Simulation/server.py:104); [optimizer.py](../../../Temp_BE/SeatChain_Simulation/simulation/optimizer.py:8); [priority.py](../../../Temp_BE/SeatChain_Simulation/simulation/priority.py:1) |

Các nhóm trên trang 2 tổng hợp đủ 17 package nghiệp vụ / hạ tầng dưới `vn.fbus`:

| Khối | Package |
|---|---|
| Identity & email access | `auth`, `access` |
| Resources & academic calendar | `transport`, `fleet`, `semester`, `academic`, `recurrence` |
| Reservations & lecturer plans | `booking`, `planning`, `priority` |
| Driver operations & incidents | `crew` |
| Wishlist allocation | `wishlist` |
| Statistics, history & notifications | `statistics`, `history`, `notification` |
| API entry / persistence plumbing | `config`, `common` |

Đây là cách gom package để trình bày kiến trúc. Khối persistence thể hiện cả repository và SQL nằm trực tiếp trong service, đúng cách dùng JdbcTemplate của dự án; không suy ra một tầng ORM/JPA hay cơ chế microservice.

## Kiểm tra đầu ra

- Hai HTML qua `self_check.py` và `verify_geometry.py` của Diagram Design, không có lỗi.
- XML Draw.io được giải mã bằng extractor của skill và render bằng mxGraph; bản native và HTML lấy từ cùng mô hình khối / đường nối. Trang 1 có 9 thành phần và 7 kết nối nghiệp vụ; trang 2 có 9 thành phần và 3 kết nối cấp nhóm. Vùng nhóm, tiêu đề và ký hiệu chú giải không tính thành thành phần hệ thống.
- Đã xem ảnh render native và HTML ở tỉ lệ 1:1: không còn chữ cắt / chồng chữ, nhãn rời đường nối, đường xuyên qua khối khác, đường chồng hoặc giao nhau, khoảng cách bất thường, cụm dồn cạnh khoảng trống lớn, nội dung tràn mép hay chữ khó đọc ở 100%. Lỗi nhãn Database gần đường JDBC trong bản theo mẫu đã được sửa trước khi lưu.
- Đã kiểm tra tọa độ, nội dung chữ, ID tham chiếu và giới hạn thành phần giữa XML với bản SVG. Đã đo giới hạn chữ bằng trình duyệt; bản HTML ở chiều rộng 390px dùng vùng cuộn riêng và không làm tràn trang.
- Bản render đã tải thành công Instrument Serif, Geist và Geist Mono. Khi mở offline hoặc trong Draw.io chưa có các font này, phần mềm có thể dùng font thay thế; các khối đã chừa khoảng đệm.

Tệp kiểm kê, script sinh sơ đồ, thư viện mxGraph và ảnh kiểm tra tạm nằm ngoài thư mục dự án. Không thay đổi mã ứng dụng, cấu hình chạy hay dữ liệu hệ thống cho tác vụ này.

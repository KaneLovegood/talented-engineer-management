# Hướng dẫn workflow và khoanh component

## Phạm vi thay đổi

- Các entry trong `APP_NAVIGATION_GUIDES` chưa có tour riêng nay có nhiều bước:
  mở đúng trang, hướng dẫn nghiệp vụ đã khai báo, thao tác có selector đã đối chiếu,
  hướng dẫn biểu mẫu và kiểm tra kết quả. Các tour chuyên biệt hiện có được giữ lại.
- Bổ sung selector theo accessible label cho tài khoản, khoa, người phụ trách,
  thư viện mẫu, lưu phân quyền và danh sách tờ trình phê duyệt.
- Trong mọi tour, nút **Hướng dẫn từng ô trên biểu mẫu** tạo các bước từ control thật:
  input, textarea, select, combobox, switch đang hiển thị và cho phép nhập.
  Ưu tiên modal đang mở. Đọc nhãn, yêu cầu bắt buộc và mô tả trợ giúp;
  không đọc giá trị người dùng nhập, không tự điền hoặc gửi dữ liệu.
- Mỗi control được gắn mã DOM riêng, nên hai ô cùng tên vẫn được khoanh riêng.
  Khi React thay thế control, tour không tự tìm một ô khác có nhãn tương tự.
- Chỉ tạo bước gửi/lưu khi biểu mẫu có một nút submit xác định duy nhất.
  Nút này chỉ được khoanh; người dùng tự xác nhận thao tác.
- Với biểu mẫu nhiều tab hoặc nhiều bước, mở phần tiếp theo rồi dùng lại nút
  hướng dẫn biểu mẫu. Các bước được chèn vào tour hiện tại, không mở tab mới.
- Không chụp ảnh component. Yêu cầu đã được xác nhận là khoanh/làm nổi bật component.

## Độ chính xác và giới hạn

- Tìm đúng component trong main hoặc modal, loại bỏ overlay trợ lý, hidden, inert;
  không chọn ngẫu nhiên nếu có nhiều nút cùng nhãn hoặc selector khớp nhiều mục.
- Bước ở route khác không khoanh nút trùng nhãn trên trang đang xem.
- Theo dõi thay đổi kích thước component, scroll, resize và DOM để đo lại khung.
- Phím mũi tên trong input/select/combobox/slider không làm nhảy bước tour.
- Nhãn **Kết thúc hướng dẫn** không khẳng định nghiệp vụ đã lưu/nộp thành công.

Đây là mở rộng phạm vi của tour và cơ chế hướng dẫn biểu mẫu, không phải bằng chứng
mọi nhánh nghiệp vụ đã được thực thi A–Z. Các bước mô tả chọn đối tượng hoặc quy trình
không có target duy nhất sẽ không vẽ spotlight. Control không có nhãn phù hợp sẽ bị bỏ qua.
Canvas tùy biến, trình soạn biểu mẫu, bảng phân quyền và thao tác theo từng hàng vẫn cần
tour riêng/selector riêng nếu muốn giải thích chi tiết từng nhánh nghiệp vụ.

## Kiểm chứng

Đã bổ sung test nguồn cho modal portal, control trùng nhãn, biểu mẫu thiếu nhãn,
không đọc giá trị, không tự submit và hướng dẫn nhiều bước cho mọi navigation entry.
Chưa chạy test/lint/typecheck/build theo PROJECT_MAP.
Không có frontend đang lắng nghe tại cổng 4000 khi kiểm tra; chưa kiểm chứng thực tế
desktop/tablet/mobile hoặc từng vai trò. Không khẳng định bao phủ 100% workflow.

Các tình huống cần xác minh khi chạy ứng dụng: tạo/sửa tài khoản và khoa trong modal;
khai báo thành tích; nộp/bổ sung hồ sơ; biểu mẫu tiêu chí nhiều bước; nhiều hàng cùng nút;
thiếu quyền; chuyển workspace tab; mobile 390px, tablet 768px và desktop.

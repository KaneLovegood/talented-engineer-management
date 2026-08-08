# Yêu cầu nghiệp vụ — chương trình và bộ tiêu chí theo khoa/ngành

**Trạng thái:** Đã xác nhận từ người hướng dẫn, 2026-08-02. Tài liệu này thay thế
các quy định cũ mâu thuẫn về chủ sở hữu và kế thừa bộ tiêu chí.

## 1. Cơ cấu và phạm vi

- Một khoa có thể có nhiều ngành.
- Mỗi chương trình KSTN thuộc đúng một ngành và một khoa.
- Mỗi khoa có các vai trò cùng loại: Quản trị khoa, Chủ nhiệm ngành và Người phụ
  trách chương trình KSTN.
- Toàn bộ dữ liệu, phân công, thao tác quản lý chương trình và tiêu chí phải được
  giới hạn trong khoa. Bộ tiêu chí có thể được kế thừa giữa các ngành trong cùng
  khoa sau khi được công bố; **không có kế thừa hoặc chia sẻ liên khoa**.

## 1.1. Phân cấp trách nhiệm

- Một Quản trị khoa có thể quản lý và phân công **nhiều Chủ nhiệm ngành** trong
  khoa của mình.
- Chủ nhiệm ngành là đầu mối nghiệp vụ cấp ngành và có thẩm quyền cao hơn Người
  phụ trách chương trình của các chương trình thuộc ngành đó.
- Người phụ trách chương trình thực hiện công việc vận hành/duyệt theo phạm vi
  được giao cho chương trình; không thay thế quyết định cuối cùng của Chủ nhiệm
  ngành, không tự công bố kết quả và không thao tác ngoài chương trình được phân
  công.
- Chủ nhiệm ngành chịu trách nhiệm quyết định nghiệp vụ cuối cùng trong phạm vi
  ngành; Người phụ trách chương trình báo cáo và chịu sự điều phối nghiệp vụ của
  Chủ nhiệm ngành tương ứng.
- Quản trị khoa chỉ phân công/thay thế/thu hồi Chủ nhiệm ngành và Người phụ trách
  chương trình trong khoa mình. Chủ nhiệm ngành chỉ phân công/thay thế/thu hồi
  Người phụ trách chương trình thuộc ngành mình khi được ủy quyền. Mọi thay đổi
  phân công phải có audit log.

## 2. Bộ tiêu chí do ngành tạo và public

1. Bộ tiêu chí có ngành tạo là ngành nguồn. Chủ nhiệm ngành tạo, chỉnh sửa và
   trình duyệt bộ tiêu chí cho các chương trình thuộc ngành mình; trước khi được
   công bố, chỉ chương trình của ngành nguồn được dùng.
2. Khi Chủ nhiệm ngành công bố một phiên bản bộ tiêu chí, các ngành khác và các
   chương trình thuộc **cùng khoa** được phép kế thừa phiên bản đã công bố đó.
3. Công bố phải gắn với một phiên bản bất biến và lưu Chủ nhiệm ngành của ngành
   nguồn, thời điểm thực hiện và audit log. Việc kế thừa phải tạo liên kết tới
   đúng phiên bản nguồn, không sao chép ngầm hoặc trỏ tới bản nháp.
4. Việc sửa, hủy public hoặc lưu trữ ở tương lai không làm thay đổi phiên bản bộ
   tiêu chí đã được một chương trình hoặc chu kỳ xét dùng.
5. Server tự xác định khoa từ ngành/chương trình/phiên bản dữ liệu; không tin
   `facultyCode`, `majorCode`, `programId` hay quyền do client gửi để cấp phạm vi.

## 3. Quyền nghiệp vụ của Quản trị khoa

Trong khoa được phân công, Quản trị khoa chỉ có các quyền sau:

- Quản trị thông tin khoa chủ quản (tên, mô tả và cơ cấu tổ chức).
- Phân công Chủ nhiệm ngành cho ngành trong khoa.
- Phân công Người phụ trách chương trình KSTN cho chương trình trong khoa.

Quản trị khoa không có quyền CRUD chương trình hoặc CRUD bộ tiêu chí. Việc phân
công phải đảm bảo Chủ nhiệm ngành và Người phụ trách chương trình thuộc cùng khoa;
một Người phụ trách chương trình chỉ được vận hành trong chương trình được phân
công và dưới thẩm quyền nghiệp vụ của Chủ nhiệm ngành phụ trách ngành đó. Chủ
nhiệm ngành có quyền CRUD chương trình và bộ tiêu chí thuộc ngành mình, đồng thời
có thể phân công Người phụ trách chương trình khi được ủy quyền.

Người phụ trách chương trình có thể CRUD dữ liệu chương trình và bộ tiêu chí của
chương trình được giao trong phạm vi ủy quyền, nhưng không được công bố kết quả
cuối cùng, thay thế quyết định của Chủ nhiệm ngành hoặc thao tác ngoài chương
trình đó.

Quản trị khoa không được duyệt/từ chối hồ sơ sinh viên, công bố kết quả, quản trị
hạ tầng hệ thống, hoặc thao tác với chương trình, bộ tiêu chí và phân công ngoài
khoa được phân công.

## 4. Kiểm soát bắt buộc

- API trả 403 khi truy cập hoặc thay đổi dữ liệu ngoài khoa và không làm lộ dữ liệu
  của khoa khác.
- Mọi mutation về chương trình, bộ tiêu chí, công bố/kế thừa và phân công phải có
  audit log.
- Chỉ phiên bản `PUBLISHED` của bộ tiêu chí mới được ngành khác trong cùng khoa
  kế thừa.

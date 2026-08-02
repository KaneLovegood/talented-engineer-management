# Yêu cầu nghiệp vụ — chương trình và bộ tiêu chí theo khoa/ngành

**Trạng thái:** Đã xác nhận từ người hướng dẫn, 2026-08-02. Tài liệu này thay thế
các quy định cũ mâu thuẫn về chủ sở hữu và kế thừa bộ tiêu chí.

## 1. Cơ cấu và phạm vi

- Một khoa có thể có nhiều ngành.
- Mỗi chương trình KSTN thuộc đúng một ngành và một khoa.
- Mỗi khoa có các vai trò cùng loại: Quản trị khoa, Chủ nhiệm ngành và Người phụ
  trách chương trình KSTN.
- Toàn bộ dữ liệu, phân công, thao tác quản lý chương trình và tiêu chí phải được
  giới hạn trong khoa. **Không có kế thừa hoặc chia sẻ liên khoa.**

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
- Quản trị khoa **hoặc** Chủ nhiệm ngành đều có thể phân công/thay thế/thu hồi
  phân công Người phụ trách chương trình. Quản trị khoa chỉ phân công cho chương
  trình thuộc khoa mình; Chủ nhiệm ngành chỉ phân công cho chương trình thuộc
  ngành mình. Mọi thay đổi phân công phải có audit log.

## 2. Bộ tiêu chí do ngành tạo và public

1. Bộ tiêu chí có ngành tạo là ngành nguồn; trước khi public, chỉ chương trình của
   ngành nguồn được dùng.
2. Khi ngành nguồn public một phiên bản bộ tiêu chí, mọi ngành khác và các chương
   trình thuộc **cùng khoa** được phép kế thừa phiên bản đã public đó.
3. Public phải gắn với một phiên bản bất biến và lưu Chủ nhiệm ngành của ngành
   nguồn, thời điểm thực hiện và audit log.
4. Việc sửa, hủy public hoặc lưu trữ ở tương lai không làm thay đổi phiên bản bộ
   tiêu chí đã được một chương trình hoặc chu kỳ xét dùng.
5. Server tự xác định khoa từ ngành/chương trình/phiên bản dữ liệu; không tin
   `facultyCode`, `majorCode`, `programId` hay quyền do client gửi để cấp phạm vi.

## 3. Quyền nghiệp vụ của Quản trị khoa

Trong khoa được phân công, Quản trị khoa chỉ có các quyền sau:

- CRUD chương trình KSTN của khoa.
- CRUD, tạo phiên bản, public/lưu trữ và gắn bộ tiêu chí cho chương trình trong
  khoa.
- Phân công Chủ nhiệm ngành cho ngành trong khoa.
- Phân công Người phụ trách chương trình KSTN cho chương trình trong khoa.

Việc phân công phải đảm bảo Chủ nhiệm ngành và Người phụ trách chương trình thuộc
cùng khoa; một Người phụ trách chương trình chỉ được vận hành trong chương trình
được phân công và dưới thẩm quyền nghiệp vụ của Chủ nhiệm ngành phụ trách ngành
đó. Chủ nhiệm ngành cũng có quyền trực tiếp phân công/thay thế/thu hồi Người phụ
trách chương trình, nhưng chỉ với chương trình thuộc ngành mình.

Quản trị khoa không được duyệt/từ chối hồ sơ sinh viên, công bố kết quả, quản trị
hạ tầng hệ thống, hoặc thao tác với chương trình, bộ tiêu chí và phân công ngoài
khoa được phân công.

## 4. Kiểm soát bắt buộc

- API trả 403 khi truy cập hoặc thay đổi dữ liệu ngoài khoa và không làm lộ dữ liệu
  của khoa khác.
- Mọi mutation về chương trình, bộ tiêu chí, public/lưu trữ và phân công phải có
  audit log.
- Chỉ phiên bản `PUBLISHED` của bộ tiêu chí mới được ngành khác trong cùng khoa
  kế thừa.

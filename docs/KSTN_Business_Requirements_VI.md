# TÀI LIỆU YÊU CẦU NGHIỆP VỤ  
## Hệ thống quản lý chương trình Kỹ sư tài năng

**Phiên bản:** 1.0  
**Đối tượng đọc:** Khách hàng, giảng viên, chủ nhiệm ngành, nhóm phân tích nghiệp vụ, nhóm phát triển  
**Mục đích:** Mô tả thống nhất quy trình tuyển đầu vào, quản lý thành tích, quy đổi điểm và xét sinh viên lên năm trong chương trình Kỹ sư tài năng.

---

## 1. Bối cảnh nghiệp vụ

Chương trình Kỹ sư tài năng, viết tắt là **KSTN**, tuyển sinh viên từ chương trình đào tạo thông thường vào một lộ trình học nâng cao.

Ví dụ:

- Sinh viên đang học **năm 2 đại học** đăng ký xét tuyển vào KSTN.
- Nếu trúng tuyển, sinh viên trở thành **sinh viên KSTN năm 1**.
- Cuối KSTN năm 1, khi sinh viên đang học năm 3 đại học, sinh viên được xét để lên **KSTN năm 2**.
- Quy trình xét tiếp tục được lặp lại cho các năm KSTN tiếp theo.

Hệ thống phải phân biệt rõ:

- **Năm học đại học:** năm hiện tại của sinh viên trong chương trình đào tạo chính khóa.
- **Năm KSTN:** số năm sinh viên đã tham gia chương trình Kỹ sư tài năng.

Hai giá trị này không giống nhau và phải được quản lý riêng.

---

## 2. Mục tiêu của hệ thống

Hệ thống được xây dựng nhằm:

1. Cho phép sinh viên đăng ký tài khoản và đăng nhập bằng thông tin IUH.
2. Cho phép sinh viên khai báo các thành tích đã tích lũy.
3. Cho phép Chủ nhiệm ngành kiểm tra và duyệt từng thành tích.
4. Tự động quy đổi thành tích thành điểm theo quy tắc được cấu hình.
5. Tính tổng điểm và xếp hạng sinh viên trong từng đợt xét.
6. Hỗ trợ Chủ nhiệm ngành duyệt danh sách đầu vào KSTN.
7. Hỗ trợ xét sinh viên lên năm KSTN tiếp theo vào cuối mỗi năm.
8. Lưu lịch sử hồ sơ, điểm số, quyết định và quá trình học KSTN của sinh viên.
9. Cho phép thay đổi tiêu chí và quy tắc chấm điểm theo từng ngành, chương trình, năm học hoặc đợt xét.

---

## 3. Thuật ngữ

| Thuật ngữ | Giải thích |
|---|---|
| SV | Sinh viên |
| KSTN | Kỹ sư tài năng |
| CN ngành | Chủ nhiệm ngành |
| Thành tích | Kết quả hoặc minh chứng được sử dụng để xét tuyển hoặc xét lên năm |
| Minh chứng | File hoặc tài liệu chứng minh cho thành tích |
| Điểm quy đổi | Điểm được tính từ giá trị của thành tích theo quy tắc cấu hình |
| Đợt xét | Một lần xét tuyển đầu vào hoặc xét lên năm |
| Chỉ tiêu | Số sinh viên tối đa được chọn trong một đợt xét |
| Hồ sơ xét | Tập hợp thông tin và thành tích sinh viên nộp cho một đợt xét |
| Năm học đại học | Năm hiện tại của sinh viên trong chương trình đại học |
| Năm KSTN | Năm hiện tại của sinh viên trong chương trình KSTN |

---

## 4. Vai trò người dùng

### 4.1. Sinh viên

Sinh viên có thể:

- Đăng ký tài khoản bằng mã số sinh viên và email EDU.
- Xác nhận email bằng đường dẫn được gửi đến email EDU.
- Đăng nhập bằng:
  - MSSV và mật khẩu; hoặc
  - Email EDU và mật khẩu.
- Xem và cập nhật thông tin cá nhân.
- Khai báo thành tích tích lũy.
- Tải lên minh chứng.
- Chỉnh sửa thành tích khi chưa nộp hoặc khi được yêu cầu bổ sung.
- Đăng ký xét tuyển vào KSTN.
- Nộp hồ sơ xét lên năm KSTN tiếp theo.
- Theo dõi trạng thái duyệt thành tích.
- Theo dõi tổng điểm, kết quả xét và thông báo từ hệ thống.

### 4.2. Chủ nhiệm ngành

Chủ nhiệm ngành có thể:

- Tạo và quản lý đợt xét.
- Thiết lập thời gian đăng ký và thời gian duyệt.
- Thiết lập chỉ tiêu tuyển.
- Định nghĩa loại thành tích.
- Định nghĩa tiêu chí và quy tắc quy đổi điểm.
- Duyệt, từ chối hoặc yêu cầu bổ sung thành tích.
- Xem chi tiết điểm quy đổi của từng sinh viên.
- Xem danh sách xếp hạng theo tổng điểm.
- Phê duyệt danh sách đầu vào KSTN.
- Phê duyệt danh sách lên năm KSTN tiếp theo.
- Công bố kết quả.
- Xem lịch sử các lần xét của sinh viên.

### 4.3. Quản trị viên hoặc Quản trị khoa

Tùy phạm vi triển khai, quản trị viên có thể:

- Quản lý tài khoản và quyền truy cập.
- Quản lý khoa, ngành và chương trình KSTN.
- Phân công Chủ nhiệm ngành.
- Theo dõi nhật ký hệ thống.
- Hỗ trợ xử lý tài khoản hoặc dữ liệu sai.

---

## 5. Đăng ký và xác thực tài khoản sinh viên

### 5.1. Thông tin đăng ký

Sinh viên nhập:

- Mã số sinh viên.
- Email EDU.
- Mật khẩu.
- Xác nhận mật khẩu.

Ví dụ:

```text
MSSV: 23456712
Email EDU: 23456712.name@student.iuh.edu.vn
```

### 5.2. Quy tắc kiểm tra

Hệ thống phải kiểm tra:

1. MSSV đúng định dạng được trường sử dụng.
2. Email thuộc tên miền `@student.iuh.edu.vn`.
3. Phần đầu email bắt đầu bằng đúng MSSV đã nhập.
4. MSSV chưa được sử dụng để đăng ký.
5. Email EDU chưa được sử dụng để đăng ký.
6. Mật khẩu đáp ứng yêu cầu bảo mật.

### 5.3. Xác nhận email

Sau khi đăng ký:

1. Hệ thống tạo tài khoản ở trạng thái chờ xác nhận.
2. Hệ thống gửi email chứa đường dẫn xác nhận.
3. Sinh viên mở đường dẫn xác nhận.
4. Hệ thống kiểm tra mã xác nhận.
5. Nếu hợp lệ, tài khoản được kích hoạt.
6. Sinh viên có thể đăng nhập bằng MSSV hoặc email EDU.

Chỉ kiểm tra định dạng email là chưa đủ. Sinh viên phải truy cập được email EDU để xác nhận quyền sở hữu.

---

## 6. Thành tích tích lũy

### 6.1. Khái niệm

Thành tích tích lũy là các kết quả của sinh viên có thể được sử dụng để:

- Xét tuyển đầu vào KSTN.
- Xét lên năm KSTN tiếp theo.
- Xét hoàn thành chương trình, nếu có.

Ví dụ:

- GPA.
- Chứng chỉ ngoại ngữ.
- Bài báo khoa học.
- Đề tài nghiên cứu.
- Giải thưởng học thuật.
- Thành tích cuộc thi.
- Hoạt động chuyên môn khác.

### 6.2. Thông tin của một thành tích

Một thành tích có thể gồm:

- Loại thành tích.
- Tên thành tích.
- Giá trị hoặc cấp độ.
- Ngày đạt được.
- Đơn vị cấp hoặc công nhận.
- File minh chứng.
- Thông tin bổ sung tùy loại thành tích.
- Trạng thái duyệt.
- Người duyệt.
- Nhận xét của người duyệt.
- Điểm quy đổi.

### 6.3. Trạng thái thành tích

| Trạng thái | Ý nghĩa |
|---|---|
| `DRAFT` | Sinh viên đang nhập, chưa gửi duyệt |
| `PENDING` | Đã gửi, đang chờ duyệt |
| `APPROVED` | Được chấp nhận |
| `REJECTED` | Bị từ chối |
| `NEEDS_SUPPLEMENT` | Cần bổ sung hoặc chỉnh sửa minh chứng |

Chỉ thành tích ở trạng thái `APPROVED` mới được tính điểm.

### 6.4. Duyệt thành tích

Chủ nhiệm ngành có thể:

- Chấp nhận thành tích.
- Từ chối thành tích.
- Yêu cầu sinh viên bổ sung.
- Ghi nhận xét hoặc lý do.
- Xác nhận giá trị được công nhận.
- Xem minh chứng trước khi ra quyết định.

Khi sinh viên bổ sung thành tích, hệ thống phải lưu lịch sử lần nộp trước.

---

## 7. Quy đổi thành tích thành điểm

### 7.1. Nguyên tắc chung

Điểm quy đổi không được viết cố định trong mã nguồn.

Chủ nhiệm ngành phải có thể cấu hình quy tắc theo:

- Chương trình.
- Ngành.
- Năm học.
- Đợt xét.
- Loại đợt xét.
- Năm KSTN.
- Loại thành tích.

Mỗi đợt xét phải sử dụng một phiên bản quy tắc cụ thể. Khi quy tắc mới được tạo, kết quả của đợt xét cũ không được tự động thay đổi.

### 7.2. Ví dụ quy đổi GPA

Khách hàng mô tả:

| GPA | Điểm quy đổi |
|---|---:|
| Từ 3.2 đến 3.3 | 5 |
| Lớn hơn 3.3 và nhỏ hơn 3.5 | 8 |
| Lớn hơn 3.5 | 10 |

Hệ thống cần hỗ trợ các phép so sánh:

- Lớn hơn: `>`
- Lớn hơn hoặc bằng: `>=`
- Nhỏ hơn: `<`
- Nhỏ hơn hoặc bằng: `<=`
- Bằng: `=`
- Nằm trong khoảng.

**Điểm cần xác nhận:** GPA bằng đúng `3.5` hiện chưa thuộc khoảng nào trong mô tả. Khách hàng cần xác nhận điều kiện chính xác.

### 7.3. Ví dụ quy đổi bài báo

Điểm bài báo phụ thuộc vào chất lượng bài báo.

Ví dụ minh họa:

| Phân loại | Điểm |
|---|---:|
| Hội nghị cấp trường | 2 |
| Hội nghị quốc gia | 5 |
| Hội nghị quốc tế | 8 |
| Tạp chí Scopus Q3 hoặc Q4 | 10 |
| Tạp chí Scopus Q1 hoặc Q2 | 15 |

Bảng trên chỉ là ví dụ. Điểm thực tế do Chủ nhiệm ngành cấu hình.

Thông tin có thể dùng để xác định chất lượng bài báo:

- Loại công bố.
- Tên hội nghị hoặc tạp chí.
- Chỉ mục.
- Quartile.
- DOI.
- Vai trò tác giả.
- Vị trí tác giả.
- Năm công bố.

### 7.4. Các kiểu quy tắc cần hỗ trợ

#### Quy tắc theo khoảng số

Áp dụng cho:

- GPA.
- Điểm ngoại ngữ.
- Điểm rèn luyện.
- Số tín chỉ.
- Số lượng thành tích.

Ví dụ:

```text
Nếu 3.20 <= GPA <= 3.30 thì được 5 điểm.
```

#### Quy tắc theo phân loại

Áp dụng cho:

- Chất lượng bài báo.
- Cấp độ giải thưởng.
- Loại chứng chỉ.
- Vai trò tác giả.

Ví dụ:

```text
Nếu chất lượng bài báo là SCOPUS_Q1 thì được 15 điểm.
```

#### Quy tắc kết hợp

Trong tương lai có thể cần quy tắc dựa trên nhiều điều kiện.

Ví dụ:

```text
Bài báo Scopus Q1 và sinh viên là tác giả chính thì được 18 điểm.
```

---

## 8. Quy trình xét tuyển đầu vào KSTN

### 8.1. Tạo đợt xét tuyển

Chủ nhiệm ngành cấu hình:

- Tên đợt xét.
- Chương trình KSTN.
- Ngành áp dụng.
- Năm học.
- Năm đại học được phép đăng ký.
- Năm KSTN sau khi trúng tuyển.
- Thời gian mở và đóng đăng ký.
- Thời gian duyệt hồ sơ.
- Chỉ tiêu tuyển.
- Tiêu chí và quy tắc quy đổi điểm.

Ví dụ:

```text
Loại đợt: Tuyển đầu vào
Sinh viên được đăng ký: Năm 2 đại học
Năm KSTN sau khi trúng tuyển: Năm 1
Chỉ tiêu: 30 sinh viên
```

### 8.2. Sinh viên nộp hồ sơ

Quy trình:

1. Sinh viên cập nhật thành tích tích lũy.
2. Sinh viên chọn thành tích muốn sử dụng.
3. Sinh viên nộp hồ sơ.
4. Hệ thống khóa dữ liệu của hồ sơ tại thời điểm nộp.
5. Hồ sơ chuyển sang trạng thái chờ duyệt.

Sinh viên chỉ có một hồ sơ trong cùng một đợt xét.

### 8.3. Duyệt thành tích

Chủ nhiệm ngành kiểm tra từng thành tích trong hồ sơ.

Chỉ các thành tích được chấp nhận mới được đưa vào tính điểm.

### 8.4. Tính tổng điểm

Công thức tổng quát:

```text
Tổng điểm hồ sơ
= Tổng điểm quy đổi của các tiêu chí và thành tích được duyệt
```

Hệ thống phải hiển thị chi tiết cách tính.

Ví dụ:

```text
GPA: 10 điểm
Bài báo quốc tế: 8 điểm
Chứng chỉ ngoại ngữ: 5 điểm
Tổng điểm: 23 điểm
```

### 8.5. Xếp hạng

Hệ thống sắp xếp sinh viên theo tổng điểm giảm dần.

Danh sách cần hiển thị:

- MSSV.
- Họ tên.
- Điểm từng nhóm tiêu chí.
- Tổng điểm.
- Thứ hạng.
- Trạng thái hồ sơ.
- Kết quả đề xuất.

### 8.6. Duyệt danh sách đầu vào

Hệ thống đề xuất danh sách dựa trên:

- Tổng điểm.
- Thứ hạng.
- Chỉ tiêu tuyển.
- Điều kiện bắt buộc.

Ví dụ:

```text
Chỉ tiêu: 30 sinh viên
Hệ thống đề xuất 30 hồ sơ có thứ hạng cao nhất.
```

Chủ nhiệm ngành kiểm tra và đưa ra quyết định cuối cùng.

Nếu Chủ nhiệm ngành thay đổi kết quả khác với đề xuất của hệ thống, hệ thống phải yêu cầu nhập lý do và lưu lịch sử.

### 8.7. Kết quả

Các kết quả có thể gồm:

| Kết quả | Ý nghĩa |
|---|---|
| `ADMITTED` | Trúng tuyển |
| `WAITLISTED` | Danh sách chờ |
| `NOT_ADMITTED` | Không trúng tuyển |
| `DISQUALIFIED` | Không đủ điều kiện |

Khi sinh viên trúng tuyển:

```text
Sinh viên năm 2 đại học
-> Sinh viên KSTN năm 1
```

Hệ thống tạo hồ sơ tham gia chương trình KSTN cho sinh viên.

---

## 9. Quy trình xét lên năm KSTN

### 9.1. Nguyên tắc

Cuối mỗi năm KSTN, sinh viên được xét để:

- Lên năm KSTN tiếp theo.
- Tiếp tục ở lại năm hiện tại, nếu nghiệp vụ cho phép.
- Bị loại khỏi chương trình.
- Hoàn thành chương trình.

Quy trình này được lặp lại theo từng năm.

Ví dụ:

```text
KSTN năm 1 -> KSTN năm 2
KSTN năm 2 -> KSTN năm 3
KSTN năm 3 -> Hoàn thành chương trình
```

Số năm của chương trình phải được cấu hình, không viết cố định.

### 9.2. Luồng xét lên năm

1. Chủ nhiệm ngành tạo đợt xét lên năm.
2. Hệ thống xác định sinh viên thuộc năm KSTN cần xét.
3. Sinh viên cập nhật thành tích mới.
4. Sinh viên nộp hồ sơ xét lên năm.
5. Chủ nhiệm ngành duyệt thành tích.
6. Hệ thống quy đổi điểm.
7. Hệ thống tính tổng điểm.
8. Hệ thống xếp hạng nếu đợt xét có chỉ tiêu.
9. Chủ nhiệm ngành duyệt danh sách.
10. Hệ thống công bố kết quả.
11. Hệ thống cập nhật năm KSTN và lưu lịch sử.

### 9.3. Kết quả xét lên năm

| Kết quả | Ý nghĩa |
|---|---|
| `PROMOTED` | Lên năm KSTN tiếp theo |
| `RETAINED` | Giữ lại năm hiện tại |
| `REMOVED` | Bị loại khỏi chương trình |
| `COMPLETED` | Hoàn thành chương trình |
| `PENDING` | Chưa có quyết định |
| `NEEDS_SUPPLEMENT` | Cần bổ sung hồ sơ |

Các trạng thái `RETAINED` và `REMOVED` chỉ sử dụng sau khi khách hàng xác nhận nghiệp vụ.

---

## 10. Đợt xét dùng chung

Hệ thống nên dùng một mô hình đợt xét chung cho các quy trình:

- Tuyển đầu vào.
- Xét lên năm.
- Xét hoàn thành chương trình.

Các loại đợt xét:

| Loại | Ý nghĩa |
|---|---|
| `ADMISSION` | Xét tuyển đầu vào KSTN |
| `PROMOTION` | Xét lên năm KSTN tiếp theo |
| `COMPLETION` | Xét hoàn thành chương trình |

Mỗi đợt xét cần lưu:

- Chương trình.
- Ngành.
- Năm học.
- Loại đợt.
- Năm KSTN hiện tại.
- Năm KSTN mục tiêu.
- Năm đại học được phép tham gia.
- Chỉ tiêu.
- Thời gian đăng ký.
- Thời gian duyệt.
- Trạng thái đợt xét.
- Phiên bản quy tắc chấm điểm.

---

## 11. Trạng thái hồ sơ xét

| Trạng thái | Ý nghĩa |
|---|---|
| `DRAFT` | Sinh viên chưa nộp |
| `SUBMITTED` | Đã nộp |
| `UNDER_REVIEW` | Đang được duyệt |
| `NEEDS_SUPPLEMENT` | Cần bổ sung |
| `RESUBMITTED` | Đã nộp lại |
| `SCORED` | Đã tính điểm |
| `APPROVED` | Được phê duyệt |
| `REJECTED` | Không được phê duyệt |
| `PUBLISHED` | Kết quả đã công bố |
| `CANCELLED` | Hồ sơ đã hủy |

Luồng chính:

```text
DRAFT
-> SUBMITTED
-> UNDER_REVIEW
-> SCORED
-> APPROVED hoặc REJECTED
-> PUBLISHED
```

Luồng bổ sung:

```text
UNDER_REVIEW
-> NEEDS_SUPPLEMENT
-> RESUBMITTED
-> UNDER_REVIEW
```

---

## 12. Xếp hạng và xử lý đồng điểm

Hệ thống phải:

1. Tính tổng điểm.
2. Sắp xếp giảm dần.
3. Gán thứ hạng.
4. Xác định danh sách đề xuất theo chỉ tiêu.
5. Cho phép Chủ nhiệm ngành phê duyệt kết quả cuối cùng.

Khách hàng cần xác nhận quy tắc khi hai sinh viên bằng điểm.

Ví dụ tiêu chí phụ có thể là:

1. GPA cao hơn.
2. Điểm bài báo cao hơn.
3. Điểm ngoại ngữ cao hơn.
4. Thời gian nộp hồ sơ sớm hơn.
5. Chủ nhiệm ngành quyết định.

Không được tự chọn tiêu chí phụ khi chưa có xác nhận.

---

## 13. Lưu dữ liệu tại thời điểm nộp

Hệ thống phải lưu bản chụp dữ liệu của hồ sơ tại thời điểm sinh viên nộp.

Ví dụ:

```text
Sinh viên nộp IELTS 6.5 trong đợt A.
Sau đó sinh viên cập nhật thành IELTS 7.0.
Hồ sơ của đợt A vẫn phải giữ IELTS 6.5.
```

Các dữ liệu cần được lưu tại thời điểm nộp:

- Thông tin sinh viên cần thiết.
- Thành tích.
- Giá trị thành tích.
- File minh chứng.
- Phiên bản quy tắc chấm điểm.
- Kết quả tính điểm.
- Kết quả duyệt.

---

## 14. Lịch sử và nhật ký

Hệ thống phải lưu lịch sử:

- Thay đổi trạng thái hồ sơ.
- Duyệt hoặc từ chối thành tích.
- Yêu cầu bổ sung.
- Tính lại điểm.
- Thay đổi điểm thủ công.
- Thay đổi kết quả xét.
- Công bố kết quả.
- Chuyển năm KSTN.
- Phân công người có quyền duyệt.

Mỗi bản ghi lịch sử cần có:

- Người thực hiện.
- Thời gian.
- Dữ liệu trước thay đổi.
- Dữ liệu sau thay đổi.
- Lý do, nếu có.

---

## 15. Quy tắc nghiệp vụ

### BR-01 — Tài khoản sinh viên

MSSV và email EDU phải duy nhất trong hệ thống.

### BR-02 — Xác nhận email

Tài khoản chỉ được kích hoạt sau khi sinh viên xác nhận đường dẫn được gửi đến email EDU.

### BR-03 — Đăng nhập

Sinh viên có thể đăng nhập bằng MSSV hoặc email EDU cùng với mật khẩu.

### BR-04 — Một hồ sơ trong một đợt

Một sinh viên chỉ có một hồ sơ trong cùng một đợt xét.

### BR-05 — Điều kiện năm học

Chỉ sinh viên thuộc năm học hợp lệ mới được đăng ký.

### BR-06 — Thành tích hợp lệ

Chỉ thành tích đã được duyệt mới được tính điểm.

### BR-07 — Phiên bản quy tắc

Mỗi đợt xét phải gắn với một phiên bản quy tắc chấm điểm.

### BR-08 — Không sửa lịch sử

Thay đổi quy tắc mới không được làm thay đổi kết quả đã công bố của đợt cũ.

### BR-09 — Chi tiết điểm

Tổng điểm phải kèm chi tiết cách tính.

### BR-10 — Công bố kết quả

Sinh viên chỉ chính thức trúng tuyển hoặc lên năm sau khi kết quả được công bố.

### BR-11 — Lưu riêng hai loại năm

Năm đại học và năm KSTN phải được lưu riêng.

### BR-12 — Một hồ sơ tham gia đang hoạt động

Một sinh viên không được có hai hồ sơ tham gia đang hoạt động trong cùng một chương trình KSTN.

### BR-13 — Điều chỉnh thủ công

Nếu người duyệt thay đổi điểm hoặc kết quả do hệ thống đề xuất, phải nhập lý do.

### BR-14 — Không xóa lịch sử

Khi sinh viên lên năm, dữ liệu xét của năm trước vẫn phải được giữ nguyên.

### BR-15 — Cấu hình linh hoạt

Khoảng GPA, điểm bài báo, chỉ tiêu và số năm KSTN không được viết cố định trong mã nguồn.

---

## 16. Ví dụ nghiệp vụ đầy đủ

### 16.1. Cấu hình đợt tuyển

```text
Tên đợt: Tuyển KSTN năm học 2026–2027
Loại đợt: ADMISSION
Ngành: Kỹ thuật phần mềm
Sinh viên được đăng ký: Năm 2 đại học
Năm KSTN sau khi trúng tuyển: Năm 1
Chỉ tiêu: 20
```

Quy tắc:

```text
GPA từ 3.20 đến 3.30: 5 điểm
GPA lớn hơn 3.30 và nhỏ hơn 3.50: 8 điểm
GPA từ 3.50 trở lên: 10 điểm

Bài báo quốc gia: 5 điểm
Bài báo quốc tế: 8 điểm
Bài báo Scopus Q1 hoặc Q2: 15 điểm
```

### 16.2. Hồ sơ sinh viên

```text
MSSV: 23456712
GPA: 3.60
Bài báo quốc tế: 1 bài
```

Sau khi Chủ nhiệm ngành duyệt:

```text
GPA 3.60: 10 điểm
Bài báo quốc tế: 8 điểm
Tổng điểm: 18 điểm
```

Sinh viên xếp hạng 12 trên 50 hồ sơ.

Chỉ tiêu là 20 nên sinh viên nằm trong danh sách đề xuất.

Sau khi công bố:

```text
Kết quả: ADMITTED
Năm đại học: 2
Năm KSTN: 1
```

### 16.3. Cuối KSTN năm 1

Sinh viên nộp hồ sơ xét lên năm.

Sau khi được duyệt:

```text
Năm đại học: 3
Năm KSTN cũ: 1
Năm KSTN mới: 2
Kết quả: PROMOTED
```

Lịch sử KSTN năm 1 vẫn được giữ nguyên.

---

## 17. Các điểm cần xác nhận với khách hàng

1. GPA bằng chính xác `3.5` được bao nhiêu điểm?
2. GPA dưới `3.2` có bị loại hay chỉ nhận 0 điểm?
3. Khi bằng tổng điểm, tiêu chí phụ là gì?
4. Thành tích đã dùng ở năm trước có được dùng lại ở năm sau không?
5. Một thành tích đã duyệt có cần duyệt lại trong mỗi đợt không?
6. Nếu có nhiều bài báo cùng loại, tính tổng tất cả hay chỉ lấy bài cao nhất?
7. Có giới hạn điểm tối đa cho từng loại thành tích không?
8. Có giới hạn tổng điểm của hồ sơ không?
9. Đợt xét lên năm có chỉ tiêu hay chỉ cần đạt điểm tối thiểu?
10. Sinh viên không đủ điều kiện có bị loại ngay không?
11. Sinh viên có được giữ lại năm KSTN hiện tại không?
12. Sinh viên có được nộp lại vào năm sau không?
13. Sinh viên được bổ sung hồ sơ tối đa bao nhiêu lần?
14. Chủ nhiệm ngành có được sửa điểm tự động không?
15. Ai là người công bố kết quả cuối cùng?
16. Chương trình KSTN có tổng cộng bao nhiêu năm?
17. Khi sinh viên rút hồ sơ, dữ liệu và thứ hạng được xử lý thế nào?
18. Thành tích phải đạt trong khoảng thời gian nào mới được chấp nhận?
19. File minh chứng được chấp nhận ở định dạng và dung lượng nào?
20. Kết quả học tập GPA được sinh viên tự nhập, import từ Excel hay đồng bộ từ hệ thống trường?

---

## 18. Phạm vi chưa xác định

Tài liệu này chưa khẳng định các nội dung sau nếu khách hàng chưa xác nhận:

- Sinh viên bị loại khỏi KSTN có được đăng ký lại hay không.
- Có danh sách chờ hay không.
- Có cơ chế khiếu nại kết quả hay không.
- Có nhiều cấp duyệt ngoài Chủ nhiệm ngành hay không.
- Có giới hạn số lượng thành tích được sử dụng hay không.
- Có cho phép cộng dồn thành tích qua nhiều năm hay không.
- Có yêu cầu chữ ký số hoặc văn bản phê duyệt chính thức hay không.

Các nội dung này cần được xác nhận trước khi triển khai chức năng tương ứng.

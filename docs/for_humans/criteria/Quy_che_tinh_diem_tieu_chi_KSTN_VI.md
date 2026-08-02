# Quy chế tính điểm tiêu chí KSTN

> **Nguồn:** Bảng tiêu chí do người hướng dẫn cung cấp (ảnh `docs/for_humans/criteria/excel-tinh-diem.png`) và quy tắc quy đổi GPA dự kiến được xác nhận bổ sung.
>
> Excel là tài liệu tham khảo ban đầu. Tài liệu này là bản quy tắc nghiệp vụ được làm rõ dần theo xác nhận của người hướng dẫn.

## 1. Nguyên tắc sử dụng

- Có hai nhóm tiêu chí: **bắt buộc** và **ưu tiên**.
- Các tiêu chí được áp dụng riêng theo **năm đại học** (Năm 1 hoặc Năm 2); không được đồng nhất với năm KSTN.
- **Ký hiệu khóa học (`K`)** dùng để xác định khóa nhập học, không phải năm đại học hoặc năm KSTN. Với năm nhập học dương lịch là `Y`, trường quy ước khóa là `K(Y - 2004)`; ví dụ: năm 2022 là **K18**, năm 2023 là **K19**, năm 2024 là **K20**. Mã khóa của một sinh viên là cố định: sinh viên nhập học năm 2022 vẫn là **K18** trong năm 2023 và các năm sau, không tăng thành K19. Hệ thống cần lưu riêng ký hiệu/năm nhập học này, không suy ra từ `universityYear` hoặc `kstnYear`.
- Chu kỳ xét tuyển KSTN bắt đầu sau khi một khóa hoàn thành Năm 1 đại học. Mã khóa KSTN của chu kỳ phải đúng bằng mã khóa nhập học của sinh viên được xét: sinh viên **K18** được xét trong chu kỳ KSTN **K18**, không chuyển thành K19 chỉ vì đã sang năm học hoặc năm dương lịch tiếp theo.
- Hồ sơ minh chứng phải được kiểm duyệt trước khi được tính điểm.
- GPA và điểm rèn luyện do trường cung cấp nên không yêu cầu sinh viên tải file minh chứng. Mọi tiêu chí khác có yêu cầu minh chứng phải nộp đúng **01 tệp PDF cho mỗi tiêu chí**, dung lượng tối đa **10 MB cho mỗi tệp**.
- Không có điểm trần cho từng tiêu chí, GPA hoặc tổng điểm. Điểm được cộng dồn theo từng điều kiện/thành tích đã được phê duyệt và quy tắc của chu kỳ.

### Quy định minh chứng và thời hạn chứng chỉ

- Chứng chỉ tiếng Anh và các chứng chỉ khác **không bắt buộc còn thời hạn** tại thời điểm nộp hồ sơ; không tự động từ chối chỉ vì chứng chỉ đã hết hạn, trừ khi một phiên bản quy tắc sau này quy định khác.
- Ngoại trừ GPA và điểm rèn luyện do trường cung cấp, mỗi tiêu chí cần minh chứng phải có đúng **01 file PDF** (`application/pdf`), tối đa **10 MB/file**.
- Một file PDF có thể gồm nhiều trang để chứng minh cho một tiêu chí. Không nộp nhiều file PDF cho cùng một tiêu chí.

## 2. Tiêu chí bắt buộc — Năm 1

| STT | Tiêu chí | Mức đánh giá | Điểm ghi trong bảng | Minh chứng |
|---:|---|---|---:|---|
| 1 | Số tín chỉ đạt | >= 38 | 10 | Kết quả học tập xuất từ hệ thống IUH (có mã số SV, họ tên, thông tin liên hệ) |
| 2 | Số tín chỉ không đạt | 0 | 10 | Kết quả học tập xuất từ hệ thống IUH |
| 3 | Điểm trung bình học lực (GPA) năm 1 (*) | >= 3.2 | 50 | Kết quả học tập xuất từ hệ thống IUH |
| 4 | Điểm rèn luyện trung bình năm 1 | >= 80 | 30 | Kết quả học tập xuất từ hệ thống IUH |

**Quy tắc đã xác nhận — không rớt môn:** nếu `số tín chỉ không đạt = 0`, sinh viên được **cộng 10 điểm** cho tiêu chí này. Nếu có ít nhất một tín chỉ không đạt, tiêu chí nhận 0 điểm; đây không phải là cơ chế trừ điểm.

**Yêu cầu cấu hình:** điều kiện xét (mặc định: số tín chỉ không đạt bằng 0) và số điểm thưởng (mặc định: 10) phải do người có thẩm quyền cấu hình được theo phiên bản bộ quy tắc.

### Thang quy đổi GPA dự kiến

Điểm GPA bắt đầu từ **50 điểm tại GPA 3.20**. Mỗi khi GPA tăng thêm **0.01** (một đơn vị ở chữ số thập phân thứ hai), điểm tăng **1 điểm**.

| Khoảng GPA | Điểm GPA |
|---|---:|
| 3.20 | 50 |
| 3.21 | 51 |
| 3.22 | 52 |
| 3.30 | 60 |
| 3.40 | 70 |
| 3.50 | 80 |
| 3.60 | 90 |

Với `k` là số bước 0.01 tính từ 3.20 (`k >= 0`), điểm dự kiến là `50 + k`. Ví dụ: GPA 3.21 → 51; GPA 3.30 → 60; GPA 3.40 → 70; GPA 3.60 → 90. Điểm GPA phải được xử lý bằng số thập phân chính xác (decimal), không dùng làm tròn sai do số thực nhị phân.

**Yêu cầu cấu hình:** đây là bộ quy tắc mặc định dự kiến, không phải công thức cố định trong mã nguồn. Người có thẩm quyền phải có thể cấu hình lại các ngưỡng, điểm cơ sở, bước GPA (hiện tại là 0.01) và mức tăng điểm (hiện tại là 1) theo phiên bản bộ quy tắc. **Không áp dụng điểm trần GPA.**

## 3. Chứng chỉ tiếng Anh được chấp nhận và quy đổi

Nguồn quy đổi: bảng tương đương chứng chỉ tiếng Anh chính thức của IUH do người dùng cung cấp. Với các tiêu chí ghi **Tiếng Anh >= 450** (Năm 1 và tiêu chí bắt buộc Năm 2), yêu cầu được hiểu là chứng chỉ đạt **CEFR B1 / Khung năng lực ngoại ngữ Việt Nam Bậc 3 hoặc cao hơn**.

| CEFR tối thiểu | Khung NNVN | VSTEP | Điểm TOEIC dùng cho tiêu chí | TOEFL ITP | IELTS | TOEFL iBT | Cambridge Assessment English |
|---|---|---:|---|---:|---:|---:|---|
| B1 | Bậc 3 | 4.0 | `>= 450` | 450 | 4.0 | 30 | B1 Preliminary/B1 Business Preliminary (140) |
| B2 | Bậc 4 | 6.0 | Điểm cao hơn được chấp nhận; không xét riêng từng kỹ năng | — | 5.5 | 46 | B2 First/B2 Business Vantage (160) |
| C1 | Bậc 5 | 8.5 | Điểm cao hơn được chấp nhận; không xét riêng từng kỹ năng | — | 6.5 | 94 | C1 Advanced/CAE (180) |

- Chỉ cần đạt ít nhất một hàng B1, B2 hoặc C1 là thỏa điều kiện `>= 450`; B2 và C1 đương nhiên được chấp nhận.
- Với TOEIC, chỉ kiểm tra điểm đạt ngưỡng được cấu hình (mặc định **tổng điểm >= 450**). Không yêu cầu cả bốn kỹ năng phải đạt độc lập các mốc trong bảng IUH; các mốc bốn kỹ năng của bảng nguồn chỉ là thông tin tham khảo cho quy tắc này.
- Danh mục chứng chỉ, ngưỡng điểm đạt và mức tối thiểu phải là cấu hình phiên bản được phép cập nhật; hệ thống lưu loại chứng chỉ, điểm được báo cáo (nếu có), mức CEFR được công nhận và minh chứng đã duyệt.

## 4. Tiêu chí ưu tiên — Năm 1

| STT | Tiêu chí | Mức đánh giá | Điểm | Minh chứng tối thiểu |
|---:|---|---|---:|---|
| 1 | Năng lực ngoại ngữ (Tiếng Anh) | >= 450 | 20 | Chứng chỉ phù hợp |
| 2 | Thành tích các cuộc thi chuyên ngành (Olympic Tin học sinh viên, ICPC, Olympic Toán học, Datathon, ...) (*) | Giấy khen | 20 | Giấy khen/chứng nhận giải |
| 3 | Thành tích về nghiên cứu khoa học (*) | Bài báo công bố hội nghị | 20 | Bài báo hoặc xác nhận công bố |
| 4 | Thành tích bồi dưỡng chuyên môn (các khóa học ngắn hạn online/offline) (*) | Chứng chỉ | 20 | Chứng chỉ |
| 5 | Chứng chỉ ngoại ngữ khác | Chứng chỉ | 10 | Chứng chỉ |
| 6 | Thành tích về phục vụ cộng đồng (Mùa hè xanh, Thiện nguyện, Tiếp sức mùa thi, ...) | Minh chứng | 10 | Minh chứng hoạt động |

### Bảng quy đổi bổ sung thể hiện trong ảnh

| Nhóm | Mức/loại | Điểm |
|---|---|---:|
| Thành tích cuộc thi | Huy chương vàng / Giải nhất | 20 |
| Thành tích cuộc thi | Huy chương bạc / Giải nhì | 15 |
| Thành tích cuộc thi | Huy chương đồng / Giải ba | 10 |
| Thành tích cuộc thi | Giải khuyến khích | 5 |
| Khóa học online/offline | < 3 giờ | 10 |
| Khóa học online/offline | >= 3 giờ | 20 |
| Ngoại ngữ | Cấp độ cơ bản | 5 |
| Ngoại ngữ | Cấp độ trung cấp | 10 |
| Ngoại ngữ | Cấp độ chuyên sâu | 15 |

**Cần xác nhận:** quy đổi chi tiết trên thay thế điểm cố định ở bảng ưu tiên hay chỉ dùng để chọn mức điểm trong giới hạn của tiêu chí tương ứng. Dấu `(*)` trong bảng nguồn chú thích: “Điểm cho 1 thành tích tùy vào mức độ đạt được.”

## 5. Tiêu chí bắt buộc — Năm 2

| STT | Tiêu chí | Mức đánh giá | Điểm cho một thành tích | Ghi chú |
|---:|---|---|---:|---|
| 1 | Số tín chỉ đạt | >= 38 | 5 |  |
| 2 | Số tín chỉ không đạt | 0 | 5 |  |
| 3 | Điểm trung bình học lực (GPA) năm 2 | >= 3.2 | 30 |  |
| 4 | Điểm rèn luyện trung bình năm 2 | > 80 | 20 |  |
| 5 | Năng lực ngoại ngữ (Tiếng Anh) | >= 450 | 20 |  |
| 6 | Thành tích về nghiên cứu khoa học | 1 thành tích | 20 | 1 tiêu chí hoặc hơn 1 tiêu chí |

**Quy tắc đã xác nhận — không rớt môn:** nếu `số tín chỉ không đạt = 0`, sinh viên được **cộng 5 điểm** cho tiêu chí này. Nếu có ít nhất một tín chỉ không đạt, tiêu chí nhận 0 điểm; đây không phải là cơ chế trừ điểm.

**Yêu cầu cấu hình:** điều kiện xét (mặc định: số tín chỉ không đạt bằng 0) và số điểm thưởng (mặc định: 5) phải do người có thẩm quyền cấu hình được theo phiên bản bộ quy tắc.

### Thang quy đổi GPA Năm 2

Thang Năm 2 dùng cùng bước quy đổi với Năm 1 nhưng có **điểm cơ sở 30 tại GPA 3.20**:

- GPA 3.20 → 30 điểm.
- Mỗi tăng 0.10 GPA → cộng 10 điểm.
- Mỗi tăng 0.01 GPA ở chữ số thập phân thứ hai → cộng 1 điểm.

Ví dụ: GPA 3.21 → 31; GPA 3.30 → 40; GPA 3.40 → 50. Với `k` là số bước 0.01 từ 3.20, điểm GPA Năm 2 là `30 + k`. Không có điểm trần.

Đây là rule set cấu hình theo phiên bản; người có thẩm quyền có thể thay đổi GPA cơ sở, điểm cơ sở, bước GPA và mức tăng điểm.

**Cần xác nhận:** cụm “1 tiêu chí hoặc hơn 1 tiêu chí” ở hàng nghiên cứu khoa học chưa xác định rõ cách cộng điểm khi có nhiều hơn một thành tích.

## 6. Tiêu chí ưu tiên — Năm 2

| STT | Tiêu chí | Mức đánh giá | Điểm cho một thành tích |
|---:|---|---|---:|
| 1 | Năng lực ngoại ngữ (Tiếng Anh) | >= 550 | 20 |
| 2 | Thành tích các cuộc thi chuyên ngành (Olympic Tin học sinh viên, ICPC, Olympic Toán học, Datathon, ...) (*) | Giấy khen | 20 |
| 3 | Thành tích về nghiên cứu khoa học (*) | Bài báo công bố hội nghị | 20 |
| 4 | Thành tích bồi dưỡng chuyên môn (các khóa học ngắn hạn online/offline) (*) | Chứng chỉ | 20 |
| 5 | Chứng chỉ ngoại ngữ khác | Chứng chỉ | 20 |
| 6 | Thành tích về phục vụ cộng đồng (Mùa hè xanh, Thiện nguyện, Tiếp sức mùa thi, ...) | Minh chứng | 10 |
Mỗi mức điểm trong bảng được cộng khi điều kiện hoặc thành tích tương ứng được công nhận. Không giới hạn tổng điểm của nhóm tiêu chí này.

## 7. Các quyết định nghiệp vụ cần chốt trước khi triển khai tự động

1. Việc áp dụng thang GPA Năm 1/Năm 2 cho các chu kỳ khác.
2. Các bảng quy đổi thành tích, khóa học và ngoại ngữ thay thế hay bổ sung cho điểm của bảng ưu tiên.
3. Quy đổi tương đương cho tiêu chí Tiếng Anh `>= 550` ở phần ưu tiên Năm 2.

## 8. Yêu cầu vận hành hệ thống

- Lưu bộ quy tắc theo phiên bản; chu kỳ xét đã công bố phải gắn với phiên bản bất biến.
- **Không có điểm trần:** không giới hạn điểm GPA, điểm từng tiêu chí hoặc tổng điểm. Các thành tích hợp lệ được cộng dồn theo bộ quy tắc của chu kỳ.
- Xếp danh sách ứng viên theo **tổng điểm giảm dần** để phục vụ xét tuyển. Quy tắc xử lý các trường hợp bằng điểm vẫn cần được xác nhận riêng.
- Lưu từng khoản điểm: tiêu chí, thành tích/minh chứng được công nhận, quy tắc quy đổi khớp và điểm trao.
- Không tính điểm cho minh chứng chưa được phê duyệt.
- Không sửa lại điểm, hồ sơ minh chứng hoặc kết quả đã công bố; mọi điều chỉnh phải có lý do và nhật ký kiểm toán.

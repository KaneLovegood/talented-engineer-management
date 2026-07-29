# Quy chế tính điểm tiêu chí KSTN

> **Nguồn:** Bảng tiêu chí do người hướng dẫn cung cấp (ảnh `docs/business_flow/criteria/image.png`) và quy tắc quy đổi GPA dự kiến được xác nhận bổ sung.
>
> Tài liệu này diễn giải lại nội dung bảng để phục vụ trao đổi nghiệp vụ. Các giá trị và điểm chưa rõ trong bảng nguồn được giữ nguyên, đồng thời đánh dấu **cần xác nhận**; chúng chưa phải là quy tắc tự động cuối cùng của hệ thống.

## 1. Nguyên tắc sử dụng

- Có hai nhóm tiêu chí: **bắt buộc** và **ưu tiên**.
- Các tiêu chí được áp dụng riêng theo **năm đại học** (Năm 1 hoặc Năm 2); không được đồng nhất với năm KSTN.
- Hồ sơ minh chứng phải được kiểm duyệt trước khi được tính điểm.
- Với Năm 1, minh chứng được ghi là **một tệp PDF, tối đa 10 MB**. Bảng nguồn chưa nói rõ giới hạn này có áp dụng cho Năm 2 hay từng minh chứng hay không.
- Bảng cho thấy tổng điểm mục tiêu của mỗi nhóm là 100 điểm, nhưng phần tiêu chí ưu tiên Năm 2 có tổng các dòng là 110 điểm. Xem mục 5.

## 2. Tiêu chí bắt buộc — Năm 1

| STT | Tiêu chí | Mức đánh giá | Điểm ghi trong bảng | Minh chứng |
|---:|---|---|---:|---|
| 1 | Số tín chỉ đạt | >= 38 | 10 | Kết quả học tập xuất từ hệ thống IUH (có mã số SV, họ tên, thông tin liên hệ) |
| 2 | Số tín chỉ không đạt | 0 | 10 | Kết quả học tập xuất từ hệ thống IUH |
| 3 | Điểm trung bình học lực (GPA) năm 1 (*) | >= 3.2 | 50 | Kết quả học tập xuất từ hệ thống IUH |
| 4 | Điểm rèn luyện trung bình năm 1 | >= 80 | 30 | Kết quả học tập xuất từ hệ thống IUH |
|  | **Tổng theo bảng** |  | **100** |  |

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

## 3. Tiêu chí ưu tiên — Năm 1

| STT | Tiêu chí | Mức đánh giá | Điểm | Minh chứng tối thiểu |
|---:|---|---|---:|---|
| 1 | Năng lực ngoại ngữ (Tiếng Anh) | >= 450 | 20 | Chứng chỉ phù hợp |
| 2 | Thành tích các cuộc thi chuyên ngành (Olympic Tin học sinh viên, ICPC, Olympic Toán học, Datathon, ...) (*) | Giấy khen | 20 | Giấy khen/chứng nhận giải |
| 3 | Thành tích về nghiên cứu khoa học (*) | Bài báo công bố hội nghị | 20 | Bài báo hoặc xác nhận công bố |
| 4 | Thành tích bồi dưỡng chuyên môn (các khóa học ngắn hạn online/offline) (*) | Chứng chỉ | 20 | Chứng chỉ |
| 5 | Chứng chỉ ngoại ngữ khác | Chứng chỉ | 10 | Chứng chỉ |
| 6 | Thành tích về phục vụ cộng đồng (Mùa hè xanh, Thiện nguyện, Tiếp sức mùa thi, ...) | Minh chứng | 10 | Minh chứng hoạt động |
|  | **Tổng** |  | **100** |  |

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

## 4. Tiêu chí bắt buộc — Năm 2

| STT | Tiêu chí | Mức đánh giá | Điểm cho một thành tích | Ghi chú |
|---:|---|---|---:|---|
| 1 | Số tín chỉ đạt | >= 38 | 5 |  |
| 2 | Số tín chỉ không đạt | 0 | 5 |  |
| 3 | Điểm trung bình học lực (GPA) năm 2 | >= 3.2 | 30 |  |
| 4 | Điểm rèn luyện trung bình năm 2 | > 80 | 20 |  |
| 5 | Năng lực ngoại ngữ (Tiếng Anh) | >= 450 | 20 |  |
| 6 | Thành tích về nghiên cứu khoa học | 1 thành tích | 20 | 1 tiêu chí hoặc hơn 1 tiêu chí |
|  | **Tổng** |  | **100** |  |

**Quy tắc đã xác nhận — không rớt môn:** nếu `số tín chỉ không đạt = 0`, sinh viên được **cộng 5 điểm** cho tiêu chí này. Nếu có ít nhất một tín chỉ không đạt, tiêu chí nhận 0 điểm; đây không phải là cơ chế trừ điểm.

**Yêu cầu cấu hình:** điều kiện xét (mặc định: số tín chỉ không đạt bằng 0) và số điểm thưởng (mặc định: 5) phải do người có thẩm quyền cấu hình được theo phiên bản bộ quy tắc.

**Cần xác nhận:** cụm “1 tiêu chí hoặc hơn 1 tiêu chí” ở hàng nghiên cứu khoa học chưa xác định rõ cách cộng điểm khi có nhiều hơn một thành tích.

## 5. Tiêu chí ưu tiên — Năm 2

| STT | Tiêu chí | Mức đánh giá | Điểm cho một thành tích |
|---:|---|---|---:|
| 1 | Năng lực ngoại ngữ (Tiếng Anh) | >= 550 | 20 |
| 2 | Thành tích các cuộc thi chuyên ngành (Olympic Tin học sinh viên, ICPC, Olympic Toán học, Datathon, ...) (*) | Giấy khen | 20 |
| 3 | Thành tích về nghiên cứu khoa học (*) | Bài báo công bố hội nghị | 20 |
| 4 | Thành tích bồi dưỡng chuyên môn (các khóa học ngắn hạn online/offline) (*) | Chứng chỉ | 20 |
| 5 | Chứng chỉ ngoại ngữ khác | Chứng chỉ | 20 |
| 6 | Thành tích về phục vụ cộng đồng (Mùa hè xanh, Thiện nguyện, Tiếp sức mùa thi, ...) | Minh chứng | 10 |
|  | **Tổng ghi trong bảng** |  | **100** |

**Cần xác nhận bắt buộc:** sáu dòng trên cộng thành **110 điểm**, nhưng dòng tổng trong bảng ghi **100 điểm**. Trước khi cấu hình hệ thống, cần xác nhận điểm của từng tiêu chí hoặc quy tắc giới hạn tổng/cắt điểm.

## 6. Các quyết định nghiệp vụ cần chốt trước khi triển khai tự động

1. Việc áp dụng thang GPA này cho Năm 2 hay các chu kỳ khác.
2. Các bảng quy đổi thành tích, khóa học và ngoại ngữ thay thế hay bổ sung cho điểm của bảng ưu tiên.
3. Có cộng dồn nhiều thành tích trong cùng một tiêu chí không; nếu có, điểm trần của từng tiêu chí và toàn nhóm là bao nhiêu.
4. Cách xử lý tổng 110 điểm của tiêu chí ưu tiên Năm 2 trong khi bảng ghi tổng 100.
5. Danh sách chứng chỉ ngoại ngữ được chấp nhận, quy đổi cấp độ và thời hạn hiệu lực.
6. Phạm vi áp dụng và số lượng tệp minh chứng PDF tối đa 10 MB.

## 7. Yêu cầu vận hành hệ thống

- Lưu bộ quy tắc theo phiên bản; chu kỳ xét đã công bố phải gắn với phiên bản bất biến.
- **Không có điểm trần:** không giới hạn điểm GPA, điểm từng tiêu chí hoặc tổng điểm. Các thành tích hợp lệ được cộng dồn theo bộ quy tắc của chu kỳ.
- Xếp danh sách ứng viên theo **tổng điểm giảm dần** để phục vụ xét tuyển. Quy tắc xử lý các trường hợp bằng điểm vẫn cần được xác nhận riêng.
- Lưu từng khoản điểm: tiêu chí, thành tích/minh chứng được công nhận, quy tắc quy đổi khớp và điểm trao.
- Không tính điểm cho minh chứng chưa được phê duyệt.
- Không sửa lại điểm, hồ sơ minh chứng hoặc kết quả đã công bố; mọi điều chỉnh phải có lý do và nhật ký kiểm toán.

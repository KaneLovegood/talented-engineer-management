# OneUni UI Research & Implementation Guide

> **Mục đích:** Tài liệu tham chiếu UI/UX dành cho coding agents xây dựng ứng dụng quản lý giáo dục **lấy cảm hứng từ OneUni** (ứng dụng của ASCVN, `vn.com.oneuni`).
>
> **Cập nhật nghiên cứu:** 27/10/2026 · **Ngôn ngữ giao diện:** Tiếng Việt · **Phạm vi:** Mobile-first + hướng dẫn *chuyển thể* lên web/desktop.
>
> **Lưu ý quan trọng:** Đây **không phải** design system hoặc tài liệu kỹ thuật chính thức do OneUni/ASCVN phát hành. Màu HEX, kích thước, font và breakpoint bên dưới là **giá trị đề xuất được suy ra từ ảnh tham chiếu**, không phải thông số đã xác minh của sản phẩm gốc. Không tuyên bố giống 100% OneUni.

---

## 1. Quy tắc bắt buộc cho AI coding agents

Khi nhận một yêu cầu frontend liên quan đến ứng dụng giáo dục:

1. **Đầu phiên:** đọc project rules, `AGENTS.md`, workflow, tài liệu kiến trúc, design tokens và những file tham chiếu có sẵn.
2. **Trước khi code:** tìm component, layout, hook, utility, theme, icon và pattern **đã có trong repository**. Ưu tiên tái sử dụng / mở rộng thay vì tạo trùng.
3. **Xác định ngữ cảnh:** vai trò (`student`, `lecturer/staff`, `parent`), nền tảng (`mobile`, `responsive web`, `desktop`), màn hình và loại dữ liệu.
4. **Áp dụng giao diện OneUni theo thứ tự:** bố cục → cấu trúc thông tin → màu ngữ nghĩa → component → khoảng cách → icon → trạng thái tương tác.
5. **Dùng token**, không hardcode màu/kích thước rải rác. Nếu project đã có theme, map các token gợi ý trong tài liệu này sang theme hiện hữu; **không thay toàn bộ theme khi chưa cần**.
6. **Không tự thêm thư viện UI/icon/font** khi project đã có giải pháp tương đương. Tôn trọng stack và convention của project.
7. **Phân biệt quan sát và đề xuất:** những phần `[OBSERVED]` phản ánh ảnh giao diện công khai; `[RECOMMENDED]` là chuẩn triển khai đề xuất; `[ADAPTATION]` là phương án suy diễn cho web/desktop.
8. **Không sao chép trái phép** logo, artwork hoặc bộ icon độc quyền. Dùng nhận diện thương hiệu do chủ dự án cung cấp và dùng icon từ thư viện được phép.
9. **Kiểm tra** đầy đủ loading / empty / error / success / permission denied, responsive, a11y và trạng thái được chọn.
10. Khi có xung đột: **yêu cầu cụ thể của user > quy tắc project hiện có > tài liệu tham chiếu này** (trừ các yêu cầu an toàn, bảo mật hoặc accessibility cần tuân thủ).

**Definition of Done:** Không tạo component mới nếu có thể tái sử dụng; giao diện nhất quán các token; dữ liệu dễ quét; thao tác quan trọng rõ ràng; responsive và accessible; các state cần thiết đã được xử lý.

---

## 2. Nguồn nghiên cứu và giới hạn bằng chứng

| Nguồn | Bằng chứng khai thác | Độ tin cậy / giới hạn |
|---|---|---|
| [Google Play — OneUni](https://play.google.com/store/apps/details?id=vn.com.oneuni) | Tên ứng dụng, nhà phát triển ASCVN, các nhóm người dùng và danh sách chức năng | **Nguồn chính thức về sản phẩm/chức năng**; ảnh có thể thay đổi theo phiên bản |
| [Apple App Store — OneUni](https://apps.apple.com/vn/app/oneuni/id1673685126) | Vai trò và các tính năng chính | **Nguồn chính thức về sản phẩm/chức năng**; không cung cấp design tokens |
| [MWM Intelligence — OneUni UX insights](https://mwm.ai/apps/oneuni/1673685126) | Ảnh và phân tích 9 màn hình: chọn vai trò, dashboard, lịch, tài liệu, hồ sơ, tùy chỉnh, thông báo, hộp thư, tin tức | **Nguồn thứ cấp**, ảnh biên tập có nhãn *v1.5.7 — Aug 2026*; dùng để quan sát UI, không xem là tài liệu thiết kế chính thức |
| [ĐH Y Dược TP.HCM — Hướng dẫn OneUni](https://sv.ump.edu.vn/sinh-vien/tin-tuc/huong-dan-su-dung-one-uni.html?pIDDanhMuc=2) | Các chức năng sinh viên và việc vị trí chức năng có thể thay đổi theo phiên bản | **Nguồn trường sử dụng app**, hướng dẫn năm 2024, có thể khác phiên bản hiện tại |
| [HUIT — Hướng dẫn ứng dụng OneUni](https://its.huit.edu.vn/ho-tro-sinh-vien/cai-dat-phan-mem.html) | Ngữ cảnh triển khai OneUni trong trường đại học | Nguồn trường sử dụng; không phải chuẩn UI chính thức |

**Giới hạn:** Chưa có mã nguồn, Figma, bảng token hoặc tài liệu component chính thức của OneUni; chưa xác thực tương tác của mọi màn hình trực tiếp trong ứng dụng đăng nhập. Một số đơn vị giáo dục có cấu hình/tính năng khác nhau. Các ảnh được phân tích là ảnh màn hình mobile, **không đủ cơ sở để kết luận OneUni có cùng layout trên desktop**.

### 2.1. Ảnh màn hình tham khảo (MWM)

- [Chọn vai trò — Role-based access](https://fastly.mwm-storage.mwmcdn.com/raw_files/b6e748ce-558c-44c9-96ab-07f30be9fc91?format=webp&height=1200)
- [Dashboard sinh viên — Personalized dashboard](https://fastly.mwm-storage.mwmcdn.com/raw_files/0f1c28fb-af0f-409a-afaa-5c5862f4da8c?format=webp&height=1200)
- [Lịch tuần — Academic calendar](https://fastly.mwm-storage.mwmcdn.com/raw_files/bb2df115-0af0-4ca3-b271-8c6ede37e045?format=webp&height=1200)
- [Lưu trữ tài liệu — Document management](https://fastly.mwm-storage.mwmcdn.com/raw_files/3936def1-3b94-4ce1-a847-501135d28a55?format=webp&height=1200)
- [Cá nhân — Profile & settings](https://fastly.mwm-storage.mwmcdn.com/raw_files/a8f22754-c68f-4cc2-9302-ed80d05d07e8?format=webp&height=1200)
- [Tùy chỉnh tính năng — Feature customization](https://fastly.mwm-storage.mwmcdn.com/raw_files/b64c21b3-840e-4421-8ba8-dc7cf2ee5f67?format=webp&height=1200)
- [Thông báo — University notices](https://fastly.mwm-storage.mwmcdn.com/raw_files/513081a3-f0f0-4f44-88ac-58be6761ac21?format=webp&height=1200)
- [Hộp thư — Internal messaging](https://fastly.mwm-storage.mwmcdn.com/raw_files/9682eeda-abd4-4a08-b251-e098eeb9a233?format=webp&height=1200)
- [Tin tức — University news](https://fastly.mwm-storage.mwmcdn.com/raw_files/007e51f1-f856-4f2f-9500-5b0b82f77398?format=webp&height=1200)

> Agent nên xem ảnh tham khảo liên quan đến màn hình đang làm trước khi triển khai. Không nhầm **nền navy và chữ tiếng Anh của trang biên tập MWM** với giao diện thực tế bên trong ảnh điện thoại OneUni.

---

## 3. Phân tích visual style

### 3.1. Tinh thần thiết kế `[OBSERVED]`

- **Utility-first / academic management:** đặt dữ liệu học vụ và tác vụ trước yếu tố trang trí.
- **Brand blue:** header vùng trên màu xanh dương đậm, chữ và icon điều hướng màu trắng.
- **Light surface:** nội dung sử dụng nền trắng / xám rất nhạt; card trắng nổi nhẹ.
- **Information hierarchy:** tiêu đề màn hình rõ; nhãn section ngắn; metadata nhỏ và xám; link/action màu xanh.
- **Feature grid:** dashboard có ô chức năng dạng lưới (ảnh sinh viên thể hiện 4 cột × 2 hàng), biểu tượng nhiều màu và nhãn bên dưới.
- **Rounded cards:** thẻ nội dung bo góc vừa phải; khoảng trắng chia nhóm nội dung.
- **Fixed bottom navigation:** mobile có 4 mục; tên mục có thể thay đổi theo vai trò (ví dụ sinh viên: Trang chủ, Lịch học, Điểm danh, Cá nhân; màn hình nhân sự: Trang chủ, Lịch công tác, Tài nguyên, Cá nhân).
- **Color as semantics:** xanh dương cho thao tác chính; nhấn màu đỏ/vàng/xanh lá trên badge, icon và thanh đánh dấu lịch.
- **Touch-friendly:** danh sách/cell đủ lớn để chạm; các tác vụ thường gặp ở vị trí dễ tìm.

### 3.2. Bố cục màn hình `[OBSERVED]`

**Dashboard sinh viên**

```text
┌──────────────────────────────────┐
│ BLUE HEADER                      │
│ Avatar   Xin chào, ...      🔔   │
│ ┌──────────────────────────────┐ │
│ │ Lịch hôm nay                 │ │
│ │ Tóm tắt lịch học / lịch thi  │ │
│ └──────────────────────────────┘ │
├──────────────────────────────────┤
│ Chức năng             [Tùy chỉnh]│
│ [icon]  [icon]  [icon]  [icon]    │
│  label   label   label   label   │
│ [icon]  [icon]  [icon]  [icon]    │
│  label   label   label   label   │
│                                  │
│ Tin tức                 Xem tất cả│
│ [Image + title] [Image + title]  │
├──────────────────────────────────┤
│ Home      Lịch     Điểm danh  Me │
└──────────────────────────────────┘
```

**Màn hình danh sách:** header màu xanh chứa `Back` / tên màn hình / action; phía dưới là filter/search hoặc tabs (nếu có); phần thân gồm list/card; mỗi item có tiêu đề, metadata, badge và trạng thái.

**Màn hình lịch:** app bar xanh → lựa chọn `Ngày | Tuần | Tháng` → dải thứ/ngày → card sự kiện có thời gian, tiêu đề, địa điểm và vạch màu trạng thái bên trái.

### 3.3. Design tokens `[RECOMMENDED — approximate, NOT official]`

Đề xuất **light theme** làm mặc định vì đây là chế độ được quan sát. Điều chỉnh số liệu theo ảnh và theme của project khi triển khai.

| Token | Giá trị gợi ý | Mục đích |
|---|---|---|
| `--color-primary` | `#0864D9` | Nút, tab active, liên kết, selection |
| `--color-primary-dark` | `#0757B8` | Header sâu màu / pressed |
| `--color-primary-light` | `#E9F2FF` | Chip/filter/chọn nhẹ |
| `--color-surface` | `#FFFFFF` | Card, input, menu |
| `--color-background` | `#F5F6F9` | Nền ứng dụng |
| `--color-text` | `#202C40` | Tiêu đề / chữ chính |
| `--color-text-muted` | `#7D8898` | Metadata / mô tả |
| `--color-border` | `#E6E9EF` | Divider / input stroke |
| `--color-success` | `#1FAE67` | Hoàn tất / thành công |
| `--color-warning` | `#D89410` | Cảnh báo / chờ xử lý |
| `--color-danger` | `#E34255` | Khẩn / lỗi / hủy |
| `--color-info` | `#1976D2` | Thông tin chung |
| `--radius-sm` | `8px` | Input nhỏ, chip |
| `--radius-md` | `12px` | Row/card thông thường |
| `--radius-lg` | `16px` | Card lớn, panel |
| `--space-unit` | `4px` | Hệ spacing 4, 8, 12, 16, 20, 24, 32 |
| `--shadow-card` | `0 2px 12px rgba(27,47,79,.06)` | Card nhẹ, không shadow đậm |

**Quy tắc màu:** Blue là primary. Màu phụ chỉ dùng để phân loại tác vụ/trạng thái; không dùng một màu khác nhau tùy hứng cho toàn bộ card. Các trạng thái phải có **nhãn chữ** ngoài màu.

**Mẫu CSS token (chỉ khởi tạo khi project chưa có token tương đương):**

```css
:root {
  --color-primary: #0864d9;
  --color-primary-dark: #0757b8;
  --color-primary-light: #e9f2ff;
  --color-background: #f5f6f9;
  --color-surface: #fff;
  --color-text: #202c40;
  --color-text-muted: #7d8898;
  --color-border: #e6e9ef;
  --color-success: #1fae67;
  --color-warning: #d89410;
  --color-danger: #e34255;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --shadow-card: 0 2px 12px rgba(27, 47, 79, .06);
}
```

### 3.4. Typography `[RECOMMENDED]`

- Ưu tiên **font hệ thống** hoặc font sẵn có của project; fallback gợi ý: `Inter, Roboto, 'Noto Sans', system-ui, sans-serif`. Không xác nhận đây là font chính thức của OneUni.
- Mobile: title màn hình **20–24px / 600–700**, section heading **14–16px / 600**, body **14px / 400–500**, metadata **12–13px**.
- Desktop chuyển thể: page title **24–28px**, section **16–18px**, body **14–16px**.
- Line-height body **1.45–1.6**; ưu tiên 2 dòng có ellipsis/expand cho nhãn dài; không làm mất tên học phần, số tiền, hạn đóng phí.
- Không viết toàn bộ tiêu đề bằng chữ in hoa; tránh font trang trí, gradient text và shadow chữ nặng.

### 3.5. Spacing, radius, icon `[RECOMMENDED]`

- Horizontal gutter mobile: **16px**; khoảng cách giữa section: **20–24px**; nội dung card **12–16px**.
- Icon chức năng: **20–24px** nằm trong vòng tròn/ô sáng khoảng **44–52px**; nhãn ở dưới, căn giữa; giữ cùng kích thước trong một grid.
- Touch target tối thiểu **44×44 CSS px**; icon-only button luôn có accessible label.
- Stroke icon thống nhất (ví dụ Lucide nếu project dùng sẵn); không phối icon filled và outline một cách ngẫu nhiên.
- Border 1px trung tính; shadow rất nhẹ; tránh glassmorphism, neumorphism, gradient lớn hoặc hiệu ứng phát sáng không có ở ảnh tham chiếu.

---

## 4. Component patterns / cách code

| Component đề xuất | Đặc điểm OneUni quan sát được | Quy tắc triển khai |
|---|---|---|
| `AppHeader` | Header nền xanh, chữ trắng, back/action icon | Cấu hình `title`, `back`, `actions`, safe-area; không tạo header mới ở từng trang |
| `WelcomeHeader` | Avatar + lời chào + bell | Tên dài truncate đúng; notification count nếu có nguồn dữ liệu |
| `TodaySummaryCard` | Tóm tắt lịch hôm nay trên dashboard | Có state rỗng; phân biệt “không có lịch” với lỗi tải dữ liệu |
| `FeatureGrid` | 4 cột × 2 hàng shortcuts trên mobile tham chiếu | Render từ cấu hình phân quyền; icon/label/action thống nhất; responsive |
| `FeatureCustomizer` | List mục đã ghim / chưa ghim, add/remove và reorder | Giới hạn số mục ghim do sản phẩm quyết định; lưu theo tài khoản; keyboard alternative nếu drag |
| `BottomTabBar` | 4 tab icon + text, active màu xanh | Một nguồn config theo role; safe-area; không thêm mục ngoài màn hình |
| `SectionHeader` | Tiêu đề section + “Xem tất cả” | Tái sử dụng, nhất quán spacing |
| `InformationCard` | Card trắng bo góc / text / metadata | Variants; không hardcode height nếu dữ liệu dài |
| `StatusBadge` | Badge THÔNG BÁO CHUNG / QUAN TRỌNG / KHẨN / ƯU TIÊN | Màu + chữ + semantic mapping; hỗ trợ text dài |
| `AcademicCalendar` | Segmented ngày/tuần/tháng, week strip | Có ngày selected, hôm nay, event marker, prev/next tuần |
| `ScheduleEventCard` | Vạch màu trái; giờ, mô tả, địa điểm | Màu không phải tín hiệu duy nhất; hiển thị đầy đủ giờ và phòng |
| `NotificationCard` | Tiêu đề, relative time, tác giả, độ ưu tiên | Có trạng thái đọc/chưa đọc, attachment nếu backend hỗ trợ |
| `NewsCard` | Thumbnail + title; item nổi bật có ảnh lớn | Aspect ratio ổn định, ảnh placeholder, alt text |
| `SettingsList` | Row: icon trái, label, chevron/toggle phải | Có divider, loading, confirmation cho hành động nguy hiểm |
| `SearchBar` | Search trong hộp thư | Search thật hoặc filter thực; có clear/no-results; debounce khi cần |
| `DocumentCategoryTile` | Lưới 2 cột màu pastel và icon tròn | Màu theo nhóm tài liệu; không lạm dụng quá nhiều nhãn |

**Phân lớp khuyến nghị:** `layouts/` (shell), `components/ui/` (Button, Card, Badge, Input), `components/education/` (FeatureGrid, ScheduleEventCard, GradeSummary), `features/{grades,schedule,tuition,...}/` (logic, hooks, view), `theme/` (tokens). Chỉ áp dụng cấu trúc này nếu repository chưa có convention riêng.

### 4.1. Định nghĩa màu trạng thái thông báo `[RECOMMENDED mapping]`

| Trạng thái | Cách hiển thị đề xuất | Ý nghĩa |
|---|---|---|
| `general` | Nền xám nhạt, chữ xám đậm | Thông báo chung |
| `important` | Nền đỏ hồng nhạt, chữ đỏ | Quan trọng |
| `urgent` | Nền vàng/amber nhạt, chữ nâu đậm | Khẩn; thêm icon và text |
| `priority` | Nền xanh ngọc nhạt, chữ xanh đậm | Ưu tiên |

> Ảnh công khai cho thấy nhiều nhãn ưu tiên có màu khác nhau; **mapping CSS chính xác của app không được công bố**. Dùng bảng trên như quy ước thiết kế *của dự án mới*, không phải bảng màu chính thức.

### 4.2. Example: feature config thay vì duplicate markup `[RECOMMENDED]`

```ts
// Adapt to the project's existing types, icon registry, routes and permission model.
type Role = 'student' | 'staff' | 'parent';
type FeatureItem = {
  key: string;
  label: string;
  route: string;
  iconKey: string;
  roles: Role[];
};

export const educationFeatures: FeatureItem[] = [
  { key: 'grades', label: 'Xem điểm', route: '/grades', iconKey: 'graduation-cap', roles: ['student', 'parent'] },
  { key: 'tuition', label: 'Thanh toán học phí', route: '/tuition', iconKey: 'wallet', roles: ['student', 'parent'] },
  { key: 'schedule', label: 'Lịch học / lịch thi', route: '/schedule', iconKey: 'calendar-days', roles: ['student'] },
  { key: 'documents', label: 'Tài liệu', route: '/documents', iconKey: 'folder-open', roles: ['staff'] },
];

// Filter by BOTH role AND server-granted permissions; hiding UI alone is not authorization.
```

Không coi các route/icon ở ví dụ là route có thật của OneUni. Chúng chỉ minh họa cấu trúc dữ liệu để agent **không lặp code**.

---

## 5. Screen blueprints: những gì agent cần dựng

### 5.1. Chọn vai trò / Login `[OBSERVED + RECOMMENDED]`

- Full background xanh; dòng chào lớn và tên trường.
- Card chọn vai trò trắng bo góc, minh họa bên trái, nhãn đậm bên phải.
- Phần role hiển thị theo cách trường đã cấu hình (ví dụ sinh viên, cán bộ/giảng viên). Không mặc định rằng trường nào cũng có đủ các role trong một màn hình.
- Đăng nhập cần có: trạng thái gửi request, lỗi có thể hiểu, show/hide password, hỗ trợ quên mật khẩu **nếu backend có**; không đưa mật khẩu mặc định vào UI mẫu.

### 5.2. Dashboard sinh viên `[OBSERVED]`

- Vùng đầu màu xanh có avatar, lời chào, notification action.
- Card tóm tắt lịch hôm nay ưu tiên thông tin quan trọng.
- Section “Chức năng” với hành động “Tùy chỉnh”; shortcut grid 4 cột trên kích thước mobile khoảng 375–430px (chỉnh nếu tên quá dài).
- Section “Tin tức” có preview card hình ảnh; link “Xem tất cả”.
- Bottom tab bar 4 mục.
- Các chức năng được thấy trên mẫu: Xem điểm, Thanh toán học phí, Thành tích, Phiếu thu tổng hợp, Chương trình khung, Lịch học/lịch thi, Đề xuất biểu mẫu, Tất cả.

### 5.3. Lịch học, lịch thi / lịch công tác `[OBSERVED + ADAPTATION]`

- Header xanh; segmented `Ngày / Tuần / Tháng`; tuần có các ô thứ và ngày.
- Hôm nay/selected là nền xanh với chữ trắng; chấm nhỏ báo có lịch.
- Group events theo ngày; từng card có giờ, chủ đề, địa điểm, người phụ trách tùy loại lịch.
- Trên desktop (chuyển thể), có thể mở thành calendar grid hoặc agenda/table, **không khẳng định đây là giao diện desktop gốc**.
- Tránh chỉ biểu thị “trùng lịch”, “đã học”, “hủy” bằng màu; dùng text/badge.

### 5.4. Điểm / kết quả học tập `[FUNCTION CONFIRMED, LAYOUT RECOMMENDED]`

- Chọn năm học/học kỳ trước khi hiển thị.
- Tóm tắt chỉ số quan trọng (ví dụ GPA/tín chỉ nếu API có), phía dưới là học phần và điểm.
- Trên mobile ưu tiên list/card hoặc bảng cuộn ngang có chỉ dẫn; desktop dùng table có sticky header, filter và trạng thái.
- Điểm số, thang điểm, quy định đạt/trượt **phải lấy từ cấu hình trường**, không tự suy luận từ UI mẫu.

### 5.5. Học phí và thanh toán `[FUNCTION CONFIRMED, LAYOUT RECOMMENDED]`

- Tổng nợ / phải đóng / đã đóng theo học kỳ, các khoản phí và hạn thanh toán.
- Nút thanh toán nổi bật màu primary; xác nhận rõ trước khi chuyển sang cổng thanh toán.
- Các trạng thái `unpaid`, `pending`, `paid`, `failed` có text + màu + lịch sử.
- Không tự chế QR tài khoản ngân hàng, số tiền hay thông báo đã thanh toán; dùng dữ liệu API thực và xử lý an toàn.

### 5.6. Thông báo / Inbox `[OBSERVED]`

- Header xanh, search/action; list dọc thẻ trắng.
- Notification: title 1–2 dòng, time, tác giả, mức độ ưu tiên, thông tin phụ.
- Inbox: avatar chữ cái, sender, summary, timestamp, actions (ví dụ favorite) theo quyền.
- Có tìm kiếm, filter nếu cần; trạng thái chưa đọc phải dễ nhận biết.
- Không sao chép nguyên văn thông báo/tên người có trong ảnh tham chiếu làm dữ liệu production.

### 5.7. Tài liệu `[OBSERVED]`

- Header xanh có title và minh họa nhỏ.
- Lưới **2 cột** category cards màu pastel; mỗi card icon tròn nổi bật, tiêu đề, mô tả ngắn.
- Nhóm quan sát: tài liệu cá nhân, tài liệu chung, đã chia sẻ, được chia sẻ.
- Trên trang danh sách con: breadcrumb/back, search, type, permissions, empty/denied state.

### 5.8. Hồ sơ / Cài đặt `[OBSERVED]`

- Header xanh chứa avatar / họ tên / mã định danh (nếu được phép hiển thị).
- Settings card trắng liệt kê hàng với leading icon + chevron hoặc switch.
- Các mục quan sát: thông tin cá nhân, đổi mật khẩu, điều khoản, góp ý, thông báo, đăng xuất.
- Đăng xuất có xác nhận khi thực sự cần; không show dữ liệu nhạy cảm không cần thiết.

---

## 6. Responsive strategy

> `[ADAPTATION]` Các breakpoint bên dưới là **đề xuất khi xây ứng dụng responsive/web**. Không phải ảnh chụp hay thông số breakpoint chính thức của OneUni.

| Viewport | Layout đề xuất | Navigation |
|---|---|---|
| `< 640px` (mobile) | 1 cột content; feature grid 4 cột nếu đọc được, nếu không 3 cột; document tile 2 cột | Fixed bottom tabs, app header |
| `640–1023px` (tablet) | Card/list 2 cột khi hợp lý; max content width | Tabs/bottom nav hoặc top nav theo hệ thống hiện có |
| `>= 1024px` (desktop) | Shell 2 vùng: sidebar + main content; dashboard 2–3 vùng; data table | Sidebar + topbar **là chuyển thể đề xuất, không phải layout gốc đã quan sát** |

- Trên màn hình rộng **không kéo card 100% chiều ngang**; dùng container max-width khoảng `1200–1440px` tùy module.
- Dùng viewport/safe-area phù hợp; mobile bottom tabs không che danh sách hoặc CTA cuối trang.
- Không ép width 375px; kiểm tra ít nhất **320px, 375px, 430px, 768px, 1280px**.
- Dynamic text và tiếng Việt có dấu phải giữ layout ổn định; nhãn dài xuống dòng có kiểm soát.

---

## 7. Accessibility, states & performance

### Accessibility

- Mục tiêu tương phản **WCAG AA**: text thường ≥ 4.5:1, text lớn ≥ 3:1; **kiểm tra lại** palette đề xuất trước khi dùng trong production.
- Focus ring rõ; đầy đủ keyboard support trên web, screen reader label cho icon-only actions.
- Form có label/error text; alert có `role=alert` khi phù hợp.
- Không dùng màu sắc làm tín hiệu duy nhất. Hỗ trợ reduced motion; tránh animation không cần thiết.
- Dữ liệu học tập/tài chính cần format rõ số, đơn vị, timezone/ngày giờ.

### State coverage

Mỗi view có dữ liệu phải kiểm tra tối thiểu:

| State | Giao diện mong đợi |
|---|---|
| Loading | Skeleton/placeholder theo layout để tránh layout shift |
| Empty | Icon nhẹ, mô tả rõ “Chưa có lịch học” / “Chưa có thông báo” |
| Error | Thông báo dễ hiểu, nút thử lại khi hợp lý |
| Offline | Thể hiện dữ liệu stale/cached nếu có, không báo như dữ liệu mới |
| Success | Xác nhận hành động ngắn, rõ |
| Permission denied | Không hiện dữ liệu bị cấm, hiển thị hướng dẫn phù hợp |
| Long content | Text wrap/truncate có thể mở rộng, không tràn ô |

### Performance

- Pagination hoặc virtualized list nếu nhiều thông báo/học phần.
- Lazy-load hình ảnh tin tức; tránh tải tất cả ảnh trong dashboard ngay lập tức.
- Cache/filter theo học kỳ và user, đồng bộ tình trạng khi dữ liệu cập nhật.
- Không đổi bố cục khi dữ liệu đến trễ; luôn dự trù skeleton height.

---

## 8. DO / DON'T cho agent

| DO | DON'T |
|---|---|
| Tái sử dụng shell, card, badge, input, icon đã có | Viết lại bộ component mới cho từng màn hình |
| Dùng primary blue + nền sáng + card gọn | Dark dashboard, neon, glass blur nếu không được yêu cầu |
| Ưu tiên luồng công việc sinh viên/giảng viên | Trang trí quá nhiều làm che dữ liệu |
| Group dữ liệu theo thời gian / học kỳ / trạng thái | Đổ một danh sách dài không phân nhóm |
| Giữ action, nav và status nhất quán | Mỗi trang một kiểu navigation và nút khác nhau |
| Phân quyền rõ giữa student, staff, parent | Hiển thị chức năng không đúng role |
| Dùng token và test contrast | Coi bảng HEX trong tài liệu này là màu chính thức |
| Hỏi/tra project docs khi thiếu business rules | Tự đặt logic tính điểm, học phí, phân quyền |
| Dùng mock data có nhãn demo | Đưa thông tin cá nhân từ screenshot vào ứng dụng |
| Kiểm tra mobile lẫn desktop adaptation | Tưởng layout sidebar desktop là OneUni gốc |

---

## 9. Agent workflow khi implement một màn hình

```text
1. READ      Đọc AGENTS.md / rules / workflows / tài liệu dự án.
2. INSPECT   Tìm theme, tokens, routes, UI components, existing hooks/services.
3. REFER     Đọc mục màn hình liên quan ở README này + mở screenshot tương ứng.
4. PLAN      Xác định role, dữ liệu, screen states, components sẽ tái sử dụng.
5. BUILD     Implement mobile-first dùng design tokens/project components.
6. ADAPT     Chuyển thể tablet/desktop nếu dự án hỗ trợ.
7. VERIFY    Test responsive, accessibility, permission, data states.
8. REPORT    Ghi rõ phần nào dựa trên ảnh, phần nào là thiết kế đề xuất.
```

### Template hướng dẫn agent (copy vào task khi cần)

```text
Thiết kế/triển khai màn hình <TÊN MÀN HÌNH> cho ứng dụng quản lý giáo dục,
tham chiếu /README.md (OneUni UI Research & Implementation Guide).

- Trước khi code, đọc project rules, workflows, components và theme hiện có.
- Giữ tinh thần OneUni: header xanh, surface sáng, card gọn,
  icon/label rõ ràng, thao tác ưu tiên dữ liệu học vụ.
- Đọc đúng mục Screen blueprints và ảnh tham chiếu màn hình.
- Tái sử dụng components/tokens có sẵn; không tạo mới nếu không cần.
- Xử lý đầy đủ loading, empty, error, success và permission states.
- Responsive theo nền tảng của project, hỗ trợ a11y.
- Không tự suy đoán API, quy định học vụ, màu/token chính thức.
- Cuối task báo file thay đổi, component tái sử dụng, những khác biệt
  so với tham chiếu và kết quả kiểm thử.
```

### Checklist trước khi merge

- [ ] Đã kiểm tra file rules/workflows/docs đầu phiên.
- [ ] Đã tìm và ưu tiên reuse component/theme/hooks có sẵn.
- [ ] Đã xác định vai trò và xác thực quyền với backend.
- [ ] Đã xem ảnh tham chiếu màn hình liên quan.
- [ ] Header, các section, navigation, shortcuts và cards thống nhất.
- [ ] Dùng design tokens, không hardcode màu/khoảng cách hàng loạt.
- [ ] Nội dung tiếng Việt hiển thị và wrap tốt.
- [ ] Các trạng thái loading/empty/error/success/denied đúng.
- [ ] Không lộ dữ liệu cá nhân / tài chính / học vụ.
- [ ] Đã test keyboard/screen reader cơ bản và contrast.
- [ ] Đã test mobile và các breakpoint cần hỗ trợ.
- [ ] Đã phân biệt màn hình gốc đã quan sát và phần web/desktop suy diễn.

---

## 10. Quy ước cập nhật tài liệu

Khi có screenshot mới, Figma hoặc giao diện chạy thực tế do chủ dự án cung cấp:

1. Ghi lại **nguồn, ngày và phiên bản** vào Mục 2.
2. So sánh màn hình đang triển khai với tham chiếu mới.
3. Chuyển pattern từ `[RECOMMENDED]` sang `[OBSERVED]` **chỉ khi có bằng chứng**; không tự thay toàn bộ tokens.
4. Nếu project đã chuẩn hóa design system riêng, xem README này là **visual reference**, không phải source of truth thay thế.

**Tóm tắt một câu dành cho agent:** *Lấy OneUni làm tham chiếu về phong cách học vụ màu xanh, nền sáng, card gọn, dashboard chức năng và điều hướng rõ; triển khai bằng design system đang có của project, ưu tiên reuse, accessibility, phân quyền và các trạng thái dữ liệu.*

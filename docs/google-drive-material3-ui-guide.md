# Hướng dẫn Thiết kế Giao diện Chuẩn Google Drive (Material 3 Expressive)

Tài liệu này đúc kết toàn bộ nguyên lý thiết kế, cấu trúc phân vùng, hệ thống màu sắc và quy chuẩn component đã được áp dụng thành công khi remake các màn hình quản trị sang phong cách **Google Drive Web (Material 3 / Material You Expressive)**. Các phiên làm việc sau cần đối chiếu và tuân thủ các quy tắc này.

---

## 1. Triết lý Thiết kế Cốt lõi (Core Philosophy)

1. **Phân tầng tương phản dịu nhẹ (Tonal Layering thay vì Heavy Shadows):**
   - Google M3 không dùng drop shadow đen đậm hay đường viền sắc nét. Độ nổi (elevation) được tạo bằng các bề mặt có sắc thái màu dịu tăng dần (`surface`, `surface-container-low`, `surface-container`, `white`).
2. **Containerized Surfaces (Phân khu rõ ràng):**
   - Không để các thành phần nằm lơ lửng trên một trang trắng liền mạch. Mỗi khu vực chức năng (Tổng quan, Danh sách lớp, Đợt xét tuyển, v.v.) phải là một **Container khép kín** (`rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-5 sm:p-6`).
3. **Cấu trúc bo góc đặc trưng (Shape Language):**
   - Canvas bao ngoài: `rounded-2xl` (mobile) đến `rounded-[28px]` (desktop).
   - Container phân khu: `rounded-2xl`.
   - Card đối tượng / Thẻ thông tin: `rounded-2xl` hoặc `rounded-xl`.
   - Buttons, Chips, Badges, View Switchers: Bo tròn hoàn toàn dạng viên thuốc (`rounded-full`).
4. **Tối giản nhãn từ (Label Hygiene):**
   - Bỏ các chữ phụ thừa thãi, rườm rà (ví dụ: dùng *Khoa*, *Ngành*, *Khóa* thay vì *Khoa / Đơn vị*, *Ngành áp dụng*, *Khóa áp dụng*; bỏ *Sinh viên chính thức*, *Lớp sinh viên KSTN* nếu không mang thêm thông tin).

---

## 2. Quy tắc 3 Tầng Độ Cao (3-Layer Elevation Architecture)

Để đảm bảo trang web được chia khu dứt khoát, bắt mắt mà vẫn giữ vẻ thoáng đãng của Google UI:

| Tầng (Layer) | Vai trò | Màu nền | Viền & Bo góc | Mục đích |
|---|---|---|---|---|
| **Layer 0** | Page Canvas | `bg-[#F8FAFD]` (hoặc `bg-drive-bg`) | Không viền | Nền trang tổng thể, màu xám phấn nhẹ |
| **Layer 1** | Main Document Card | `bg-white` | `border border-slate-200/80`, `rounded-2xl sm:rounded-[28px]`, `shadow-2xs` | Tờ giấy làm việc chính (Sheet) |
| **Layer 2** | Section Containers (Phân khu) | `bg-[#F8FAFD]` | `border border-slate-200/80`, `rounded-2xl`, `p-4.5 sm:p-6`, `shadow-2xs` | Hộp đóng khung từng khu vực chức năng |
| **Layer 3** | Content Cards / Rows | `bg-white` | `border border-slate-200/70`, `rounded-2xl`, `shadow-2xs hover:shadow-xs hover:border-slate-300/80` | Thẻ lớp học, thẻ đợt, bảng danh sách |

---

## 3. Hệ thống Màu sắc & Tokens chuẩn Google Drive

```css
/* Bề mặt (Surfaces) */
--drive-bg: #F8FAFD;               /* Nền canvas dịu */
--drive-surface: #FFFFFF;          /* Mặt phẳng trắng tinh */
--drive-container: #F8FAFD;        /* Mặt container phân khu */
--drive-card: #F0F4F9;             /* Màu thẻ thứ cấp */
--drive-card-hover: #E9EEF6;       /* Màu hover thẻ */
--drive-border: #E2E8F0;           /* Viền slate-200/70 */

/* Màu chủ đạo (Brand Google Blue) */
--google-blue: #0B57D0;            /* Nút chính, text link, icon */
--google-blue-hover: #0842A0;      /* Hover nút chính */
--google-blue-container: #D3E3FD;  /* Nền chip active, pill indicator */
--google-blue-on-container: #041E49; /* Màu chữ trên nền container xanh */

/* Trạng thái (Status Tones) */
--emerald-badge-bg: #ECFDF5;       /* Xanh lá dịu cho trạng thái hoạt động */
--emerald-badge-text: #065F46;
--amber-badge-bg: #FFFBEB;         /* Vàng hổ phách cho trạng thái chờ */
--amber-badge-text: #92400E;
--rose-badge-bg: #FFF1F2;          /* Đỏ hồng cho trạng thái từ chối/cảnh báo */
--rose-badge-text: #9F1239;
```

---

## 4. Quy chuẩn Chi tiết cho từng Nhóm Component

### 4.1. Header & Điều hướng
- **Nút Back:** Hình tròn `size-10 rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors`.
- **Breadcrumb:** Phân cách bằng `ChevronRight` kích thước nhỏ `size-3 text-slate-400`, text `text-xs font-medium text-slate-500`.
- **Tiêu đề trang:** `text-2xl sm:text-3xl font-bold tracking-tight text-slate-900`.
- **Huy hiệu trạng thái:** M3 Tonal Chip bo tròn `rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800` có chấm tròn hiển thị trạng thái `size-2 rounded-full bg-emerald-500`.

### 4.2. Thanh tác vụ (Action Toolbar & Buttons)
- **Nút hành động chính (Primary Pill):**
  ```tsx
  <Button className="h-9 sm:h-10 rounded-full bg-[#0B57D0] px-4.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#0842A0] transition-colors">
    <Plus className="mr-1.5 size-4" /> Thao tác chính
  </Button>
  ```
- **Nút hành động phụ (Outlined Tonal Pill):**
  ```tsx
  <Button variant="outline" className="h-9 sm:h-10 rounded-full border border-slate-300/80 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors">
    <Edit3 className="mr-1.5 size-4 text-[#0B57D0]" /> Chỉnh sửa
  </Button>
  ```
- **Menu Dropdown (Thao tác khác):** Trigger dạng viên thuốc `rounded-full border border-slate-300/80 bg-white px-4 h-10`, menu popover bo tròn `rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg`.

### 4.3. Thẻ Thuộc tính Thông tin (Metadata Attribute Tiles)
- Đặt bên trong container `rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4.5 sm:p-5.5`.
- **Đồng nhất màu sắc icon:** Toàn bộ icon trong hàng thuộc tính sử dụng cùng kiểu hộp squircle Google Blue `size-9 rounded-lg bg-blue-50 text-[#0B57D0] flex items-center justify-center`. Tuyệt đối không phối mỗi thẻ một màu sặc sỡ (xanh, tím, vàng, xám) gây rối mắt.
- **Tiêu đề thẻ:** Ngắn gọn, in hoa, cỡ chữ nhỏ `text-[11px] font-semibold tracking-wider text-slate-500 uppercase`.
- **Giá trị:** In đậm rõ nét `text-sm font-bold text-slate-900`.
- **Mã định danh (Copy Button):** Tích hợp nút sao chép nhanh với icon đổi sang checkmark xanh trong 2 giây khi copy thành công.

### 4.4. Bộ Chuyển Đổi Chế Độ Xem (View Switcher Segmented Control)
Đặt ở góc phải thanh tiêu đề của từng Section (ngang hàng với tiêu đề, phân tách với danh sách bên dưới bằng đường kẻ mờ):
```tsx
<div
  role="group"
  aria-label="Chế độ hiển thị"
  className="flex items-center rounded-full border border-slate-300/80 bg-white p-0.5 shadow-2xs"
>
  <button
    type="button"
    onClick={() => setViewMode('list')}
    className={`flex size-8 items-center justify-center rounded-full transition-colors ${
      viewMode === 'list'
        ? 'bg-[#D3E3FD] text-[#041E49] font-semibold'
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <List className="size-4" />
  </button>
  <button
    type="button"
    onClick={() => setViewMode('grid')}
    className={`flex size-8 items-center justify-center rounded-full transition-colors ${
      viewMode === 'grid'
        ? 'bg-[#D3E3FD] text-[#041E49] font-semibold'
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <LayoutGrid className="size-4" />
  </button>
</div>
```

### 4.5. Thẻ Lưới Đối Tượng (Grid Folder/Class/Cycle Cards)
- **Đồng bộ kích thước (Symmetrical Sizing):** Mọi thẻ danh sách trong trang (Thẻ Lớp học, Thẻ Đợt xét tuyển, Thẻ Thư mục) phải có chung chiều cao, padding và cấu trúc phân chia để khi xếp lưới cạnh nhau không bị lệch nhịp.
- **Cấu trúc chuẩn:**
  1. **Phần đầu:** Squircle icon `size-10 rounded-xl bg-white text-[#0B57D0] shadow-2xs` + Tên đối tượng in đậm monospace/semi-bold + Dòng mô tả phụ (ví dụ: `Sĩ số: 20 / 30 SV` hoặc `Năm học: 2026-2027`).
  2. **Đường phân cách chân thẻ:** `border-t border-slate-200/70 pt-2.5 mt-3.5`.
  3. **Hành động chân thẻ:** Dòng liên kết text `Xem chi tiết...` màu xanh `#0B57D0` kèm icon `ArrowUpRight` có hiệu ứng trượt nhẹ khi hover `group-hover:translate-x-0.5 group-hover:-translate-y-0.5`.

### 4.6. Bảng Dạng Danh Sách (List Table Mode)
- Khung bảng: `overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs`.
- Header bảng: `bg-[#F0F4F9] border-b border-slate-200/70 px-4 py-3 text-xs font-semibold tracking-wider text-slate-600 uppercase`.
- Dòng dữ liệu: `px-4 py-3 text-xs sm:text-sm hover:bg-[#F0F4F9]/60 transition-colors border-t border-slate-100 flex items-center`.

---

## 5. Quy chuẩn Đáp ứng Đa Kích thước (Responsive Layout Rules)

| Kích thước (Viewport) | Layout Khối Lưới (Grid) | Bố trí Thuộc tính (Metadata) | Header & Actions |
|---|---|---|---|
| **1920w & 1536w** (Desktop lớn) | `xl:grid-cols-4` (4 cột cân xứng) | `grid-cols-4` (4 cột ngang) | Nút thao tác trải rộng, lề trang 32px |
| **1440w & 1024w** (Desktop / Laptop) | `lg:grid-cols-3` (3 cột) | `grid-cols-4` hoặc `grid-cols-2` | Giữ nguyên thanh công cụ hàng ngang |
| **768w** (Tablet) | `sm:grid-cols-2` (2 cột) | `sm:grid-cols-2` (2x2) | Header actions tự bọc dòng (wrap) nếu hẹp |
| **390w** (Mobile) | `grid-cols-1` (1 cột full-width) | `grid-cols-1` (danh sách dọc) | Padding `px-3`, nút chạm tối thiểu 40px |

---

## 6. Checklist Kiểm Thử Nhanh Trước Khi Bàn Giao

- [ ] **Quy tắc 500 dòng:** File code `.tsx` không vượt quá 500 dòng; nếu chạm ngưỡng cần tách các sub-component sang thư mục con `ui/`.
- [ ] **Kiểm tra phân khu:** Các section có nằm trong hộp `bg-[#F8FAFD] rounded-2xl border border-slate-200/80` hay không?
- [ ] **Kiểm tra tương phản thẻ:** Thẻ đối tượng bên trong container có nền `bg-white` để nổi bật trên nền `#F8FAFD` không?
- [ ] **Kiểm tra icon:** Màu nền icon của các thẻ thuộc tính có đồng nhất chuẩn Google Blue (`bg-blue-50 text-[#0B57D0]`) không?
- [ ] **Kiểm tra nút chuyển đổi:** Đã có bộ chuyển đổi `[ List | Grid ]` ở thanh tiêu đề chưa? Cả chế độ lưới và danh sách đều hoạt động trơn tru không?
- [ ] **Kiểm tra kích thước thẻ:** Thẻ của các section khác nhau có cùng kích thước và độ cao tương đương không?
- [ ] **Kiểm tra trên 390px:** Có bị vỡ viền ngang (horizontal scroll) ở màn hình điện thoại 390px không?

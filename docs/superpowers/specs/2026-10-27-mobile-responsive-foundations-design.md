# Thiết kế Kỹ thuật: Chuẩn hóa Responsive Mobile (Giai đoạn 1 - Nền tảng & Luồng Sinh viên)

## 1. Bối cảnh & Mục tiêu
- **Bối cảnh**: Hệ thống quản lý KSTN có nhiều trang dạng bảng dữ liệu rộng (`min-w-[700px]`, `min-w-[960px]`), thanh cuộn ngang gây vỡ bố cục và khó thao tác trên thiết bị di động (màn hình hẹp < 768px).
- **Mục tiêu**:
  - Chuẩn hóa trải nghiệm người dùng di động theo hướng **Adaptive Hybrid**: Desktop giữ nguyên bảng dữ liệu chi tiết, Mobile tự động chuyển đổi sang dạng thẻ (Card) trực quan.
  - Loại bỏ hoàn toàn thanh cuộn ngang toàn trang trên thiết bị di động.
  - Đảm bảo các nút tương tác đạt kích thước chạm tối thiểu (touch target >= 40px) chuẩn công thái học di động.

---

## 2. Phạm vi Giai đoạn 1
Giai đoạn 1 tập trung vào các trang cốt lõi của sinh viên (nhóm đối tượng truy cập bằng điện thoại nhiều nhất):

1. **Trang Danh sách hồ sơ xét tuyển** (`frontend/src/features/applications/components/student-applications-view.tsx`):
   - Desktop (`md:block`): Bảng dữ liệu 4 cột hiện tại.
   - Mobile (`block md:hidden`): Danh sách thẻ độc lập với thông tin đợt tuyển sinh, hạn nộp, trạng thái và nút xem/tiếp tục nộp hồ sơ.

2. **Bảng hồ sơ gần đây trên Dashboard sinh viên** (`frontend/src/features/dashboard/components/student-dashboard-table.tsx`):
   - Desktop (`md:table`): Bảng danh sách hồ sơ.
   - Mobile (`block md:hidden`): Thẻ gọn gàng kèm timeline, điểm đánh giá, trạng thái và điều hướng chạm trực tiếp.

3. **Danh sách kho thành tích cá nhân** (`frontend/src/features/achievements/components/achievements-list.tsx`):
   - Đồng bộ thẻ mobile: đưa 2 nút thao tác Chỉnh sửa (`Pencil`) và Xóa (`Trash2`) ra ngoài trực tiếp thay vì ẩn trong menu 3 chấm, tăng diện tích chạm.

---

## 3. Thiết kế Kỹ thuật Chi tiết

### 3.1 Pattern Adaptive Hybrid (Table ➔ Cards)
Cấu trúc chung cho danh sách dữ liệu:
```tsx
{/* Container */}
<div className="space-y-4">
  {/* Desktop View (ẩn trên mobile < 768px) */}
  <div className="hidden md:block overflow-x-auto">
    <table className="w-full ...">...</table>
  </div>

  {/* Mobile Cards View (hiển thị trên mobile < 768px) */}
  <div className="divide-y divide-slate-100 md:hidden">
    {items.map((item) => (
      <article
        key={item.id}
        onClick={() => handleSelect(item)}
        className="bg-surface active:bg-slate-50 p-4 transition-colors cursor-pointer"
      >
        <div className="flex items-start justify-between gap-3">
          <h4 className="font-semibold text-slate-900 text-sm">{item.title}</h4>
          {item.badge}
        </div>
        <div className="mt-2 space-y-1.5 text-xs text-slate-500">
          {/* Metadata */}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
          {/* Actions */}
        </div>
      </article>
    ))}
  </div>
</div>
```

### 3.2 Quy chuẩn Breakpoint & Spacing
- `sm`: 640px (điện thoại ngang / tablet nhỏ)
- `md`: 768px (ngưỡng chuyển đổi giữa Mobile Card và Desktop Table)
- `lg`: 1024px (desktop tiêu chuẩn)
- Padding container trên mobile: `p-3.5` hoặc `p-4`, tránh dùng lề cố định lớn.

---

## 4. Kế hoạch Kiểm thử & CI/CD
Tất cả các thay đổi phải tuân thủ nghiêm ngặt CI/CD-first rule theo `.github/workflows/ci-cd.yaml`:
1. `pnpm format:check` (kiểm tra định dạng Prettier)
2. `pnpm lint` (ESLint 0 errors)
3. `pnpm typecheck` (TypeScript không có lỗi kiểu)
4. `pnpm build` (Next.js build thành công)

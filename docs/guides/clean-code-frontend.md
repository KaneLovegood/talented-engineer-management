# 🚀 Bộ Quy Tắc Viết Code Sạch (Clean Code) Cho Next.js

Tài liệu này tổng hợp các tiêu chuẩn và best practices để xây dựng ứng dụng Next.js dễ bảo trì, dễ mở rộng và tối ưu hiệu năng.

---

## 1. 📁 Cấu trúc Thư mục (Project Structure)
Áp dụng nguyên tắc Single Responsibility (Đơn nhiệm) để chia nhỏ dự án:

- `src/app/`: Chứa các trang (pages), layouts và routing theo chuẩn App Router.
- `src/components/`: Nơi chứa giao diện UI.
  - `ui/`: Các component dùng chung (Button, Input...).
  - `features/`: Các component gắn với tính năng cụ thể.
  - `layouts/`: Các thành phần bố cục (Header, Footer, Sidebar).
- `src/lib/`: Các hàm tiện ích (utility functions) dùng chung toàn dự án.
- `src/hooks/`: Các Custom React hooks.
- `src/services/`: Logic gọi API và tương tác với các dịch vụ bên thứ ba.
- `src/types/`: Định nghĩa các Type/Interface của TypeScript.
- `src/constants/`: Các biến hằng số (config, thông báo...).
- `src/config/`: Các file cấu hình ứng dụng (môi trường, theme...).

---

## 2. 🧩 Nguyên tắc Thiết kế Component (Component Design)
- **Nhỏ gọn & Tập trung:** Mỗi component chỉ làm MỘT nhiệm vụ. Bắt buộc chia nhỏ nếu component vượt quá 200 dòng code hoặc ôm đồm quá nhiều logic (fetch data + quản lý state + render UI phức tạp).
- **Ưu tiên Server Components:** Mặc định sử dụng Server Components (từ Next.js 13+) để giảm tải bundle size gửi xuống client và tăng hiệu năng.
- **Client Components khi cần thiết:** Chỉ sử dụng `"use client"` khi component cần:
  - Tương tác với người dùng (onClick, onChange...).
  - Sử dụng browser APIs (window, localStorage...).
  - Sử dụng React hooks (useState, useEffect, useContext...).

---

## 3. 🔄 Xử lý Dữ liệu (Data Fetching)
- **Colocate Data Fetching:** Fetch dữ liệu ở nơi gần nhất với component sử dụng nó (ví dụ: fetch thẳng trong page) để code dễ đọc và Next.js dễ tối ưu cache.
- **Tách biệt logic API:** Không viết trực tiếp `fetch()` hay `axios` vào trong UI component. Hãy đưa chúng ra các hàm riêng biệt trong thư mục `src/services/`.

---

## 4. 🛡️ An toàn Dữ liệu với TypeScript (Type Safety)
- **Định nghĩa Type rõ ràng:** Mọi props, API response, và state đều phải được định nghĩa bằng Interface/Type. Không dùng `any`.
- **Type Guards:** Sử dụng các hàm kiểm tra type ở runtime (VD: `isUser(data)`) để đảm bảo dữ liệu nhận được từ API/User khớp với định nghĩa.

---

## 5. ⚠️ Quản lý Lỗi và Trạng thái Tải (Error & Loading)
- **Error Boundaries:** Luôn tạo file `error.tsx` ở các route quan trọng để bắt lỗi thanh lịch, tránh làm crash toàn bộ ứng dụng.
- **Loading States:** Sử dụng `loading.tsx` kết hợp với UI Skeleton để tăng trải nghiệm người dùng trong lúc chờ fetch dữ liệu.

---

## 6. 🧠 Tối ưu Logic & Custom Hooks
- **Đóng gói Logic:** Bất kỳ đoạn logic state hoặc side-effect nào phức tạp (hoặc lặp lại nhiều lần) đều phải được tách ra thành Custom Hook trong `src/hooks/` (VD: `useDebounce`, `useAuth`).

---

## 7. 🔐 Quản lý Biến Môi Trường (Environment Variables)
- **Validate lúc Build:** Xây dựng file `config/env.ts` (có thể dùng thư viện `zod`) để kiểm tra các biến môi trường bắt buộc có tồn tại và đúng định dạng không trước khi chạy app.
- **Bảo mật tuyệt đối:** KHÔNG BAO GIỜ hardcode các API key nhạy cảm. Chỉ những biến có tiền tố `NEXT_PUBLIC_` mới được phép sử dụng ở phía Client.

---

## 8. ⚡ Tối ưu Hiệu Năng (Performance Optimization)
- **Hình ảnh:** Bắt buộc sử dụng `<Image />` từ `next/image` thay vì thẻ `<img>` gốc để tự động tối ưu kích thước, định dạng (WebP/AVIF) và lazy load.
- **Code Splitting:** Dùng `next/dynamic` để import bất đồng bộ các component quá nặng (như thư viện biểu đồ, text editor) giúp giảm thời gian load trang ban đầu.

---

## 9. 📏 Công cụ và Quy chuẩn Code (Code Quality)
- **Format & Linting:** Bắt buộc cài đặt và chạy ESLint + Prettier trước khi commit code.
- **Quy tắc Đặt tên (Naming Conventions):**
  - **Components & Types/Interfaces:** `PascalCase` (VD: `UserProfile.tsx`, `ProductData`).
  - **Hooks:** `camelCase` với tiền tố "use" (VD: `usePagination.ts`).
  - **Hàm Utilities:** `camelCase` (VD: `calculateTotal.ts`).
  - **Hằng số:** `UPPER_SNAKE_CASE` (VD: `MAX_UPLOAD_SIZE`).
- **Tài liệu hóa (Documentation):** Viết code tự giải thích (Self-documenting). Chỉ dùng comment (JSDoc) cho những hàm logic nghiệp vụ phức tạp để mô tả tham số và giá trị trả về.
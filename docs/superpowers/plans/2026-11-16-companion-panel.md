# Companion Panel (Bảng tiện ích bên phải kiểu Drive) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm thanh tiện ích dọc bên phải dashboard (Lịch, Ghi chú, Nhiệm vụ, Liên lạc) có ngăn trượt nội dung và nút ẩn/hiện, dữ liệu cá nhân lưu ở backend theo từng tài khoản.

**Architecture:** Backend thêm module NestJS độc lập `user-workspace` gồm 4 collection Mongo riêng theo `userId`, mỗi tài nguyên một service + controller; Lịch và Liên lạc là dữ liệu hybrid (mốc đợt xét tuyển / danh bạ cán bộ của hệ thống + dữ liệu cá nhân). Frontend thêm feature `companion-panel` gồm rail 56px, drawer 360px đẩy nội dung (giống Drive), trạng thái lưu bằng zustand `persist`, dữ liệu qua React Query.

**Tech Stack:** NestJS 11 + `@nestjs/mongoose`, class-validator, Jest (backend); Next.js 16, React Query 5, zustand 5, lucide-react, Vitest (frontend).

**Spec:** Mục "Thiết kế đã chốt" ngay bên dưới (thống nhất trong hội thoại ngày 2026-11-16: phương án 1, dữ liệu hybrid, áp dụng cho mọi vai trò).

---

## Thiết kế đã chốt

| Chủ đề | Quyết định |
|---|---|
| Đối tượng | Mọi người dùng đã đăng nhập (sinh viên và cán bộ). Dữ liệu cá nhân chỉ chủ sở hữu thấy. |
| Hiển thị | Chỉ từ breakpoint `lg` (≥1024px). Dưới `lg` không render (sinh viên mobile đã có bottom nav). |
| Rail | Cố định bên phải, `top-16` (dưới header), rộng `3.5rem`. 4 icon + nút `>` ẩn rail ở đáy. |
| Ẩn/hiện | Khi ẩn: rail và drawer biến mất, hiện nút tròn nổi `<` góc dưới phải. Phím tắt `Alt+A` bật/tắt. |
| Drawer | Mở khi bấm icon, rộng `22.5rem`, nằm bên trái rail, **đẩy** nội dung (không phủ). Bấm lại icon đang mở hoặc nút `X` để đóng. |
| Biến CSS | `--companion-width`: ẩn = `0px`, chỉ rail = `3.5rem`, rail + drawer = `26rem`. |
| Lưu trạng thái | `isRailHidden`, `activeTool` lưu `localStorage` key `kstn-companion-panel`. |
| Lịch | Xem theo ngày (giống Drive), nút Hôm nay / ‹ / ›. Gộp mốc đợt xét tuyển + sự kiện cá nhân; thêm/xóa sự kiện cá nhân. |
| Mốc đợt | Đợt `status ∈ {IN_PROGRESS, ENDED}`, `deletedAt = null`; 4 mốc: `applicationStartAt` "Mở nhận hồ sơ", `applicationEndAt` "Hạn nộp hồ sơ", `reviewStartAt` "Bắt đầu xét duyệt", `reviewEndAt` "Kết thúc xét duyệt". Tiêu đề: `"<nhãn> · <cycle.name>"`. |
| Ghi chú | Tạo/sửa/xóa, ghim, 6 màu: `default, yellow, green, blue, purple, rose`. Ghim lên đầu, rồi `updatedAt` giảm dần. |
| Nhiệm vụ | Tạo, tick hoàn thành, đặt hạn, xóa. Thứ tự: chưa xong trước; trong nhóm theo `dueDate` tăng dần (null cuối), rồi `createdAt`. Không có kéo-thả (YAGNI). |
| Liên lạc | "Hệ thống": user `status = ACTIVE` có `role ∈ {KSTN_PROGRAM_COORDINATOR, FACULTY_ADMINISTRATOR, ACADEMIC_AFFAIRS_REPRESENTATIVE, MAJOR_HEAD}` (tên, email, vai trò). "Cá nhân": thêm/xóa. Tìm kiếm `q` theo tên/email. Nút copy email + `mailto:`. |
| Giới hạn | 200 ghi chú, 500 nhiệm vụ, 500 sự kiện, 200 liên hệ mỗi user. Khoảng lịch tối đa 62 ngày. |

> **Câu hỏi mở (không chặn):** Sinh viên có nên chỉ thấy mốc của đợt thuộc chương trình/ngành của mình? Bản này hiển thị mọi đợt `IN_PROGRESS/ENDED` (tên đợt không nhạy cảm). Nếu cần lọc, sửa duy nhất `CalendarService.listCycleMilestones`.

## Global Constraints

- Mỗi file code ≤ 500 dòng (AGENTS.md).
- Không commit trừ khi người dùng yêu cầu; không tự chạy test/lint/build sau khi code trừ khi người dùng yêu cầu (PROJECT_MAP). Các bước "Run" bên dưới chỉ thực hiện khi được yêu cầu.
- Backend: route prefix `/api` toàn cục; controller dùng `@UseGuards(AccessTokenGuard, RolesGuard)` và `@CurrentUser() user: AuthUser`; mọi truy vấn lọc theo `userId: user.id`.
- Backend: `_id` kiểu `String` default `uuidv7` (giống `notification.schema.ts`); `timestamps: true, versionKey: false`.
- Backend: lỗi dùng `NotFoundDomainError(ErrorCode.NOT_FOUND, ...)`, `ValidationDomainError(ErrorCode.VALIDATION_FAILED, ...)` từ `common/errors/domain.error.ts`. Thông báo tiếng Việt.
- Backend: DTO dùng class-validator (validation toàn cục `whitelist` + `forbidNonWhitelisted`).
- Frontend: đọc `frontend/DESIGN.md` và `docs/google-drive-material3-ui-guide.md` trước khi làm UI; dùng token có sẵn (`bg-surface`, `text-fg-muted`, `hover:bg-surface-3`, `focus-visible:ring-surface-tint/40`, `rounded-full` cho nút), `SimpleTooltip` từ `@/components/ui/tooltip`, `Button` từ `@/components/ui`, `notification` từ `@/lib/notification`.
- Frontend: HTTP qua `apiClient` từ `@/features/auth/api/auth.api` (đã xử lý cookie/CSRF).
- Accessibility: mọi nút icon có `aria-label`; rail là `nav aria-label="Tiện ích"`; drawer là `aside aria-label="<tên tiện ích>"`; Esc đóng drawer.

## Review Focus

1. **Truy cập chéo tài khoản** — PATCH/DELETE với `id` của người khác phải trả 404, không sửa được → test `rejects other user's note` (Task 2), tương tự Task 3, 5.
2. **Khoảng ngày lịch sai** — `to <= from` hoặc > 62 ngày → 400 VALIDATION_FAILED → test trong Task 4.
3. **Sự kiện có `endTime < startTime`** → 400 → test trong Task 4.
4. **Nội dung chỉ khoảng trắng** (ghi chú, nhiệm vụ) → bị chặn bởi `@Transform(trim)` + `@IsNotEmpty` → test DTO trong Task 2, 3.
5. **Ký tự regex trong ô tìm danh bạ** (vd `a.*(`) không được làm lỗi query hay khớp sai → escape → test trong Task 5.

---

## File Structure

**Backend — tạo mới `backend/src/user-workspace/`:**

| File | Trách nhiệm |
|---|---|
| `schemas/user-note.schema.ts` | `UserNoteEntity` (collection `user_notes`) |
| `schemas/user-task.schema.ts` | `UserTaskEntity` (`user_tasks`) |
| `schemas/user-event.schema.ts` | `UserEventEntity` (`user_events`) |
| `schemas/user-contact.schema.ts` | `UserContactEntity` (`user_contacts`) |
| `dto/note.dto.ts` | `CreateNoteDto`, `UpdateNoteDto` |
| `dto/task.dto.ts` | `CreateTaskDto`, `UpdateTaskDto` |
| `dto/calendar.dto.ts` | `CalendarRangeQueryDto`, `CreateEventDto` |
| `dto/contact.dto.ts` | `ContactsQueryDto`, `CreateContactDto` |
| `user-workspace.types.ts` | Kiểu response + hằng số giới hạn |
| `services/notes.service.ts` (+ `.spec.ts`) | CRUD ghi chú |
| `services/tasks.service.ts` (+ `.spec.ts`) | CRUD nhiệm vụ |
| `services/calendar.service.ts` (+ `.spec.ts`) | Gộp mốc đợt + sự kiện cá nhân |
| `services/contacts.service.ts` (+ `.spec.ts`) | Gộp danh bạ hệ thống + cá nhân |
| `controllers/notes.controller.ts` | `/user-workspace/notes` |
| `controllers/tasks.controller.ts` | `/user-workspace/tasks` |
| `controllers/calendar.controller.ts` | `/user-workspace/calendar`, `/user-workspace/events` |
| `controllers/contacts.controller.ts` | `/user-workspace/contacts` |
| `user-workspace.module.ts` | Đăng ký model, controller, service |

**Backend — sửa:** `backend/src/app.module.ts` (import `UserWorkspaceModule`).

**Frontend — tạo mới `frontend/src/features/companion-panel/`:**

| File | Trách nhiệm |
|---|---|
| `types/companion.types.ts` | Kiểu dữ liệu khớp response backend |
| `api/companion.api.ts` | Hàm gọi API |
| `stores/companion-panel.store.ts` | zustand persist: `isRailHidden`, `activeTool` |
| `lib/companion-width.ts` (+ `.test.ts`) | Tính `--companion-width` |
| `lib/task-order.ts` (+ `.test.ts`) | Sắp xếp nhiệm vụ |
| `lib/calendar-day.ts` (+ `.test.ts`) | Khoảng ngày, xếp sự kiện theo giờ |
| `hooks/use-companion-notes.ts` | Query + mutation ghi chú |
| `hooks/use-companion-tasks.ts` | Query + mutation nhiệm vụ |
| `hooks/use-companion-calendar.ts` | Query lịch theo ngày + mutation sự kiện |
| `hooks/use-companion-contacts.ts` | Query danh bạ + mutation |
| `components/companion-panel.tsx` | Ghép rail + drawer + reveal button, set biến CSS, phím tắt |
| `components/companion-rail.tsx` | Thanh icon dọc |
| `components/companion-drawer.tsx` | Khung drawer chung (header, nút đóng, slot nội dung) |
| `components/companion-reveal-button.tsx` | Nút nổi `<` khi rail ẩn |
| `components/panels/calendar-panel.tsx` | Nội dung Lịch |
| `components/panels/notes-panel.tsx` | Nội dung Ghi chú |
| `components/panels/tasks-panel.tsx` | Nội dung Nhiệm vụ |
| `components/panels/contacts-panel.tsx` | Nội dung Liên lạc |

**Frontend — sửa:** `frontend/src/features/dashboard/components/page-shell.tsx`, `frontend/src/app/globals.css`, `.agents/PROJECT_MAP.md` (thêm một dòng điều hướng).

---

## Task 1: Schemas, types và khung module backend

> Backend Tasks 1–5: đã thêm source và test ngày 2026-11-16; các bước chạy kiểm tra chưa thực hiện theo Global Constraints. Bàn giao chi tiết: [`../../handoffs/2026-11-16-companion-panel-backend.md`](../../handoffs/2026-11-16-companion-panel-backend.md). Frontend Tasks 6–10 chưa thực hiện.
>
> Ruling: Dùng `ValidateIf(value !== undefined)` cho optional field không nullable, thay cho `IsOptional` vốn bỏ qua cả null — tránh lưu null vào title/content/boolean. Chi phí: client gửi null cho các field này nhận 400, cần bỏ field nếu không sửa.
>
> Ruling: Bổ sung quotaSlot nội bộ và unique index theo user cho bốn collection — count rồi create riêng lẻ không bảo đảm quota khi có request đồng thời. Chi phí: thêm index/đọc slot và phụ thuộc index được tạo thành công; response HTTP không đổi.
>
> Ruling: Theo yêu cầu repo/kế hoạch, không chạy RED/GREEN/test/lint/typecheck/build, không commit và thực hiện trong worktree hiện tại; giữ nguyên frontend đang sửa. Chi phí: source và test mới chưa có bằng chứng chạy thực tế.
>
> Ruling: Giữ biên lịch inclusive, sự kiện bằng giờ bắt đầu/kết thúc và Mongo null-first tasks đúng kế hoạch; frontend xử lý biên ngày/null-last theo tài liệu bàn giao. Chi phí: frontend cần thực hiện các bước chuyển đổi đã nêu để hiển thị đúng.
>
> Final review: review source độc lập phát hiện race quota; đã bổ sung helper slot + unique index + test mô phỏng, chưa chạy RED/GREEN. Helper test đã chuyển vào `backend/test/helpers/` để không phát hành cùng source production.
>
> Final: minor (deferred): kiểm thử cách ly/concurrency hiện dùng mock; chưa thử MongoDB hoặc HTTP thực tế. ISO form mà Date parser không hỗ trợ vẫn dựa vào casting Mongoose cho dueDate task. Các điểm này đã ghi trong tài liệu bàn giao; không khẳng định test/build pass.

**Files:**
- Create: 4 file `schemas/*.schema.ts`, `user-workspace.types.ts`, `user-workspace.module.ts`
- Modify: `backend/src/app.module.ts` (thêm vào mảng `imports` sau `NotificationsModule`)

**Interfaces — Produces:**

```ts
// schemas (mọi entity: _id: string uuidv7, userId: string (index), createdAt, updatedAt)
UserNoteEntity    { title: string (default '', max 200, trim); content: string (required, max 5000, trim);
                    color: NoteColor (default 'default'); isPinned: boolean (default false) }
UserTaskEntity    { title: string (required, max 300, trim); dueDate: Date | null; isCompleted: boolean (default false, index);
                    completedAt: Date | null }
UserEventEntity   { title: string (required, max 200, trim); startTime: Date (required, index); endTime: Date (required);
                    location: string | null (max 300) }
UserContactEntity { name: string (required, max 120, trim); email: string | null; phone: string | null;
                    role: string | null (max 120); department: string | null (max 120) }
// index phức hợp: { userId: 1, updatedAt: -1 } (note), { userId: 1, isCompleted: 1 } (task),
// { userId: 1, startTime: 1 } (event), { userId: 1, name: 1 } (contact)

// user-workspace.types.ts
export const NOTE_COLORS = ['default','yellow','green','blue','purple','rose'] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];
export const WORKSPACE_LIMITS = { notes: 200, tasks: 500, events: 500, contacts: 200, calendarRangeDays: 62 } as const;
export interface NoteResponse { id; title; content; color: NoteColor; isPinned; createdAt: string; updatedAt: string }
export interface TaskResponse { id; title; dueDate: string | null; isCompleted; completedAt: string | null; createdAt: string }
export type CalendarItemSource = 'PERSONAL' | 'CYCLE';
export interface CalendarItemResponse { id: string; source: CalendarItemSource; title: string; startTime: string;
  endTime: string; location: string | null; cycleId: string | null }
export interface SystemContactResponse { id: string; name: string; email: string; role: RoleCode }
export interface PersonalContactResponse { id; name; email: string | null; phone: string | null; role: string | null; department: string | null }
export interface ContactsResponse { system: SystemContactResponse[]; personal: PersonalContactResponse[] }
```

Module đăng ký `MongooseModule.forFeature` cho 4 entity mới + `EvaluationCycleEntity` (`achievements/schemas/program-cycle.schema`) + `AuthUserEntity` (`auth/schemas/auth-user.schema`); `imports: [AuthModule]`. Controller/service sẽ được thêm vào mảng ở các task sau.

- [x] **Step 1:** Tạo 4 schema theo đúng field/giới hạn trên, mẫu theo `notifications/notification.schema.ts`.
- [x] **Step 2:** Tạo `user-workspace.types.ts`, `user-workspace.module.ts`, thêm `UserWorkspaceModule` vào `app.module.ts`.
- [ ] **Step 3 (khi được yêu cầu):** `cd backend; npx tsc --noEmit -p tsconfig.json` → không lỗi.

---

## Task 2: Notes API

**Files:** Create `dto/note.dto.ts`, `services/notes.service.ts`, `services/notes.service.spec.ts`, `controllers/notes.controller.ts`; Modify `user-workspace.module.ts`.

**Interfaces:**
- Consumes: `UserNoteEntity`, `NoteResponse`, `NOTE_COLORS`, `WORKSPACE_LIMITS` (Task 1)
- Produces (HTTP):
  - `GET /api/user-workspace/notes` → `NoteResponse[]` (ghim trước, rồi `updatedAt` giảm dần)
  - `POST /api/user-workspace/notes` body `CreateNoteDto { title?: string; content: string; color?: NoteColor; isPinned?: boolean }` → `NoteResponse`
  - `PATCH /api/user-workspace/notes/:id` body `UpdateNoteDto` (mọi field optional) → `NoteResponse`
  - `DELETE /api/user-workspace/notes/:id` → `void`
- Service: `list(user: AuthUser)`, `create(user, dto)`, `update(user, id, dto)`, `remove(user, id)`

DTO: `content` có `@Transform(({ value }) => typeof value === 'string' ? value.trim() : value)`, `@IsString() @IsNotEmpty() @MaxLength(5000)`; `title` `@IsOptional() @IsString() @MaxLength(200)`; `color` `@IsOptional() @IsIn(NOTE_COLORS)`; `isPinned` `@IsOptional() @IsBoolean()`.

- [x] **Step 1: Viết test** `notes.service.spec.ts` (mock model như `notifications.service.spec.ts`):

```ts
it('lists only the current user notes, pinned first then newest', ...)
  // expect(model.find).toHaveBeenCalledWith({ userId: 'u1' }); expect sort({ isPinned: -1, updatedAt: -1 }); limit(200)
it('creates a note owned by the current user', ...)
  // expect(model.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', content: 'Họp KSTN' }))
it('rejects creating beyond 200 notes', ...)
  // countDocuments → 200; await expect(create).rejects.toBeInstanceOf(ValidationDomainError)
it("rejects other user's note on update", ...)
  // findOneAndUpdate({ _id: 'n1', userId: 'u1' }, ...) → null; rejects.toBeInstanceOf(NotFoundDomainError)
it("rejects other user's note on delete", ...)
  // deleteOne → { deletedCount: 0 }; rejects NotFoundDomainError
```

Và test DTO (cùng file hoặc `dto/note.dto.spec.ts`): `validate(plainToInstance(CreateNoteDto, { content: '   ' }))` có lỗi ở `content`; `{ content: 'x', color: 'orange' }` có lỗi ở `color`.

- [ ] **Step 2 (khi được yêu cầu):** `cd backend; npx jest src/user-workspace/services/notes.service.spec.ts` → FAIL.
- [x] **Step 3:** Cài đặt DTO, service, controller (`@Controller('user-workspace/notes')`, guard như Global Constraints); đăng ký trong module. Map entity → `NoteResponse` bằng hàm `toNoteResponse(doc)` nội bộ service.
- [ ] **Step 4 (khi được yêu cầu):** chạy lại → PASS.

---

## Task 3: Tasks API

**Files:** Create `dto/task.dto.ts`, `services/tasks.service.ts`, `services/tasks.service.spec.ts`, `controllers/tasks.controller.ts`; Modify module.

**Interfaces — Produces (HTTP):**
- `GET /api/user-workspace/tasks` → `TaskResponse[]` sort `{ isCompleted: 1, dueDate: 1, createdAt: 1 }` (frontend sắp lại null-dueDate xuống cuối, xem Task 7)
- `POST /api/user-workspace/tasks` body `CreateTaskDto { title: string; dueDate?: string | null }` (`@IsISO8601()` khi có) → `TaskResponse`
- `PATCH /api/user-workspace/tasks/:id` body `UpdateTaskDto { title?; dueDate?: string | null; isCompleted?: boolean }` → `TaskResponse`
- `DELETE /api/user-workspace/tasks/:id` → `void`
- Service: `list`, `create`, `update`, `remove` (chữ ký như Task 2)

Quy tắc: `isCompleted: true` → set `completedAt = now`; `isCompleted: false` → `completedAt = null`.

- [x] **Step 1: Viết test** `tasks.service.spec.ts`:

```ts
it('sets completedAt when a task is completed', ...)
  // update(user, 't1', { isCompleted: true }) → $set chứa { isCompleted: true, completedAt: expect.any(Date) }
it('clears completedAt when a task is reopened', ...)
  // { isCompleted: false } → $set chứa { completedAt: null }
it('rejects creating beyond 500 tasks', ...)            // ValidationDomainError
it("rejects other user's task on update and delete", ...) // NotFoundDomainError, filter có userId: 'u1'
```

DTO test: `{ title: '  ' }` lỗi `title`; `{ title: 'a', dueDate: 'hôm nay' }` lỗi `dueDate`.

- [ ] **Step 2 (khi được yêu cầu):** `npx jest src/user-workspace/services/tasks.service.spec.ts` → FAIL.
- [x] **Step 3:** Cài đặt DTO, service, controller, đăng ký module.
- [ ] **Step 4 (khi được yêu cầu):** PASS.

---

## Task 4: Calendar API (hybrid)

**Files:** Create `dto/calendar.dto.ts`, `services/calendar.service.ts`, `services/calendar.service.spec.ts`, `controllers/calendar.controller.ts`; Modify module.

**Interfaces — Produces (HTTP):**
- `GET /api/user-workspace/calendar?from=<ISO>&to=<ISO>` → `{ items: CalendarItemResponse[] }` sắp theo `startTime` tăng dần
- `POST /api/user-workspace/events` body `CreateEventDto { title: string; startTime: string; endTime: string; location?: string | null }` → `CalendarItemResponse` (`source: 'PERSONAL'`)
- `DELETE /api/user-workspace/events/:id` → `void`
- Service: `listRange(user: AuthUser, from: Date, to: Date): Promise<CalendarItemResponse[]>`, `listCycleMilestones(from: Date, to: Date): Promise<CalendarItemResponse[]>`, `createEvent(user, dto)`, `removeEvent(user, id)`

Thuật toán `listCycleMilestones`:
1. Query `EvaluationCycleEntity` `{ deletedAt: null, status: { $in: ['IN_PROGRESS','ENDED'] }, $or: [ mỗi field mốc ∈ [from, to] ] }`, `select('name applicationStartAt applicationEndAt reviewStartAt reviewEndAt')`, `lean()`.
2. Với mỗi đợt, sinh item cho từng mốc nằm trong `[from, to]`: `id = "cycle:<cycleId>:<field>"`, `source: 'CYCLE'`, `startTime = endTime = mốc`, `location: null`, `cycleId`, tiêu đề theo bảng "Thiết kế đã chốt".

Sự kiện cá nhân giao khoảng: `{ userId, startTime: { $lt: to }, endTime: { $gte: from } }`.

Validation (trong service, ném `ValidationDomainError`): `to <= from` → "Khoảng thời gian không hợp lệ."; `to - from > 62 ngày` → "Chỉ xem tối đa 62 ngày."; `endTime < startTime` → "Thời gian kết thúc phải sau thời gian bắt đầu."; quá 500 sự kiện → lỗi giới hạn.

- [x] **Step 1: Viết test** `calendar.service.spec.ts`:

```ts
it('maps cycle milestones inside the range with Vietnamese labels', ...)
  // cycle { _id:'c1', name:'Đợt 1 2026', applicationEndAt: 2026-11-20T10:00Z, các mốc khác ngoài khoảng }
  // range 2026-11-16..2026-11-23 → đúng 1 item:
  // { id:'cycle:c1:applicationEndAt', source:'CYCLE', title:'Hạn nộp hồ sơ · Đợt 1 2026',
  //   startTime:'2026-11-20T10:00:00.000Z', endTime:'2026-11-20T10:00:00.000Z', cycleId:'c1', location:null }
it('merges personal events and milestones sorted by startTime', ...)
it('queries only non-deleted IN_PROGRESS/ENDED cycles', ...)
  // expect(cycleModel.find).toHaveBeenCalledWith(expect.objectContaining({ deletedAt: null, status: { $in: ['IN_PROGRESS','ENDED'] } }))
it('rejects a range where to <= from', ...)        // ValidationDomainError
it('rejects a range longer than 62 days', ...)     // ValidationDomainError
it('rejects an event ending before it starts', ...) // ValidationDomainError
it("rejects deleting other user's event", ...)     // NotFoundDomainError
```

- [ ] **Step 2 (khi được yêu cầu):** FAIL.
- [x] **Step 3:** Cài đặt DTO (`@IsISO8601()` cho `from`, `to`, `startTime`, `endTime`), service, controller (một controller `@Controller('user-workspace')` với `@Get('calendar')`, `@Post('events')`, `@Delete('events/:id')`), đăng ký module.
- [ ] **Step 4 (khi được yêu cầu):** PASS.

---

## Task 5: Contacts API (hybrid)

**Files:** Create `dto/contact.dto.ts`, `services/contacts.service.ts`, `services/contacts.service.spec.ts`, `controllers/contacts.controller.ts`; Modify module.

**Interfaces — Produces (HTTP):**
- `GET /api/user-workspace/contacts?q=<string, optional, max 100>` → `ContactsResponse`
- `POST /api/user-workspace/contacts` body `CreateContactDto { name: string; email?: string | null (@IsEmail); phone?: string | null (max 30); role?: string | null; department?: string | null }` → `PersonalContactResponse`
- `DELETE /api/user-workspace/contacts/:id` → `void`
- Service: `list(user: AuthUser, q?: string)`, `create(user, dto)`, `remove(user, id)`
- Hằng số trong service: `SYSTEM_CONTACT_ROLES = ['KSTN_PROGRAM_COORDINATOR','FACULTY_ADMINISTRATOR','ACADEMIC_AFFAIRS_REPRESENTATIVE','MAJOR_HEAD'] as const`

Truy vấn hệ thống: `AuthUserEntity.find({ status: 'ACTIVE', role: { $in: SYSTEM_CONTACT_ROLES }, ...(q && { $or: [{ name: rx }, { institutionalEmail: rx }] }) })`, `select('name institutionalEmail role')`, `sort({ name: 1 })`, `limit(50)`, loại chính user hiện tại (`_id: { $ne: user.id }`). `rx = new RegExp(escapeRegex(q.trim()), 'i')` với `escapeRegex = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')`. Danh bạ cá nhân lọc cùng `rx` trên `name`/`email`, `limit(200)`. Tuyệt đối không trả `passwordHash` hay trường khác.

- [x] **Step 1: Viết test** `contacts.service.spec.ts`:

```ts
it('returns active staff contacts with only name, email and role', ...)
  // kết quả system[0] toEqual({ id:'s1', name:'Trần Thư Ký', email:'thuky@iuh.edu.vn', role:'KSTN_PROGRAM_COORDINATOR' })
it('escapes regex characters in the search query', ...)
  // list(user, 'a.*(') → regex truyền vào find có source 'a\\.\\*\\(' ; không ném lỗi
it('returns only the current user personal contacts', ...) // find filter có userId: 'u1'
it('rejects creating beyond 200 contacts', ...)            // ValidationDomainError
it("rejects deleting other user's contact", ...)           // NotFoundDomainError
```

- [ ] **Step 2 (khi được yêu cầu):** FAIL.
- [x] **Step 3:** Cài đặt DTO, service, controller, đăng ký module.
- [ ] **Step 4 (khi được yêu cầu):** PASS; thêm `cd backend; npm run lint` nếu được yêu cầu.

---

## Task 6: Frontend types, API client, store và tính độ rộng

**Files:** Create `types/companion.types.ts`, `api/companion.api.ts`, `stores/companion-panel.store.ts`, `lib/companion-width.ts`, `lib/companion-width.test.ts`.

**Interfaces — Produces:**

```ts
// types: bản sao frontend của các *Response ở Task 1 (đổi tên bỏ hậu tố Response):
// CompanionNote, CompanionTask, CalendarItem, SystemContact, PersonalContact, CompanionContacts, NoteColor
export type CompanionTool = 'calendar' | 'notes' | 'tasks' | 'contacts';

// api (mẫu theo notifications.api.ts)
fetchNotes(): Promise<CompanionNote[]>
createNote(input: { title?: string; content: string; color?: NoteColor; isPinned?: boolean }): Promise<CompanionNote>
updateNote(id: string, input: Partial<{ title: string; content: string; color: NoteColor; isPinned: boolean }>): Promise<CompanionNote>
deleteNote(id: string): Promise<void>
fetchTasks(): Promise<CompanionTask[]>
createTask(input: { title: string; dueDate?: string | null }): Promise<CompanionTask>
updateTask(id: string, input: Partial<{ title: string; dueDate: string | null; isCompleted: boolean }>): Promise<CompanionTask>
deleteTask(id: string): Promise<void>
fetchCalendar(from: string, to: string): Promise<CalendarItem[]>   // trả response.data.items
createEvent(input: { title: string; startTime: string; endTime: string; location?: string | null }): Promise<CalendarItem>
deleteEvent(id: string): Promise<void>
fetchContacts(q?: string): Promise<CompanionContacts>
createContact(input: { name: string; email?: string | null; phone?: string | null; role?: string | null; department?: string | null }): Promise<PersonalContact>
deleteContact(id: string): Promise<void>

// store (zustand + persist, name 'kstn-companion-panel', persist cả 2 field)
interface CompanionPanelState {
  activeTool: CompanionTool | null;   // default null
  isRailHidden: boolean;              // default false
  openTool(tool: CompanionTool): void;   // bấm lại tool đang mở → null
  closeDrawer(): void;
  toggleRail(): void;                    // ẩn rail thì cũng set activeTool = null
}
export const useCompanionPanelStore

// lib/companion-width.ts
export const COMPANION_RAIL_WIDTH = '3.5rem';
export const COMPANION_EXPANDED_WIDTH = '26rem';
export function getCompanionWidth(state: { isRailHidden: boolean; activeTool: CompanionTool | null }): string
```

- [ ] **Step 1: Viết test** `companion-width.test.ts`:

```ts
expect(getCompanionWidth({ isRailHidden: true, activeTool: 'notes' })).toBe('0px');
expect(getCompanionWidth({ isRailHidden: false, activeTool: null })).toBe('3.5rem');
expect(getCompanionWidth({ isRailHidden: false, activeTool: 'calendar' })).toBe('26rem');
```

Kèm test store (cùng file hoặc `companion-panel.store.test.ts`): `openTool('notes')` hai lần → `activeTool === null`; `openTool('tasks'); toggleRail()` → `isRailHidden === true && activeTool === null`.

- [ ] **Step 2 (khi được yêu cầu):** `cd frontend; npx vitest run --project unit src/features/companion-panel` → FAIL.
- [ ] **Step 3:** Cài đặt types, api, store, `getCompanionWidth`.
- [ ] **Step 4 (khi được yêu cầu):** PASS.

---

## Task 7: Hooks dữ liệu + logic thuần (sắp xếp nhiệm vụ, ngày lịch)

**Files:** Create `lib/task-order.ts`, `lib/task-order.test.ts`, `lib/calendar-day.ts`, `lib/calendar-day.test.ts`, 4 file `hooks/use-companion-*.ts`.

**Interfaces — Produces:**

```ts
// lib/task-order.ts
export function sortTasks(tasks: CompanionTask[]): CompanionTask[]
// chưa xong trước; cùng nhóm: dueDate tăng dần, null cuối; hòa thì createdAt tăng dần. Không mutate input.

// lib/calendar-day.ts
export function getDayRange(day: Date): { from: string; to: string }  // 00:00 local → 00:00 ngày sau, dạng ISO
export function splitDayItems(items: CalendarItem[]): { milestones: CalendarItem[]; timed: CalendarItem[] }
// milestones = source 'CYCLE' (hiện dải "Mốc đợt" phía trên lưới giờ); timed = PERSONAL, giữ thứ tự startTime

// hooks — query keys cố định:
// ['companion','notes'] | ['companion','tasks'] | ['companion','calendar', from] | ['companion','contacts', q]
useCompanionNotes(enabled: boolean) => { notes, isLoading, create, update, remove }
useCompanionTasks(enabled: boolean) => { tasks /* đã sortTasks */, isLoading, create, update, remove }
useCompanionCalendar(day: Date, enabled: boolean) => { milestones, timed, isLoading, createEvent, removeEvent }
useCompanionContacts(q: string, enabled: boolean) => { system, personal, isLoading, create, remove }
```

Mutation: `onSuccess` → `invalidateQueries` đúng key; `onError` → `notification.error(getErrorMessage(err))` (dùng helper sẵn có trong `@/lib/api-error` — kiểm tra tên export trước khi dùng). `enabled` = tool tương ứng đang mở (chỉ tải khi cần). `staleTime: 30_000`. Tasks dùng optimistic update cho toggle `isCompleted` (`onMutate` setQueryData, rollback ở `onError`).

- [ ] **Step 1: Viết test**:

```ts
// task-order.test.ts
it('puts incomplete tasks first, then by due date with null last', ...)
  // input [done(d1), open(null), open('2026-11-20'), open('2026-11-18')]
  // → ids ['open-18','open-20','open-null','done-d1']
it('does not mutate the input array', ...)

// calendar-day.test.ts
it('returns a local-midnight to next-midnight range', ...)
  // getDayRange(new Date(2026, 10, 16, 15, 30)) → from === new Date(2026,10,16).toISOString(), to === new Date(2026,10,17).toISOString()
it('separates cycle milestones from personal events', ...)
```

- [ ] **Step 2 (khi được yêu cầu):** `npx vitest run --project unit src/features/companion-panel/lib` → FAIL.
- [ ] **Step 3:** Cài đặt `sortTasks`, `getDayRange`, `splitDayItems`, 4 hooks.
- [ ] **Step 4 (khi được yêu cầu):** PASS.

---

## Task 8: Khung UI — rail, drawer, nút thò/thụt, tích hợp shell

**Files:** Create `components/companion-panel.tsx`, `companion-rail.tsx`, `companion-drawer.tsx`, `companion-reveal-button.tsx`; Modify `features/dashboard/components/page-shell.tsx`, `app/globals.css`, `.agents/PROJECT_MAP.md`.

**Interfaces:**
- Consumes: `useCompanionPanelStore`, `getCompanionWidth` (Task 6)
- Produces:
  - `CompanionPanel(): JSX.Element` — không props; render `null` dưới `lg` qua class `hidden lg:block`.
  - `CompanionRail({ activeTool, onSelect, onHide })`
  - `CompanionDrawer({ title: string; onClose: () => void; children: ReactNode })`
  - `CompanionRevealButton({ onReveal })`

Chi tiết:
- **Tool config** (trong `companion-rail.tsx`): `calendar` → `CalendarDays` "Lịch" màu icon `text-[#1a73e8]`; `notes` → `Lightbulb` "Ghi chú" `text-[#f9ab00]`; `tasks` → `CircleCheck` "Nhiệm vụ" `text-[#1a73e8]`; `contacts` → `UserRound` "Liên lạc" `text-[#1a73e8]`. (Đây là màu thương hiệu riêng của rail giống Drive; khai báo một lần thành hằng `COMPANION_TOOLS`.)
- **Rail:** `fixed right-0 top-16 bottom-0 z-30 w-14 flex flex-col items-center gap-2 py-3 bg-bg`. Nút icon `size-10 rounded-full hover:bg-surface-3`; active: `bg-[#d3e3fd]` + `aria-pressed="true"`. Đường kẻ `w-6 border-t border-line` sau 4 icon. Đáy: nút `ChevronRight` `aria-label="Ẩn bảng điều khiển bên"`, tooltip `"Ẩn bảng điều khiển bên (Alt+A)"`. Mọi nút có `SimpleTooltip side="left"`.
- **Drawer:** `fixed top-16 bottom-4 right-14 z-30 w-[22.5rem] rounded-[28px] bg-surface border border-line/70 shadow-2xs flex flex-col`, header: nhãn nhỏ in hoa (`text-[11px] font-semibold tracking-wider uppercase text-fg-subtle`) + nút `X` `aria-label="Đóng"`; thân `flex-1 overflow-y-auto`. Hiệu ứng `animate-in slide-in-from-right-4 fade-in duration-150`.
- **Reveal button:** `fixed bottom-4 right-4 z-30 size-10 rounded-full bg-surface border border-line shadow-xs` icon `ChevronLeft`, `aria-label="Hiện bảng điều khiển bên"`, tooltip kèm `(Alt+A)`.
- **CompanionPanel:** `useEffect` set `document.documentElement.style.setProperty('--companion-width', getCompanionWidth(state))` và reset `'0px'` khi unmount; `keydown` listener: `Alt+A` (`e.altKey && e.code === 'KeyA'`) → `toggleRail()` + `preventDefault`; `Escape` khi drawer mở → `closeDrawer()`. Render panel tương ứng `activeTool` (các panel tạm là placeholder cho tới Task 9–10).
- **page-shell.tsx:** thêm `<CompanionPanel />` ngay sau `<DashboardSidebar … />`.
- **globals.css:** thêm

```css
@media (min-width: 1024px) {
  .dashboard-page-shell main {
    padding-right: var(--companion-width, 0px);
    transition: padding-right 200ms ease-in-out;
  }
}
```

  Kiểm tra: nếu trang nào đặt `lg:pr-*` riêng trên `<main>` thì Tailwind thắng do specificity utility — grep `lg:pr-` trong `<main` của `features/**/components/*-view.tsx` và báo lại nếu có.
- **PROJECT_MAP.md:** thêm dòng bảng "Companion panel (Lịch/Ghi chú/Nhiệm vụ/Liên lạc)" → `frontend/src/features/companion-panel/` | `backend/src/user-workspace/`.

- [ ] **Step 1:** Cài đặt 4 component + sửa shell, CSS, PROJECT_MAP.
- [ ] **Step 2 (khi được yêu cầu):** `cd frontend; npx tsc --noEmit` → không lỗi.
- [ ] **Step 3 (thủ công):** Ở 1440px: rail hiện bên phải dưới header; bấm Lịch → drawer mở, nội dung trang co lại không bị che; bấm lại → đóng; `>` → rail ẩn, nút `<` hiện, nội dung giãn full; `Alt+A` bật/tắt; reload giữ trạng thái; Tab tới được mọi nút, focus ring hiện. Ở 768px và 390px: không có rail, layout cũ không đổi.

---

## Task 9: Panel Ghi chú và Nhiệm vụ

**Files:** Create `components/panels/notes-panel.tsx`, `components/panels/tasks-panel.tsx`; Modify `companion-panel.tsx` (thay placeholder).

**Interfaces — Consumes:** `useCompanionNotes`, `useCompanionTasks` (Task 7).

Hành vi:
- **Ghi chú:** ô "Tạo ghi chú…" (`textarea`, Enter+Ctrl hoặc nút "Lưu" để tạo; ô tiêu đề hiện khi focus). Danh sách thẻ `rounded-2xl` nền theo màu (map `NoteColor` → class pastel trong một hằng `NOTE_COLOR_CLASSES` trong file; `default` = `bg-surface`). Mỗi thẻ: nút ghim (`Pin`/`PinOff`, `aria-pressed`), chọn màu (6 chấm tròn `aria-label="Màu <tên>"`), sửa inline (click thẻ → textarea, blur lưu nếu thay đổi), xóa (`Trash2`). Nhóm "Đã ghim" phía trên nếu có.
- **Nhiệm vụ:** nút "+ Thêm nhiệm vụ" mở dòng nhập (tiêu đề + `input type="date"` tùy chọn, Enter tạo). Danh sách: checkbox tròn (`role="checkbox" aria-checked`), tiêu đề (gạch ngang khi xong), hạn hiển thị `dd/MM` và chữ đỏ (`text-danger`) nếu quá hạn & chưa xong, nút xóa khi hover/focus. Nhóm "Đã hoàn thành (n)" thu gọn được ở cuối.
- Trạng thái rỗng: icon + câu ngắn ("Chưa có ghi chú", "Chưa có nhiệm vụ"). Đang tải: 3 skeleton `animate-pulse`.

- [ ] **Step 1:** Cài đặt 2 panel, nối vào `CompanionPanel`.
- [ ] **Step 2 (thủ công):** tạo/sửa/ghim/đổi màu/xóa ghi chú; tạo nhiệm vụ có hạn và không hạn, tick → xuống nhóm hoàn thành, bỏ tick → quay lại; reload dữ liệu còn; đăng nhập tài khoản khác không thấy dữ liệu.

---

## Task 10: Panel Lịch và Liên lạc

**Files:** Create `components/panels/calendar-panel.tsx`, `components/panels/contacts-panel.tsx`; Modify `companion-panel.tsx`.

**Interfaces — Consumes:** `useCompanionCalendar`, `useCompanionContacts`, `getDayRange`, `splitDayItems` (Task 7).

Hành vi:
- **Lịch:** header ngày dạng `"Thứ 2, 16 thg 11"` (`Intl.DateTimeFormat('vi-VN', { weekday: 'short', day: 'numeric', month: 'short' })`), nút "Hôm nay" (pill outline), `‹` `›` đổi ngày (`aria-label="Ngày trước"/"Ngày sau"`). Dải "Mốc đợt xét tuyển" (chip `rounded-full bg-[#d3e3fd] text-[#041e49]`, hiện giờ `HH:mm` + tiêu đề) phía trên. Lưới 24 giờ (mỗi giờ cao `3rem`, nhãn `1 AM…`/dùng `HH:00`), sự kiện cá nhân là khối tuyệt đối theo `top = phút bắt đầu / 60 * 3rem`, `height = max(thời lượng, 30 phút)`; sự kiện chồng nhau hiển thị cạnh nhau tối đa 2 cột, quá thì xếp chồng (không cần thuật toán phức tạp). Khi mở ngày hôm nay, tự cuộn tới giờ hiện tại và vẽ vạch đỏ giờ hiện tại. Nút "+ Sự kiện" mở form nhỏ (tiêu đề, giờ bắt đầu, giờ kết thúc, địa điểm). Click sự kiện cá nhân → popover có nút Xóa; mốc đợt chỉ xem.
- **Liên lạc:** ô tìm kiếm (debounce 300ms) → `q`. Hai nhóm: "Ban điều hành KSTN" (system; avatar chữ cái đầu, tên, nhãn vai trò tiếng Việt — map `RoleCode` → nhãn, kiểm tra map sẵn có trong `features/roles` trước khi tạo mới) và "Liên hệ của tôi" (personal; nút xóa). Mỗi dòng: nút copy email (icon đổi sang `Check` 2 giây, theo guide §4.3) và link `mailto:`. Nút "+ Thêm liên hệ" mở form (tên bắt buộc, email, SĐT, vai trò, đơn vị).

- [ ] **Step 1:** Cài đặt 2 panel, nối vào `CompanionPanel`.
- [ ] **Step 2 (thủ công):** ngày có mốc đợt hiển thị chip đúng giờ; thêm sự kiện 09:00–10:30 hiển thị đúng vị trí; giờ kết thúc trước giờ bắt đầu → toast lỗi; chuyển ngày bằng ‹ ›; tìm "nguyễn" lọc đúng; gõ `a.*(` không lỗi; copy email đổi icon.

---

## Task 11: Rà soát cuối

- [ ] **Step 1:** Kiểm tra mọi file mới ≤ 500 dòng (`Get-ChildItem -Recurse backend/src/user-workspace, frontend/src/features/companion-panel -File | % { "{0} {1}" -f (Get-Content $_).Count, $_.Name }`).
- [ ] **Step 2 (khi được yêu cầu):** backend `npm run lint` + `npx jest src/user-workspace`; frontend `npm run lint` + `npx tsc --noEmit` + `npx vitest run --project unit src/features/companion-panel`.
- [ ] **Step 3:** Kiểm tra thủ công dark mode (theme toggle ở header) — rail/drawer dùng token nên phải đổi màu theo; chỉ màu icon thương hiệu giữ nguyên.
- [ ] **Step 4:** Báo cáo cho người dùng; **không commit** trừ khi được yêu cầu.

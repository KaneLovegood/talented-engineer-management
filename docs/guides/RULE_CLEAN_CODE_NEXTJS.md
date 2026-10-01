# Bộ Quy Tắc Viết Code Sạch Cho Next.js
## Strict & Clean Architecture

> Bộ quy tắc này áp dụng cho Next.js App Router + React + TypeScript production code.
>
> Mục tiêu: rõ ràng boundary, hạn chế accidental complexity, kiểm soát Server/Client rendering, predictable data flow và tránh premature optimization.

---

## 0. Thang mức ưu tiên

Mỗi rule bên dưới được gắn một mức ưu tiên. Mức ưu tiên quyết định **cách xử lý khi vi phạm** trong code review và CI.

| Mức | Tên | Ý nghĩa | Xử lý khi vi phạm |
|---|---|---|---|
| 🔴 **P0** | Blocker | Ảnh hưởng bảo mật, lộ dữ liệu, hoặc phá vỡ correctness | **Chặn merge.** Không có ngoại lệ nếu không có ADR |
| 🟠 **P1** | High | Bắt buộc, ảnh hưởng lớn tới maintainability/data flow | **Chặn merge**, ngoại lệ chỉ khi có comment giải thích + reviewer đồng ý |
| 🟡 **P2** | Medium | Nên tuân theo, vi phạm gây nợ kỹ thuật | Reviewer **yêu cầu sửa**, có thể tạo ticket sửa sau |
| 🟢 **P3** | Low | Khuyến nghị, best practice, tối ưu | Reviewer **gợi ý**, không chặn merge |

### Bảng tổng hợp

| # | Rule | Mức | Enforce bằng |
|---|---|---|---|
| 1 | Project structure theo feature | 🟡 P2 | Code review |
| 2 | Dependency direction giữa feature | 🟠 P1 | `eslint-plugin-boundaries`, `import/no-cycle` |
| 3 | Server/Client boundary | 🟠 P1 | Code review, bundle analysis |
| 4 | Component design | 🟡 P2 | Code review |
| 5 | Data fetching qua service/query layer | 🟠 P1 | Code review, ESLint restricted imports |
| 6 | Không lưu derived state | 🟠 P1 | `react-hooks` lint + review |
| 7 | `useEffect` discipline | 🟠 P1 | `react-hooks/exhaustive-deps` + review |
| 8 | `useMemo` discipline | 🟢 P3 | Code review |
| 9 | `useCallback` discipline | 🟢 P3 | Code review |
| 10 | Custom hooks | 🟡 P2 | Code review |
| 11 | Type safety + runtime validation | 🟠 P1 | `tsc --strict`, ESLint `no-explicit-any` |
| 12 | Forms & validation (schema) | 🟠 P1 | Code review |
| 13 | Error handling | 🟠 P1 | Code review |
| 13.1 | Xử lý lỗi theo `ERROR_CODE` định nghĩa trước, không magic string | 🟠 P1 | Code review + ESLint |
| 14 | Environment variables & secrets | 🔴 P0 | Env schema, secret scanning |
| 14.1 | Không fallback/default ngầm cho env (`env.CODE \|\| "code"`) | 🔴 P0 | ESLint `no-restricted-syntax` + schema không `.default()` |
| 15 | Performance (image, code splitting) | 🟡 P2 | Lighthouse, bundle analysis |
| 16 | Rerender discipline | 🟢 P3 | Profiler |
| 17 | API & service layer | 🟠 P1 | Code review |
| 18 | Constants, không magic values | 🟡 P2 | ESLint `no-magic-numbers` (chọn lọc) |
| 19 | Naming convention | 🟢 P3 | ESLint naming rule |
| 20 | Comments & documentation | 🟢 P3 | Code review |
| 21 | Code quality gate trong CI | 🟠 P1 | CI pipeline |
| 21.1 | Git Hygiene: Cấm commit file không rõ nguồn gốc, rác OS, binary lạ | 🔴 P0 | Pre-commit/push hook + PR review checklist |
| 22 | Thứ tự ưu tiên khi quyết định | 🟢 P3 | Nguyên tắc chung |
| 23 | Nguyên tắc tổng quát | 🟢 P3 | Nguyên tắc chung |

> Ghi chú: rule có thể **nâng mức** theo ngữ cảnh. Ví dụ rule 3 (Server/Client) nâng lên P0 nếu Client Component vô tình import code chứa secret hoặc DB access; rule 12 nâng lên P0 nếu form liên quan thanh toán/phân quyền mà thiếu validation phía server.

---

## 1. Project Structure — 🟡 P2

Ưu tiên tổ chức code theo feature/domain thay vì gom mọi thứ theo technical type.

Ví dụ:

```text
src/
├── app/
│
├── features/
│   ├── auth/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── schemas/
│   │   └── types/
│   │
│   ├── achievements/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── types/
│   │
│   └── applications/
│
├── components/
│   └── ui/
│
├── lib/
├── config/
└── constants/
```

### Nguyên tắc

- `app/`: routing, layouts, pages, route handlers.
- `features/`: business features.
- `components/ui/`: primitive/shared UI components.
- `lib/`: generic utilities/infrastructure helpers.
- `config/`: application configuration.
- `constants/`: constants dùng chung.

Không tạo folder chỉ để "đủ kiến trúc". Folder phải có responsibility rõ ràng.

**❌ Không nên — gom theo loại kỹ thuật, toàn bộ app trộn lẫn**

```text
src/
├── components/   # 150 file của mọi feature trộn lẫn
├── hooks/        # useAchievementForm cạnh useAuth cạnh useCart
├── services/
└── types/
```

**✅ Nên — mỗi feature tự chứa những gì nó cần, page chỉ ráp lại**

```tsx
// app/(dashboard)/achievements/page.tsx  — chỉ routing + ráp feature
import { AchievementTable } from "@/features/achievements/components/AchievementTable";
import { achievementsService } from "@/features/achievements/services/achievementsService";

export default async function AchievementsPage() {
  const achievements = await achievementsService.list();
  return <AchievementTable data={achievements} />;
}
```

**Quy ước quyết định đặt file ở đâu**

| Code này… | Đặt ở |
|---|---|
| Chỉ 1 feature dùng | `features/<feature>/...` |
| ≥2 feature dùng, không có business logic (Button, Modal) | `components/ui/` |
| Helper thuần, không biết business (`formatDate`, `cn`) | `lib/` |

Chờ tới khi có **lần dùng thứ hai** mới đưa lên shared, đừng đoán trước.

---

## 2. Dependency Direction — 🟠 P1

Feature không được phụ thuộc ngược vào feature khác một cách tùy tiện.

Ưu tiên:

```text
app
 ↓
feature
 ↓
shared/lib
```

Tránh:

```text
feature A
    ↕
feature B
```

Nếu hai feature có business logic dùng chung, phải xác định abstraction hoặc shared domain phù hợp.

Không import database/API implementation của feature khác chỉ để truy cập dữ liệu nội bộ của feature đó.

**❌ Không nên**

```tsx
// features/applications/components/ApplicationForm.tsx
import { achievementsApiClient } from "@/features/achievements/services/apiClient"; // ❌ chọc vào nội bộ feature khác
import { mapAchievementDto } from "@/features/achievements/services/mappers";       // ❌

// và ngược lại features/achievements lại import từ features/applications → vòng phụ thuộc
```

**✅ Nên — mỗi feature có public API qua `index.ts`**

```ts
// features/achievements/index.ts  (public API)
export { AchievementPicker } from "./components/AchievementPicker";
export type { Achievement } from "./types";
// KHÔNG export apiClient, mappers, hooks nội bộ
```

```tsx
// features/applications/components/ApplicationForm.tsx
import { AchievementPicker, type Achievement } from "@/features/achievements"; // ✅ chỉ qua public API
```

**Enforce**

```javascript
// eslint.config.js (rút gọn)
"no-restricted-imports": ["error", {
  patterns: [{
    group: ["@/features/*/*"],   // cấm deep import vào feature khác
    message: "Import feature qua index.ts của nó.",
  }],
}],
"import/no-cycle": "error",
```

> Trong chính feature đó vẫn được import nội bộ bằng đường dẫn tương đối; rule trên chỉ áp cho code **bên ngoài** feature (cấu hình `overrides` theo thư mục nếu cần).

---

## 3. Server / Client Boundary — 🟠 P1

### 3.1 Server Components là mặc định

Mặc định sử dụng Server Components.

Không thêm:

```tsx
"use client";
```

nếu component không thực sự cần client capability.

**❌ Không nên**

```tsx
"use client"; // ❌ không dùng state, event, browser API nào cả

export function AchievementCard({ title, score }: Props) {
  return (
    <div>
      <h3>{title}</h3>
      <p>{score}</p>
    </div>
  );
}
```

**✅ Nên**

```tsx
// không có "use client" → Server Component, không tốn JS ở client
export function AchievementCard({ title, score }: Props) {
  return (
    <div>
      <h3>{title}</h3>
      <p>{score}</p>
    </div>
  );
}
```

### 3.2 Khi nào dùng Client Component?

Chỉ dùng Client Component khi cần:

- Event handlers
- `useState`
- `useEffect`
- `useReducer`
- `useContext`
- Browser APIs
- Client-side interaction/state
- Thư viện bắt buộc chạy trên browser

### 3.3 Không nâng `"use client"` lên quá cao

Nếu chỉ một child cần client behavior:

```text
Page (Server)
    ↓
Server content
    ↓
Interactive Client Component
```

Không biến toàn bộ page/layout thành Client Component chỉ vì một component con cần interaction.

**❌ Không nên**

```tsx
// app/achievements/page.tsx
"use client"; // ❌ cả page thành client chỉ vì 1 nút

export default function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <HugeStaticContent />        {/* bị kéo vào client bundle */}
      <button onClick={() => setOpen(true)}>Thêm</button>
      {open && <CreateModal />}
    </>
  );
}
```

**✅ Nên — tách phần tương tác thành "island" nhỏ**

```tsx
// app/achievements/page.tsx  (Server)
import { CreateAchievementButton } from "@/features/achievements/components/CreateAchievementButton";

export default async function Page() {
  const data = await achievementsService.list();
  return (
    <>
      <HugeStaticContent data={data} />   {/* vẫn là Server, không tốn JS */}
      <CreateAchievementButton />         {/* chỉ phần này là Client */}
    </>
  );
}

// CreateAchievementButton.tsx
"use client";
export function CreateAchievementButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Thêm</button>
      {open && <CreateModal onClose={() => setOpen(false)} />}
    </>
  );
}
```

**Truyền Server Component vào Client Component qua `children`**

```tsx
"use client";
export function Collapsible({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div>{open && children}</div>; // children vẫn render ở server
}
```

**Bảo vệ code chỉ chạy server**

```ts
// lib/db.ts
import "server-only"; // build lỗi nếu Client Component lỡ import
```

---

## 4. Component Design — 🟡 P2

Component phải có responsibility rõ ràng.

Không sử dụng số dòng code như rule tuyệt đối.

`200 lines` chỉ là warning signal.

Component nên được tách khi:

- Có nhiều responsibility độc lập
- Business logic và presentation bị trộn quá mức
- Có logic có thể reuse
- Có state machine phức tạp
- Có thể test một phần độc lập
- Component trở nên khó đọc hoặc khó thay đổi

Không tách component chỉ để giảm số dòng một cách máy móc.

**❌ Không nên — một component làm 4 việc**

```tsx
function AchievementPage() {
  // 1) fetch  2) lọc/sắp xếp  3) quản lý form  4) render bảng + modal + toast … trong 400 dòng
}
```

**✅ Nên — tách theo responsibility, không theo số dòng**

```tsx
function AchievementPage() {
  const { data, isLoading } = useAchievementsQuery();   // data
  return (
    <>
      <AchievementFilters />                            // filter UI
      <AchievementTable data={data} loading={isLoading} />// presentation
      <CreateAchievementDialog />                       // form + submit
    </>
  );
}
```

**❌ Tách máy móc, không có giá trị**

```tsx
// ❌ chỉ để cho "ngắn": mỗi cái chỉ dùng 1 chỗ, không tách được responsibility nào
<TitleWrapper><TitleInner><TitleText>{title}</TitleText></TitleInner></TitleWrapper>
```

---

## 5. Data Fetching — 🟠 P1

Không viết trực tiếp `fetch()`/`axios` với business API contract rải rác trong UI component.

Tách API/data-access logic thành service/query layer phù hợp.

### Server Component

Ưu tiên server-side data fetching khi dữ liệu không cần client interactivity.

```text
Server Component
      ↓
Service
      ↓
API / Backend
```

**✅ Ví dụ**

```tsx
// features/achievements/services/achievementsService.ts
import "server-only";

export const achievementsService = {
  async list(): Promise<Achievement[]> {
    const res = await fetch(`${env.API_URL}/achievements`, { next: { revalidate: 60 } });
    if (!res.ok) throw new ApiError(res.status, await res.text());
    return achievementListSchema.parse(await res.json());
  },
};

// app/achievements/page.tsx
export default async function Page() {
  const items = await achievementsService.list(); // ✅ không useEffect, không loading state thủ công
  return <AchievementTable data={items} />;
}
```

**Tránh waterfall — fetch song song**

```tsx
// ❌ tuần tự: mất a + b
const user = await userService.get(id);
const stats = await statsService.get(id);

// ✅ song song: mất max(a, b)
const [user, stats] = await Promise.all([userService.get(id), statsService.get(id)]);
```

### Client Component

Khi cần client-side caching, refetching hoặc mutation:

```text
Client Component
      ↓
React Query / query layer
      ↓
API service
      ↓
Backend
```

**✅ Ví dụ**

```tsx
// features/achievements/hooks/useAchievementsQuery.ts
export function useAchievementsQuery(params: ListParams) {
  return useQuery({
    queryKey: achievementKeys.list(params),
    queryFn: () => achievementsClient.list(params),
  });
}

export function useCreateAchievement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: achievementsClient.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: achievementKeys.all }),
  });
}
```

Không tùy tiện trộn:

```text
useEffect + fetch
React Query
axios
server action
```

cho cùng một loại data flow.

**❌ Không nên**

```tsx
"use client";
function AchievementList() {
  const [data, setData] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get("/api/achievements")          // ❌ gọi API trực tiếp trong UI
																	      .then((r) => setData(r.data))         // ❌ không validate, không cache, không xử lý lỗi/race`
      .finally(() => setLoading(false));
  }, []);
  // ...
}
```

Mỗi feature phải có chiến lược data fetching rõ ràng.

**Bảng chọn nhanh**

| Tình huống | Dùng |
|---|---|
| Dữ liệu hiển thị, không tương tác | Server Component + service |
| Cần cache/refetch/polling/optimistic update ở client | React Query |
| Mutation từ form đơn giản | Server Action *hoặc* React Query mutation (chọn **một** cho cả feature) |

---

## 6. React State Discipline — 🟠 P1

### 6.1 Không lưu Derived State

Nếu value có thể tính trực tiếp từ props/state hiện tại, không lưu nó vào state.

### Không:

```tsx
const [total, setTotal] = useState(0);

useEffect(() => {
  setTotal(price * quantity);
}, [price, quantity]);
```

### Nên:

```tsx
const total = price * quantity;
```

Nguyên tắc:

```text
Source State
    ↓
Derived Value
    ↓
Render
```

Không:

```text
Source State
    ↓
useEffect
    ↓
Derived State
    ↓
setState
    ↓
Render again
```

**Ví dụ thực tế: lọc danh sách**

```tsx
// ❌ hai nguồn sự thật, dễ lệch nhau, render 2 lần
const [items, setItems] = useState(allItems);
const [keyword, setKeyword] = useState("");
const [filtered, setFiltered] = useState(allItems);
useEffect(() => {
  setFiltered(items.filter((i) => i.name.includes(keyword)));
}, [items, keyword]);

// ✅ một nguồn sự thật
const [keyword, setKeyword] = useState("");
const filtered = allItems.filter((i) => i.name.includes(keyword));
```

**Ví dụ: lưu ID thay vì lưu cả object**

```tsx
// ❌ selected là bản sao, sẽ cũ khi items cập nhật
const [selected, setSelected] = useState<Item | null>(null);

// ✅ lưu id, suy ra object
const [selectedId, setSelectedId] = useState<string | null>(null);
const selected = items.find((i) => i.id === selectedId) ?? null;
```

**Reset state khi prop đổi: dùng `key`, không dùng effect**

```tsx
// ❌
useEffect(() => { setDraft(initial); }, [initial.id]);

// ✅
<ProfileForm key={user.id} initial={user} />
```

---

## 7. `useEffect` Discipline — 🟠 P1

`useEffect` không phải công cụ mặc định để xử lý mọi logic sau render.

### Dùng `useEffect` chủ yếu để synchronize với external systems:

- Browser API
- DOM API
- Event listeners
- WebSocket
- Subscription
- Timer
- External library
- Side effect thực sự cần lifecycle của component

### Không dùng `useEffect` cho:

- Derived state
- Tính toán thông thường
- Filtering/sorting đơn giản
- Xử lý user event có thể đặt trong event handler
- Đồng bộ state với state khác nếu có thể tính trực tiếp

Mỗi `useEffect` nên trả lời được:

> "Effect này đang synchronize React với external system nào?"

Nếu không trả lời được, cần xem xét liệu `useEffect` có thực sự cần hay không.

**❌ Không nên — logic của user event đặt trong effect**

```tsx
const [submitted, setSubmitted] = useState(false);

useEffect(() => {
  if (submitted) {
    toast.success("Đã lưu");
    router.push("/done");
  }
}, [submitted]);

<button onClick={() => setSubmitted(true)}>Lưu</button>
```

**✅ Nên — đặt trong event handler**

```tsx
async function handleSubmit() {
  await save.mutateAsync(values);
  toast.success("Đã lưu");
  router.push("/done");
}

<button onClick={handleSubmit}>Lưu</button>
```

**✅ Ví dụ effect hợp lệ: đồng bộ với browser API**

```tsx
useEffect(() => {
  const onResize = () => setWidth(window.innerWidth);
  window.addEventListener("resize", onResize);
  return () => window.removeEventListener("resize", onResize); // cleanup
}, []);
```

### Cleanup

Effect tạo subscription/listener/timer/resource phải cleanup.

```tsx
useEffect(() => {
  const unsubscribe = subscribe();

  return () => {
    unsubscribe();
  };
}, []);
```

**Cleanup cho request bất đồng bộ (tránh race condition)**

```tsx
useEffect(() => {
  const controller = new AbortController();
  fetchSomething({ signal: controller.signal });
  return () => controller.abort();
}, [id]);
```

> Với data fetching thông thường, ưu tiên React Query / Server Component thay vì tự viết effect (xem rule 5).

**Bật lint**

```javascript
"react-hooks/rules-of-hooks": "error",
"react-hooks/exhaustive-deps": "error", // không tắt bằng eslint-disable trừ khi có comment giải thích
```

---

## 8. `useMemo` Discipline — 🟢 P3

Không dùng `useMemo` mặc định.

### Chỉ cân nhắc `useMemo` khi:

1. Computation thực sự expensive, hoặc
2. Stable referential identity cần thiết cho một optimization đã xác định.

Không dùng:

```tsx
const fullName = useMemo(
  () => `${firstName} ${lastName}`,
  [firstName, lastName],
);
```

nếu phép tính quá đơn giản.

Nên:

```tsx
const fullName = `${firstName} ${lastName}`;
```

`useMemo` không phải mặc định để "làm React nhanh hơn".

Nếu performance concern chưa được đo hoặc chưa có lý do rõ ràng, ưu tiên code đơn giản.

**✅ Trường hợp hợp lệ**

```tsx
// tính toán nặng: 50.000 dòng, đã đo bằng Profiler thấy chậm
const stats = useMemo(() => computeHeavyStatistics(rows), [rows]);

// identity ổn định cho dependency của memoized child / effect
const options = useMemo(() => ({ pageSize, sort }), [pageSize, sort]);
<MemoizedChart options={options} />
```

**Quy trình**

```text
Thấy chậm → Đo bằng React DevTools Profiler → Xác định nguyên nhân → Mới dùng useMemo → Đo lại
```

---

## 9. `useCallback` Discipline — 🟢 P3

Không dùng `useCallback` cho mọi event handler.

Chỉ dùng khi stable function identity thực sự có giá trị, ví dụ:

- Truyền callback xuống memoized child
- Function là dependency của hook/effect và identity stability thực sự cần thiết
- Optimization đã được xác định bằng profiling hoặc architecture rõ ràng

Không:

```tsx
const handleClick = useCallback(() => {
  setOpen(true);
}, []);
```

chỉ vì "best practice".

Mục tiêu:

```text
Correctness
    ↓
Readable Code
    ↓
Measure Performance
    ↓
Optimize
```

Không:

```text
Memoize everything
    ↓
Hope performance improves
```

**✅ Trường hợp hợp lệ**

```tsx
const Row = React.memo(function Row({ item, onSelect }: RowProps) { /* ... */ });

function List({ items }: { items: Item[] }) {
  // Row được memo, nên onSelect cần identity ổn định thì memo mới có tác dụng
  const handleSelect = useCallback((id: string) => setSelectedId(id), []);
  return items.map((i) => <Row key={i.id} item={i} onSelect={handleSelect} />);
}
```

> `useCallback` mà child **không** được `memo` thì gần như không có tác dụng gì ngoài làm code khó đọc.

---

## 10. Custom Hooks — 🟡 P2

Custom Hook dùng để đóng gói **reusable stateful behavior**, không phải để biến mọi function thành hook.

Nên tạo hook khi:

- Logic dùng ở nhiều component
- Logic có state/effect lifecycle
- Logic có một abstraction rõ ràng
- Hook giúp component tập trung vào presentation

Ví dụ:

```text
useDebounce
usePagination
useAuth
useAchievementForm
```

Không tạo hook chỉ để bọc một expression hoặc một API call đơn giản nếu abstraction không mang lại giá trị.

**✅ Hook có giá trị**

```tsx
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// dùng
const keyword = useDebounce(inputValue, 400);
```

**❌ Hook không có giá trị**

```tsx
// ❌ không có state, không có lifecycle → chỉ là function thường
export function useFormatPrice(price: number) {
  return `${price.toLocaleString("vi-VN")}₫`;
}

// ✅ viết function thường
export function formatPrice(price: number): string {
  return `${price.toLocaleString("vi-VN")}₫`;
}
```

---

## 11. Type Safety — 🟠 P1

Bắt buộc:

```text
strict: true
```

Không sử dụng `any` trong production code.

Mọi API response phải được xem là **untrusted runtime data**.

TypeScript:

```ts
type User = ...
```

không đảm bảo server thực sự trả đúng shape.

Với dữ liệu quan trọng, phải có runtime validation/schema.

Có thể dùng:

- Zod
- Valibot
- schema validator tương đương

Ví dụ:

```text
API response
    ↓
Runtime validation
    ↓
Trusted application data
```

**❌ Không nên**

```ts
const res = await fetch("/api/user");
const user = (await res.json()) as User; // ❌ chỉ "nói" với TS là đúng, runtime không kiểm tra gì
console.log(user.profile.avatarUrl);     // crash nếu server đổi shape
```

**✅ Nên — schema là nguồn sự thật, type suy ra từ schema**

```ts
// features/users/schemas/user.schema.ts
import { z } from "zod";

export const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  profile: z.object({ avatarUrl: z.string().url().nullable() }),
});
export type User = z.infer<typeof userSchema>;

// services/usersService.ts
async function getUser(id: string): Promise<User> {
  const res = await http.get(`/users/${id}`);
  return userSchema.parse(res.data); // sai shape → lỗi rõ ràng tại đúng chỗ
}
```

**Phạm vi áp dụng runtime validation**

| Dữ liệu | Validate? |
|---|---|
| Response từ backend của chính team, luôn đồng bộ type (OpenAPI codegen) | Tuỳ chọn |
| Response từ bên thứ ba / API chưa ổn định | **Bắt buộc** |
| Dữ liệu tiền, quyền, trạng thái quan trọng | **Bắt buộc** |
| `localStorage`, query string, `postMessage` | **Bắt buộc** |

**Dùng `unknown` thay `any`**

```ts
// ❌
function handle(err: any) { return err.message; }

// ✅
function handle(err: unknown): string {
  return err instanceof Error ? err.message : "Unknown error";
}
```

---

## 12. Forms & Validation — 🟠 P1

Form phải có một validation schema rõ ràng.

Ưu tiên:

```text
Form
 ↓
Schema
 ↓
Validation
 ↓
API request
```

Không duplicate cùng một validation rule ở quá nhiều component.

Client-side validation cải thiện UX nhưng **không thay thế server-side validation**.

**❌ Không nên — validate rải rác trong handler**

```tsx
function onSubmit() {
  if (!email.includes("@")) return setError("Email sai");
  if (password.length < 8) return setError("Mật khẩu ngắn");
  // rule lặp lại y hệt ở trang đăng ký, trang đổi mật khẩu, ...
}
```

**✅ Nên — một schema dùng chung (React Hook Form + Zod)**

```tsx
// features/auth/schemas/register.schema.ts
export const registerSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(8, "Tối thiểu 8 ký tự"),
});
export type RegisterInput = z.infer<typeof registerSchema>;

// component
const form = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });
const register = useRegisterMutation();

<form onSubmit={form.handleSubmit((v) => register.mutate(v))}>
  <input {...form.register("email")} />
  <p>{form.formState.errors.email?.message}</p>
  {/* ... */}
</form>
```

**✅ Dùng lại đúng schema đó ở Server Action / Route Handler**

```ts
"use server";
export async function registerAction(input: unknown) {
  const parsed = registerSchema.safeParse(input); // ✅ luôn validate lại ở server
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten() };
  // ...
}
```

**Hiển thị lỗi từ server về field**

```tsx
onError: (err) => {
  if (err instanceof ApiValidationError) {
    Object.entries(err.fieldErrors).forEach(([field, message]) =>
      form.setError(field as keyof RegisterInput, { message }),
    );
  }
},
```

---

## 13. Error Handling — 🟠 P1

### Route-level

Sử dụng:

```text
error.tsx
```

cho các route boundary phù hợp.

```tsx
// app/achievements/error.tsx
"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert">
      <p>Không tải được danh sách thành tích.</p>
      <button onClick={reset}>Thử lại</button>
    </div>
  );
}
```

### Loading

Sử dụng:

```text
loading.tsx
```

và Skeleton khi cần.

```tsx
// app/achievements/loading.tsx
export default function Loading() {
  return <AchievementTableSkeleton rows={8} />;
}
```

### API error

API error phải được normalize thành một format mà UI có thể xử lý nhất quán.

Không để mỗi component tự parse error response theo một cách khác nhau.

**❌ Không nên**

```tsx
.catch((e) => {
  // component A
  toast.error(e.response?.data?.message);
  // component B
  toast.error(e.message);
  // component C
  toast.error(e.response.data.errors[0]);   // mỗi nơi một kiểu, có nơi crash
});
```

**✅ Nên — chuẩn hoá một lần ở service/HTTP client**

```ts
// lib/http/ApiError.ts
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode, // ✅ code định nghĩa trước (xem 13.1)
    message: string,
    public readonly fieldErrors?: Record<string, string>,
  ) { super(message); }
}

// lib/http/client.ts
http.interceptors.response.use(undefined, (err: unknown) => {
  throw normalizeError(err); // luôn ném ApiError
});

// UI chỉ cần
onError: (err) => toast.error(getUserMessage(err)); // 1 hàm chuyển ApiError → thông báo cho người dùng
```

**Phân biệt lỗi**

| Loại lỗi | Xử lý |
|---|---|
| Lỗi render/không dự đoán được | `error.tsx` |
| Lỗi validation từ server | Hiển thị theo field |
| 401 | Redirect đăng nhập / refresh token |
| 403 / 404 | `forbidden()` / `notFound()` hoặc trang tương ứng |
| Lỗi mạng | Thông báo + nút thử lại |

### 13.1 Xử lý lỗi theo `ERROR_CODE` định nghĩa trước, không dùng magic string — 🟠 P1

Mọi lỗi mà UI xử lý (hiển thị, chuyển trang, hiện lỗi theo field) phải dựa trên **mã lỗi được định nghĩa trước**, đồng bộ với backend. Không so sánh với chuỗi `message` tự do, không tự đặt chuỗi lỗi mới trong component/server action.

**Lý do:** `message` từ server có thể đổi chữ hoặc đổi ngôn ngữ bất cứ lúc nào; so sánh chuỗi sẽ hỏng âm thầm. Với `ERROR_CODE`, compiler bắt được sai chính tả, và dễ dàng map sang bản dịch (i18n).

**❌ Không nên**

```tsx
onError: (err) => {
  if (err.response?.data?.message === "Email already exists") {   // ❌ so sánh chuỗi tự do
    form.setError("email", { message: "Email đã tồn tại" });      // ❌ chuỗi UI rải rác
  }
}

// server action
return { ok: false, error: "invalid_input" };                     // ❌ mỗi nơi một kiểu chuỗi
```

**✅ Nên**

```ts
// lib/errors/errorCode.ts  (đồng bộ với backend; tốt nhất sinh từ OpenAPI/shared package)
export const ERROR_CODE = {
  USER_NOT_FOUND: "USER_NOT_FOUND",
  EMAIL_ALREADY_EXISTS: "EMAIL_ALREADY_EXISTS",
  FORBIDDEN_ACTION: "FORBIDDEN_ACTION",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  NETWORK_ERROR: "NETWORK_ERROR",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

// Record<ErrorCode, string> bắt buộc phải có message (hoặc i18n key) cho MỌI code
export const ERROR_MESSAGE_KEY: Record<ErrorCode, string> = {
  [ERROR_CODE.USER_NOT_FOUND]: "errors.userNotFound",
  [ERROR_CODE.EMAIL_ALREADY_EXISTS]: "errors.emailAlreadyExists",
  [ERROR_CODE.FORBIDDEN_ACTION]: "errors.forbiddenAction",
  [ERROR_CODE.VALIDATION_FAILED]: "errors.validationFailed",
  [ERROR_CODE.NETWORK_ERROR]: "errors.network",
  [ERROR_CODE.UNKNOWN_ERROR]: "errors.unknown",
};
```

```ts
// service/HTTP client: chuẩn hoá code từ server, code lạ → UNKNOWN_ERROR (một code đã định nghĩa)
const errorCodeSchema = z.enum(Object.values(ERROR_CODE) as [ErrorCode, ...ErrorCode[]]);

function toErrorCode(raw: unknown): ErrorCode {
  const parsed = errorCodeSchema.safeParse(raw);
  return parsed.success ? parsed.data : ERROR_CODE.UNKNOWN_ERROR;
}
```

```tsx
// UI: switch theo code, compiler kiểm tra
onError: (err) => {
  if (!(err instanceof ApiError)) return toast.error(t(ERROR_MESSAGE_KEY[ERROR_CODE.UNKNOWN_ERROR]));

  switch (err.code) {
    case ERROR_CODE.EMAIL_ALREADY_EXISTS:
      form.setError("email", { message: t(ERROR_MESSAGE_KEY[err.code]) });
      break;
    default:
      toast.error(t(ERROR_MESSAGE_KEY[err.code]));
  }
}

// server action trả về code định nghĩa trước
return { ok: false, code: ERROR_CODE.VALIDATION_FAILED } as const;
```

**Enforce:** cấm so sánh trực tiếp với `.message` để rẽ nhánh logic.

```javascript
"no-restricted-syntax": ["error", {
  selector: "BinaryExpression[operator=/^[!=]==?$/] > MemberExpression[property.name='message']",
  message: "Không so sánh error.message. Dùng error.code với ERROR_CODE (rule 13.1).",
}],
```

---

## 14. Environment Variables — 🔴 P0

Không hardcode secret.

Client chỉ được truy cập các environment variable được phép expose.

```text
NEXT_PUBLIC_*
```

dành cho giá trị có thể public.

Secret/private configuration phải nằm server-side.

Environment configuration phải được validate bằng schema.

Ví dụ:

```text
config/env.ts
    ↓
validate
    ↓
application
```

Không rải:

```typescript
process.env.X
```

khắp codebase.

**❌ Không nên**

```ts
const stripe = new Stripe("sk_live_abc123...");            // ❌ hardcode secret
const key = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;     // ❌ secret bị đóng gói vào JS client
const url = process.env.API_URL + "/users";                // ❌ có thể undefined, rải rác
```

**✅ Nên — tách server/client schema, validate lúc build/start**

```ts
// config/env.ts
import { z } from "zod";

const serverSchema = z.object({
  DATABASE_URL: z.string().url(),
  STRIPE_SECRET_KEY: z.string().min(1),
  API_URL: z.string().url(),
});

const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

export const serverEnv = serverSchema.parse(process.env);   // dùng ở server-only code
export const clientEnv = clientSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,     // phải viết tường minh để Next inline
});
```

```ts
// server env chỉ import được từ server
import "server-only";
```

**Checklist nhanh**

- [ ] `.env*` nằm trong `.gitignore` (trừ `.env.example` không chứa giá trị thật)
- [ ] Không có tiền tố `NEXT_PUBLIC_` trên bất kỳ secret nào
- [ ] Có secret scanning trong CI (gitleaks / GitHub secret scanning)
- [ ] App **fail ngay khi khởi động** nếu thiếu biến bắt buộc

> Nếu secret đã lỡ commit: coi như đã lộ → **rotate ngay**, việc xoá commit không đủ.

### 14.1 Không bao giờ gán fallback/default ngầm cho env — 🔴 P0

**Tuyệt đối không** dùng `||`, `??`, default parameter, `.default()` hay `.catch()` của Zod để "cứu" một biến môi trường bị thiếu. Thiếu biến → **build/khởi động phải lỗi ngay** (xem rule 14).

**Lý do:** fallback che giấu lỗi cấu hình (deploy thiếu biến nhưng app vẫn chạy với giá trị sai), có thể khiến production gọi nhầm API/dùng nhầm key, và tạo ra nguồn sự thật thứ hai nằm trong code.

**❌ Không nên**

```ts
const code = env.CODE || "code";                                            // ❌
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";  // ❌ prod có thể gọi nhầm localhost
const timeout = Number(process.env.API_TIMEOUT) || 5000;                    // ❌

// ❌ default trong schema cũng là fallback ngầm
const serverSchema = z.object({
  API_URL: z.string().url().default("http://localhost:3001"),
});
```

**✅ Nên — schema bắt buộc, không default, thiếu là lỗi**

```ts
// config/env.ts
const serverSchema = z.object({
  CODE: z.string().min(1),
  API_URL: z.string().url(),
  API_TIMEOUT_MS: z.coerce.number().int().positive(),
});

const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

export const serverEnv = serverSchema.parse(process.env); // thiếu biến → throw ngay khi load
export const clientEnv = clientSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});

// dùng
const code = serverEnv.CODE; // ✅ chắc chắn có giá trị hợp lệ
```

Giá trị khác nhau theo môi trường → đặt trong `.env.local` / cấu hình deploy từng môi trường; commit `.env.example` liệt kê **đủ tên biến** (không chứa giá trị thật). Không đặt giá trị mặc định trong code.

**Enforce bằng ESLint**

```javascript
"no-restricted-syntax": [
  "error",
  {
    selector: "LogicalExpression[operator='||'] > MemberExpression.left[object.object.name='process'][object.property.name='env']",
    message: "Không gán fallback cho process.env. Dùng config/env.ts đã validate (rule 14.1).",
  },
  {
    selector: "LogicalExpression[operator='??'] > MemberExpression.left[object.object.name='process'][object.property.name='env']",
    message: "Không gán fallback cho process.env. Dùng config/env.ts đã validate (rule 14.1).",
  },
],
```

> Rule này áp dụng cho **cấu hình/env**. Giá trị mặc định thuộc về UI/nghiệp vụ (ví dụ `DEFAULT_PAGE_SIZE`) là chuyện khác và vẫn hợp lệ nếu đặt tên rõ ràng (rule 18).

---

## 15. Performance — 🟡 P2

### Images

Ưu tiên:

```tsx
next/image
```

cho image optimization phù hợp.

Không dùng `<img>` tùy tiện khi `next/image` phù hợp.

**❌ Không nên**

```tsx
<img src="/banner.png" />  // không tối ưu kích thước, không lazy load, dễ gây layout shift
```

**✅ Nên**

```tsx
import Image from "next/image";

<Image src="/banner.png" alt="Banner chương trình" width={1200} height={400} priority />
// priority chỉ cho ảnh LCP (above-the-fold); ảnh còn lại mặc định lazy
```

### Code Splitting

Dùng dynamic import khi component/library thực sự nặng hoặc không cần trong initial bundle.

Ví dụ:

```tsx
dynamic(() => import("./HeavyChart"))
```

Không dùng dynamic import một cách máy móc cho mọi component.

**✅ Ví dụ hợp lệ**

```tsx
const HeavyChart = dynamic(() => import("./HeavyChart"), {
  ssr: false,                       // thư viện dùng window
  loading: () => <ChartSkeleton />,
});
```

**❌ Không nên**

```tsx
const Button = dynamic(() => import("./Button")); // ❌ component nhỏ, dùng ngay trong trang
```

### Performance principle

Không optimize chỉ dựa trên cảm giác.

Ưu tiên:

```text
Measure
 ↓
Identify bottleneck
 ↓
Optimize
 ↓
Measure again
```

**Công cụ đo**

| Cần biết | Dùng |
|---|---|
| Core Web Vitals (LCP, CLS, INP) | Lighthouse, PageSpeed Insights, `useReportWebVitals` |
| Bundle nặng vì gì | `@next/bundle-analyzer` |
| Component render chậm | React DevTools Profiler |
| Request chậm / waterfall | Network tab, server logs |

---

## 16. Rendering & Rerender Discipline — 🟢 P3

Không cố ngăn mọi rerender.

Rerender bình thường không phải bug.

Chỉ tối ưu khi:

- Render thực sự expensive
- Component tree lớn
- Có measurable performance issue
- Có unnecessary state/update

Trước khi dùng:

```text
memo
useMemo
useCallback
```

hãy kiểm tra:

- State có đặt đúng component boundary không?
- Có derived state thừa không?
- Có effect thừa không?
- Có component boundary phù hợp không?
- Có fetch/data flow sai không?

**Ví dụ: sửa bằng cách hạ state xuống, không cần memo**

```tsx
// ❌ gõ vào ô search → cả Page (kèm HugeTable) rerender mỗi phím
function Page() {
  const [keyword, setKeyword] = useState("");
  return (
    <>
      <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      <HugeTable />
    </>
  );
}

// ✅ tách state vào component nhỏ → HugeTable không bị ảnh hưởng
function Page() {
  return (
    <>
      <SearchBox />
      <HugeTable />
    </>
  );
}
function SearchBox() {
  const [keyword, setKeyword] = useState("");
  return <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />;
}
```

**Hoặc truyền `children` để tránh rerender**

```tsx
function Layout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div data-open={open}>{children}</div>; // children là element đã tạo sẵn ở cha → không rerender theo `open`
}
```

---

## 17. API & Service Layer — 🟠 P1

UI component không nên biết chi tiết implementation của API client.

Ví dụ:

```text
Component
    ↓
useUsersQuery()
    ↓
usersService.getUsers()
    ↓
HTTP client
```

thay vì:

```text
Component
    ↓
axios.get(...)
    ↓
manual response parsing
```

Service layer phải chịu trách nhiệm:

- Endpoint
- Request mapping
- Response mapping
- API-specific details

**❌ Không nên**

```tsx
function UserList() {
  const { data } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const r = await axios.get("https://api.example.com/v2/users?active=1"); // endpoint + query nằm trong UI
      return r.data.items.map((u: any) => ({ id: u.user_id, name: u.full_name })); // mapping nằm trong UI
    },
  });
}
```

**✅ Nên**

```ts
// features/users/services/usersService.ts
export const usersService = {
  async getUsers(params: ListUsersParams): Promise<User[]> {
    const res = await http.get("/users", { params: toApiParams(params) });
    return userListSchema.parse(res.data).items.map(toUser); // mapping snake_case → camelCase tại đây
  },
};

// features/users/hooks/useUsersQuery.ts
export function useUsersQuery(params: ListUsersParams) {
  return useQuery({ queryKey: userKeys.list(params), queryFn: () => usersService.getUsers(params) });
}

// component
function UserList() {
  const { data } = useUsersQuery({ active: true }); // UI không biết endpoint, không biết shape gốc của API
}
```

**Lợi ích:** đổi endpoint/v2→v3, đổi tên field ở backend chỉ phải sửa **một file** trong service.

---

## 18. Constants & Configuration — 🟡 P2

Không hardcode magic values trong component.

Không:

```tsx
if (status === 3) {
  ...
}
```

Nên:

```tsx
if (status === APPLICATION_STATUS.APPROVED) {
  ...
}
```

Constants phải có tên biểu đạt ý nghĩa.

**Ví dụ định nghĩa constants an toàn về type**

```ts
// features/applications/constants.ts
export const APPLICATION_STATUS = {
  DRAFT: 1,
  SUBMITTED: 2,
  APPROVED: 3,
  REJECTED: 4,
} as const;

export type ApplicationStatus =
  (typeof APPLICATION_STATUS)[keyof typeof APPLICATION_STATUS];

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  [APPLICATION_STATUS.DRAFT]: "Nháp",
  [APPLICATION_STATUS.SUBMITTED]: "Đã nộp",
  [APPLICATION_STATUS.APPROVED]: "Đã duyệt",
  [APPLICATION_STATUS.REJECTED]: "Từ chối",
};
// Record<ApplicationStatus, ...> bắt buộc phải đủ mọi status → thêm status mới mà quên label sẽ lỗi compile
```

**Các "magic value" thường gặp**

```tsx
// ❌
setTimeout(fn, 86400000);
if (file.size > 5242880) ...
items.slice(0, 10)

// ✅
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024; // 5MB
const DEFAULT_PAGE_SIZE = 10;
```

> Không cần đưa mọi con số vào constant: `0`, `1`, `index + 1` hay `w-4` trong className là bình thường. Chỉ đặt tên khi con số mang **ý nghĩa nghiệp vụ**.

---

## 19. Naming Convention — 🟢 P3

### Components

```text
PascalCase
UserProfile.tsx
AchievementTable.tsx
```

### Hooks

```text
useSomething.ts
usePagination.ts
```

### Utility

```text
camelCase
calculateTotal.ts
formatDate.ts
```

### Constants

```text
UPPER_SNAKE_CASE
MAX_UPLOAD_SIZE
DEFAULT_PAGE_SIZE
```

### Types

```text
PascalCase
User
UserResponse
AchievementStatus
```

Tên phải mô tả business meaning, không mô tả implementation một cách mơ hồ.

**❌ Tên mơ hồ**

```ts
const data = ...;           // data gì?
const list2 = ...;
function handle() {}        // xử lý cái gì?
function doIt() {}
type Props1 = ...
```

**✅ Tên có nghĩa nghiệp vụ**

```ts
const pendingApplications = ...;
const approvedAchievements = ...;
function handleSubmitApplication() {}
function calculateScholarshipScore() {}
type ApplicationCardProps = ...
```

**Quy ước bổ sung thường dùng**

| Loại | Quy ước | Ví dụ |
|---|---|---|
| Boolean | tiền tố `is/has/can/should` | `isLoading`, `hasError`, `canEdit` |
| Event handler (định nghĩa) | `handle<Event>` | `handleSubmit` |
| Event prop | `on<Event>` | `onSubmit`, `onClose` |
| Folder | `kebab-case` (hoặc thống nhất một kiểu cho cả dự án) | `achievement-table/` |

---

## 20. Comments & Documentation — 🟢 P3

Ưu tiên self-documenting code.

Comment chỉ nên giải thích:

- Tại sao code phải làm như vậy
- Business rule không hiển nhiên
- Workaround cho limitation
- Architectural decision

Không comment những thứ code đã thể hiện rõ.

### Không:

```tsx
// Set loading to true
setLoading(true);
```

### Nên:

```tsx
// Prevent duplicate submission while the server processes the application.
setSubmitting(true);
```

**Ví dụ comment tốt khác**

```tsx
// Business rule: sinh viên chỉ được nộp hồ sơ tối đa 3 lần/học kỳ (theo quy chế 2024).
const MAX_SUBMISSIONS_PER_SEMESTER = 3;

// Workaround: Safari < 16 không hỗ trợ `structuredClone` cho File object.
// Bỏ khi bỏ hỗ trợ Safari 15. Xem issue #142.
const copy = cloneFileSafely(file);

// ADR-007: dùng React Query thay vì Server Action cho mutation vì cần optimistic update.
```

**Gắn TODO có ngữ cảnh**

```tsx
// TODO(razo, 2026-Q4): bỏ khi backend trả sẵn field `displayName` (ticket ABC-123)
```

---

## 21. Code Quality Gate — 🟠 P1

CI/CD phải kiểm tra phù hợp với project:

```text
TypeScript
ESLint
Formatting
Unit Test
Integration/E2E Test
Build
```

Có thể bổ sung:

- Dependency audit
- Circular dependency detection
- Unused exports
- Bundle analysis
- Type coverage nếu project yêu cầu

Rule quan trọng nên được enforce bằng tooling thay vì chỉ ghi trong documentation.

**Ví dụ scripts**

```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "lint": "next lint --max-warnings 0",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "check:cycles": "madge --circular --extensions ts,tsx src",
    "check:unused": "knip",
    "build": "next build"
  }
}
```

**Ví dụ GitHub Actions**

```yaml
name: CI
on: [pull_request]
jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm run format:check
      - run: npm run check:cycles
      - run: npm test
      - run: npm run build
```

**Rule nên enforce bằng ESLint**

```javascript
{
  "@typescript-eslint/no-explicit-any": "error",
  "react-hooks/exhaustive-deps": "error",
  "import/no-cycle": "error",
  "no-restricted-imports": ["error", { paths: [{ name: "axios", message: "Dùng http client trong lib/http." }] }],
}
```

---

### 21.1 Git Hygiene & Repository Integrity: Cấm commit file không rõ nguồn gốc — 🔴 P0

Repository code chỉ chứa source code, configuration chính thức và documentation của dự án. Tuyệt đối **KHÔNG ĐƯỢC PHÉP** commit hoặc push bất kỳ file rác, system cache hay file không rõ nguồn gốc.

#### 1. Các loại file NGHIÊM CẤM đưa vào Git
- **OS Artifacts & System Cache:** `%SystemDrive%`, `.DS_Store`, `Thumbs.db`, `desktop.ini`, cache directory của hệ điều hành.
- **Binary & Database Dumps không chủ đích:** `.db`, `.sqlite`, `.dump`, `.bin`, `.exe`, memory dumps, core dumps.
- **Editor & IDE local state:** `.vscode/`, `.idea/`, `.swp`, setting cá nhân của lập trình viên.
- **Build Artifacts & Dependencies:** `node_modules/`, `dist/`, `.next/`, `coverage/`, `.cache/`, `.turbo/`.
- **Secrets & Local Env:** `.env`, `.env.local`, `.pem`, `.key`, credentials thực tế.

#### 2. Kỷ luật Staging (Chống Blind Staging)
- **CẤM `git add .` hoặc `git add -A` một cách mù quáng** mà không xem xét kỹ lưỡng danh sách file được đưa vào staging area.
- Luôn chạy `git status` và `git diff --staged --name-only` trước khi commit để trả lời câu hỏi: *"Mỗi file trong changeset này có thực sự do mình chỉnh sửa cho task hiện tại hay không?"*.
- Khi thấy file lạ xuất hiện trong working directory: **DỪNG LẠI**, điều tra tiến trình nào đã sinh ra file đó, xóa bỏ hoặc đưa ngay vào `.gitignore` ở root project, **tuyệt đối không commit**.

#### 3. Xử lý vi phạm trong Code Review & CI
- Reviewer **bắt buộc** kiểm tra tab *Files Changed* trên Pull Request. Nếu phát hiện file rác hoặc file ngoài scope: **Chặn merge ngay lập tức (Blocker 🔴 P0)**, yêu cầu tác giả rebase/bỏ file trước khi review tiếp.
- Pre-commit/pre-push hooks và CI workflow phải kiểm tra các pattern file cấm.

---

## 22. Nguyên tắc ưu tiên — 🟢 P3

Khi viết hoặc refactor code:

```text
1. Correctness
2. Security
3. Clear architecture
4. Maintainability
5. Readability
6. Performance
7. Micro-optimization
```

Không hy sinh architecture/readability chỉ để tối ưu một performance concern chưa được đo.

**Ví dụ dùng thứ tự này để giải quyết xung đột**

| Xung đột | Chọn | Lý do |
|---|---|---|
| Code ngắn hơn nhờ bỏ validation server | Giữ validation | Security (2) > Readability (5) |
| Gộp 2 feature để đỡ trùng code nhưng tạo coupling | Giữ tách, chấp nhận trùng nhỏ | Architecture (3) > DRY |
| Thêm `useMemo`/`memo` khắp nơi cho "nhanh" | Giữ code đơn giản | Readability (5) > Micro-optimization (7) |
| Cache mạnh làm hiển thị dữ liệu cũ sai nghiệp vụ | Giảm cache | Correctness (1) > Performance (6) |

---

## 23. Nguyên tắc tổng quát — 🟢 P3

Ưu tiên:

```text
REUSE
  ↓
EXTEND
  ↓
REFACTOR
  ↓
CREATE NEW
```

Nhưng không reuse nếu reuse tạo coupling hoặc phá boundary.

Mục tiêu cuối cùng:

```text
Simple Code
+
Explicit Boundaries
+
Predictable Data Flow
+
Minimal Side Effects
+
Measured Optimization
+
Strong Type Safety
```

**Ví dụ: reuse đúng vs reuse sai**

```tsx
// ✅ Reuse: component UI thuần, không có business logic
<Button variant="primary">Lưu</Button>

// ✅ Extend: thêm prop cho component có sẵn thay vì copy
<DataTable columns={columns} data={rows} emptyState={<NoAchievements />} />

// ❌ "Reuse" làm phá boundary: dùng hook nội bộ của feature khác chỉ vì nó có sẵn logic cần
import { useApplicationDraft } from "@/features/applications/hooks/useApplicationDraft"; // trong features/achievements
// → nên hoặc export qua public API của applications, hoặc tách phần chung ra shared domain rõ ràng
```

---

## Phụ lục A: Checklist Review PR (Next.js)

**🔴 P0 — Chặn merge nếu thiếu**
- [ ] Không có secret hardcode; không có secret dùng `NEXT_PUBLIC_*` (14)
- [ ] Env được validate bằng schema, secret chỉ dùng ở server (14)
- [ ] Không có fallback/default ngầm cho env (`|| "..."`, `??`, `.default()`); thiếu biến thì lỗi ngay (14.1)
- [ ] Không có file không rõ nguồn gốc, file rác OS (`%SystemDrive%`, `.DS_Store`), binary lạ hay cache hệ thống trong PR (21.1)

**🟠 P1 — Chặn merge, có thể xin ngoại lệ có lý do**
- [ ] Không import chéo vào nội bộ feature khác; không vòng phụ thuộc (2)
- [ ] `"use client"` chỉ ở component thực sự cần, đặt càng thấp càng tốt (3)
- [ ] Không gọi `fetch/axios` trực tiếp trong UI; đi qua service/query layer (5, 17)
- [ ] Không có derived state lưu trong `useState` + `useEffect` (6)
- [ ] Mỗi `useEffect` có lý do (external system) và cleanup nếu cần (7)
- [ ] `strict`, không `any`; dữ liệu API quan trọng có runtime validation (11)
- [ ] Form dùng một schema; server vẫn validate lại (12)
- [ ] Có `error.tsx`/`loading.tsx` phù hợp; lỗi API được normalize (13)
- [ ] Xử lý lỗi theo `ERROR_CODE` định nghĩa trước, không so sánh `message`/chuỗi tự do (13.1)
- [ ] CI xanh: typecheck, lint, test, build (21)

**🟡 P2 — Yêu cầu sửa, có thể làm ticket riêng**
- [ ] Cấu trúc theo feature, không tạo folder thừa (1)
- [ ] Component có responsibility rõ ràng (4)
- [ ] Custom hook có state/lifecycle thật sự (10)
- [ ] Dùng `next/image`, dynamic import khi hợp lý (15)
- [ ] Không magic value mang nghĩa nghiệp vụ (18)

**🟢 P3 — Gợi ý**
- [ ] Không `useMemo`/`useCallback`/`memo` khi chưa đo (8, 9, 16)
- [ ] Đặt tên rõ nghĩa; comment giải thích "vì sao" (19, 20)

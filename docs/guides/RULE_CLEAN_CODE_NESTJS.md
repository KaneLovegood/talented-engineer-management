# Bộ Quy Tắc Viết Code Clean cho NestJS
## Strict & Clean Architecture

> Đây là bộ quy tắc bắt buộc cho code production. Mục tiêu là High Cohesion, Loose Coupling, dependency direction rõ ràng, dễ test và dễ mở rộng.
>
> Rule được áp dụng mặc định. Ngoại lệ chỉ được phép khi có lý do kiến trúc/kỹ thuật rõ ràng và được ghi nhận trong code hoặc tài liệu architecture.

---

## 0. Thang mức ưu tiên

Mỗi rule bên dưới được gắn một mức ưu tiên. Mức ưu tiên quyết định **cách xử lý khi vi phạm** trong code review và CI.

| Mức | Tên | Ý nghĩa | Xử lý khi vi phạm |
|---|---|---|---|
| 🔴 **P0** | Blocker | Ảnh hưởng bảo mật, toàn vẹn dữ liệu, hoặc phá vỡ boundary kiến trúc cốt lõi | **Chặn merge.** Không có ngoại lệ nếu không có ADR (Architecture Decision Record) |
| 🟠 **P1** | High | Bắt buộc, ảnh hưởng lớn tới maintainability/testability | **Chặn merge**, ngoại lệ chỉ khi có comment giải thích lý do + reviewer đồng ý |
| 🟡 **P2** | Medium | Nên tuân theo, vi phạm gây nợ kỹ thuật | Reviewer **yêu cầu sửa**, có thể tạo ticket sửa sau |
| 🟢 **P3** | Low | Khuyến nghị, best practice | Reviewer **gợi ý**, không chặn merge |

### Bảng tổng hợp

| # | Rule | Mức | Enforce bằng |
|---|---|---|---|
| 1.1 | Không inject Repository chéo Module | 🔴 P0 | Code review + ESLint boundaries |
| 1.2 | Đóng gói Database (chỉ export Service) | 🟠 P1 | Code review |
| 1.3 | Không Circular Dependency | 🔴 P0 | `import/no-cycle`, Madge trong CI |
| 2.1 | Controller không chứa business rule | 🟠 P1 | Code review |
| 2.2 | Service không phụ thuộc HTTP | 🟠 P1 | ESLint `no-restricted-imports` |
| 2.3 | Repository không chứa business rule | 🟠 P1 | Code review |
| 3 | Transaction boundary ở use case | 🔴 P0 | Code review + integration test |
| 4 | Authentication & Authorization (resource-level) | 🔴 P0 | Guard/Policy + E2E test |
| 5 | Global ValidationPipe + DTO | 🔴 P0 | E2E test, code review |
| 6 | Output serialization (Response DTO) | 🔴 P0 | Code review + E2E test |
| 7 | Strict TypeScript, không `any` | 🟠 P1 | `tsc --strict`, ESLint `no-explicit-any` |
| 7.2 | Explicit return types | 🟡 P2 | ESLint `explicit-module-boundary-types` |
| 8 | Configuration fail-fast | 🟠 P1 | Startup validation |
| 8.1 | Không fallback/default ngầm cho env/config (`\|\| "code"`) | 🔴 P0 | ESLint `no-restricted-syntax` + schema `required()` |
| 9 | Stateless services | 🔴 P0 | Code review |
| 10 | Không floating promises | 🟠 P1 | ESLint `no-floating-promises` |
| 11 | Error handling có boundary | 🟠 P1 | Exception filter + code review |
| 11.1 | Trả lỗi theo `ErrorCode` định nghĩa trước, không magic string | 🟠 P1 | Code review + ESLint + E2E test |
| 12 | Testing (unit + E2E) | 🟠 P1 | CI coverage + test review |
| 13 | Quality gate trong CI | 🟠 P1 | CI pipeline |
| 13.1 | Git Hygiene: Cấm commit file không rõ nguồn gốc, rác OS, binary lạ | 🔴 P0 | Pre-commit/push hook + PR review checklist |
| 14 | Nguyên tắc thiết kế tổng quát | 🟢 P3 | Code review |

> Ghi chú: một số rule có thể **nâng mức** tuỳ ngữ cảnh. Ví dụ rule 7 (`any`) nâng lên P0 nếu `any` xuất hiện ở đầu vào từ client hoặc trong code xử lý tiền/quyền.

---

## 1. Nguyên tắc giao tiếp giữa các Module

### 1.1 Không inject Repository chéo Module — 🔴 P0

Module A **KHÔNG được phép** inject trực tiếp Repository/Model/Schema của Module B.

```text
OrdersModule
    ↓
UsersService
    ↓
UsersRepository
```

Không:

```text
OrdersModule
    ↓
UsersRepository
```

Nếu Module A cần dữ liệu hoặc hành vi của Module B, phải giao tiếp qua public API của Module B, thông thường là Service/Application Service.

**Lý do:** Nếu `OrdersService` đọc thẳng bảng `users`, mọi thay đổi schema của `users` (đổi tên cột, soft-delete, thêm điều kiện `isActive`) đều có thể làm hỏng `Orders` mà không ai biết. Rule business của Users (ví dụ "user bị khoá thì không được đặt hàng") cũng bị bỏ qua.

**❌ Không nên**

```typescript
// orders/orders.service.ts
@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    // ❌ Inject repository của module khác
    private readonly usersRepo: UsersRepository,
  ) {}

  async createOrder(userId: string, dto: CreateOrderDto): Promise<Order> {
    const user = await this.usersRepo.findById(userId); // bỏ qua rule "user bị khoá"
    return this.ordersRepo.create({ userId: user.id, ...dto });
  }
}
```

**✅ Nên**

```typescript
// users/users.service.ts  (public API của Users)
@Injectable()
export class UsersService {
  constructor(private readonly usersRepo: UsersRepository) {}

  // Đóng gói rule "user phải active" tại chính module sở hữu dữ liệu
  async getActiveUserOrThrow(userId: string): Promise<UserSummary> {
    const user = await this.usersRepo.findById(userId);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UserNotActiveError(userId);
    }
    return { id: user.id, email: user.email };
  }
}

// users/users.module.ts
@Module({
  providers: [UsersService, UsersRepository],
  exports: [UsersService], // ✅ chỉ export Service
})
export class UsersModule {}

// orders/orders.service.ts
@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly usersService: UsersService, // ✅ đi qua public API
  ) {}

  async createOrder(userId: string, dto: CreateOrderDto): Promise<Order> {
    const user = await this.usersService.getActiveUserOrThrow(userId);
    return this.ordersRepo.create({ userId: user.id, ...dto });
  }
}
```

**Cách enforce:** dùng `eslint-plugin-boundaries` hoặc `no-restricted-imports` để cấm import `*.repository` từ module khác.

```javascript
// .eslintrc.js (rút gọn)
rules: {
  'no-restricted-imports': ['error', {
    patterns: [{
      group: ['**/users/users.repository', '**/users/*.schema'],
      message: 'Không import Repository/Schema của module khác. Dùng Service của module đó.',
    }],
  }],
}
```

### 1.2 Đóng gói Database — 🟠 P1

Module chỉ export những thành phần thực sự cần thiết như:

- Service
- Application Service
- Domain interface/contract nếu cần

Không export trực tiếp:

- Repository implementation
- Entity/Schema để module khác thao tác trực tiếp
- Database connection/model nếu không có lý do kiến trúc rõ ràng

**❌ Không nên**

```typescript
@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [UsersService, UsersRepository],
  // ❌ Lộ implementation và cả TypeOrmModule ra ngoài
  exports: [UsersService, UsersRepository, TypeOrmModule],
})
export class UsersModule {}
```

**✅ Nên**

```typescript
@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [UsersService, UsersRepository],
  exports: [UsersService], // ✅ chỉ public API
})
export class UsersModule {}
```

**Ngoại lệ hợp lệ (cần ghi chú):** module đọc-only phục vụ báo cáo (`ReportingModule`) cần query cross-table. Khi đó phải ghi ADR và ưu tiên dùng read-model/view riêng thay vì inject repository của module khác.

### 1.3 Không Circular Dependency — 🔴 P0

Không cho phép dependency vòng giữa các module.

Phải dùng:

- ESLint `import/no-cycle` hoặc tương đương
- Madge hoặc công cụ dependency graph
- CI/CD quality gate

Nếu A và B cùng phụ thuộc một logic chung, ưu tiên tách logic đó thành abstraction/domain/module phù hợp.

**Không tạo `SharedModule` chỉ để né circular dependency.** Module mới phải có responsibility rõ ràng.

**❌ Không nên**

```typescript
// orders.service.ts
constructor(@Inject(forwardRef(() => UsersService)) private users: UsersService) {}

// users.service.ts
constructor(@Inject(forwardRef(() => OrdersService)) private orders: OrdersService) {}
// ❌ forwardRef che giấu vòng phụ thuộc thay vì giải quyết nó
```

**✅ Nên — đảo chiều dependency bằng event/abstraction**

```typescript
// Users chỉ phát sự kiện, không biết Orders tồn tại
@Injectable()
export class UsersService {
  constructor(private readonly events: EventEmitter2) {}

  async deactivate(userId: string): Promise<void> {
    await this.usersRepo.setStatus(userId, UserStatus.INACTIVE);
    this.events.emit('user.deactivated', new UserDeactivatedEvent(userId));
  }
}

// Orders lắng nghe (Orders phụ thuộc Users event, không phải ngược lại)
@Injectable()
export class OrdersListener {
  @OnEvent('user.deactivated')
  async handle(event: UserDeactivatedEvent): Promise<void> {
    await this.ordersService.cancelPendingOrders(event.userId);
  }
}
```

**Cấu hình enforce**

```javascript
// .eslintrc.js
plugins: ['import'],
rules: { 'import/no-cycle': ['error', { maxDepth: Infinity }] },
```

```json
// package.json
{
  "scripts": {
    "check:cycles": "madge --circular --extensions ts src"
  }
}
```

---

## 2. Dependency Direction & Layering — 🟠 P1

Dependency phải đi theo hướng từ ngoài vào trong.

```text
Controller / HTTP
        ↓
Application / Use Case
        ↓
Domain
        ↓
Repository Interface
        ↓
Infrastructure / Database
```

### 2.1 Controller — 🟠 P1

Controller thuộc HTTP/presentation layer.

Controller chỉ nên xử lý:

1. Parse request
2. Validate/nhận DTO
3. Gọi application/service layer
4. Map response
5. Các presentation concern cần thiết

Controller **KHÔNG chứa business/domain rule**.

Có thể có branching liên quan đến presentation, nhưng không được đưa business logic vào controller.

**❌ Không nên**

```typescript
@Post()
async create(@Body() dto: CreateOrderDto): Promise<Order> {
  // ❌ business rule nằm trong controller
  let total = dto.items.reduce((s, i) => s + i.price * i.qty, 0);
  if (total > 1_000_000) total *= 0.9; // giảm giá 10%
  return this.ordersRepo.create({ ...dto, total });
}
```

**✅ Nên**

```typescript
@Post()
async create(
  @Body() dto: CreateOrderDto,
  @CurrentUser() user: AuthUser,
): Promise<OrderResponseDto> {
  const order = await this.ordersService.createOrder(user.id, dto);
  return OrderResponseDto.from(order); // controller chỉ parse → gọi → map
}
```

### 2.2 Service / Application Layer — 🟠 P1

Service/Application Service chứa use case và business orchestration.

Service:

- Không phụ thuộc `Request`/`Response`
- Không chứa HTTP-specific behavior
- Không import `HttpException`, `BadRequestException`, `NotFoundException`,...
- Không tự quyết định HTTP status code

Domain/application errors phải được biểu diễn bằng domain/application exception hoặc error phù hợp.

HTTP layer dùng Exception Filter/mapper để chuyển lỗi thành HTTP response.

**❌ Không nên**

```typescript
import { NotFoundException } from '@nestjs/common'; // ❌ HTTP trong service

async getUser(id: string): Promise<User> {
  const user = await this.usersRepo.findById(id);
  if (!user) throw new NotFoundException('User not found'); // ❌ service tự chọn 404
  return user;
}
```

**✅ Nên**

```typescript
// domain/errors/user-not-found.error.ts
export class UserNotFoundError extends DomainError {
  constructor(public readonly userId: string) {
    super(ErrorCode.USER_NOT_FOUND, `User ${userId} not found`); // ✅ code định nghĩa trước (xem 11.1)
  }
}

// users.service.ts
async getUser(id: string): Promise<User> {
  const user = await this.usersRepo.findById(id);
  if (!user) throw new UserNotFoundError(id); // ✅ chỉ nói "chuyện gì xảy ra"
  return user;
}

// http/domain-exception.filter.ts  (HTTP layer quyết định status code)
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter {
  private static readonly STATUS_MAP = new Map<Function, HttpStatus>([
    [UserNotFoundError, HttpStatus.NOT_FOUND],
    [UserNotActiveError, HttpStatus.FORBIDDEN],
  ]);

  catch(error: DomainError, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const status =
      DomainExceptionFilter.STATUS_MAP.get(error.constructor) ??
      HttpStatus.UNPROCESSABLE_ENTITY;
    res.status(status).json({ code: error.code, message: error.message });
  }
}
```

### 2.3 Repository / Data Access — 🟠 P1

Repository/DAO chỉ chịu trách nhiệm persistence:

- Query
- Insert
- Update
- Delete
- Mapping persistence data

Repository **KHÔNG chứa**:

- Authorization
- Business rule
- Tính điểm nghiệp vụ
- Quyết định workflow
- Logic tính tiền/nghiệp vụ phức tạp

Business rule phải nằm ở application/domain layer.

**❌ Không nên**

```typescript
// achievements.repository.ts
async createAchievement(dto: CreateAchievementDto, user: AuthUser) {
  if (user.role !== 'STUDENT') throw new Error('Forbidden');   // ❌ authorization
  const score = dto.level === 'NATIONAL' ? 10 : 5;             // ❌ tính điểm nghiệp vụ
  return this.repo.save({ ...dto, score });
}
```

**✅ Nên**

```typescript
// achievements.repository.ts — chỉ persistence
async insert(data: NewAchievementRecord): Promise<AchievementRecord> {
  return this.repo.save(data);
}

// achievements.service.ts — business rule ở đây
async create(dto: CreateAchievementDto, user: AuthUser): Promise<Achievement> {
  this.policy.assertCanCreate(user);                 // authorization
  const score = this.scoring.calculate(dto.level);   // business rule
  return this.repo.insert({ ...dto, score, studentId: user.id });
}
```

---

## 3. Transaction Boundary — 🔴 P0

Transaction phải được sở hữu bởi application/use-case boundary khi một use case gồm nhiều thao tác cần tính atomicity.

Ví dụ:

```text
CreateApplication
    ├── create application
    ├── create review
    ├── update student
    └── create related records
```

Nếu các thao tác phải thành công/thất bại cùng nhau, chúng phải nằm trong cùng transaction.

Repository không nên tự ý start/commit transaction cho từng operation nếu transaction thuộc về một use case lớn hơn.

**Lý do:** nếu bước 3 lỗi mà bước 1-2 đã commit, dữ liệu bị nửa vời (có application nhưng không có review). Đây là lỗi toàn vẹn dữ liệu rất khó sửa sau khi lên production.

**❌ Không nên**

```typescript
async createApplication(dto: CreateApplicationDto): Promise<void> {
  const app = await this.applicationsRepo.create(dto);      // commit #1
  await this.reviewsRepo.create({ applicationId: app.id }); // commit #2
  await this.studentsRepo.markApplied(dto.studentId);       // ❌ lỗi ở đây → #1, #2 đã commit
}
```

**✅ Nên**

```typescript
// application/ports/transaction-runner.ts
export abstract class TransactionRunner {
  abstract run<T>(work: (ctx: TxContext) => Promise<T>): Promise<T>;
}

// applications.service.ts — use case sở hữu transaction
async createApplication(dto: CreateApplicationDto): Promise<Application> {
  return this.tx.run(async (ctx) => {
    const app = await this.applicationsRepo.create(dto, ctx);
    await this.reviewsRepo.create({ applicationId: app.id }, ctx);
    await this.studentsRepo.markApplied(dto.studentId, ctx);
    return app; // lỗi bất kỳ bước nào → rollback toàn bộ
  });
}
```

```typescript
// infrastructure — ví dụ TypeORM
@Injectable()
export class TypeOrmTransactionRunner extends TransactionRunner {
  constructor(private readonly dataSource: DataSource) { super(); }

  run<T>(work: (ctx: TxContext) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) => work({ manager }));
  }
}
```

**Lưu ý:** đừng bọc transaction quanh thao tác gọi API bên ngoài (gửi email, thanh toán) — hãy commit DB trước rồi phát event/outbox.

---

## 4. Authentication & Authorization — 🔴 P0

Phải phân biệt rõ:

```text
Authentication
    ↓
User là ai?

Authorization
    ↓
User được phép làm gì?

Resource Authorization
    ↓
User được phép thao tác trên resource cụ thể nào?
```

Không được coi việc user đã đăng nhập là đủ để truy cập mọi resource.

Authorization phải được kiểm tra tại application/use-case boundary hoặc policy/guard phù hợp.

Các hệ thống RBAC/permission phải có rule rõ ràng về:

- Role
- Permission
- Resource ownership
- Scope
- Default-deny khi phù hợp

**❌ Không nên — lỗi IDOR (Insecure Direct Object Reference)**

```typescript
@UseGuards(JwtAuthGuard) // chỉ mới biết "đã đăng nhập"
@Get(':id')
getOrder(@Param('id') id: string): Promise<Order> {
  return this.ordersService.findById(id); // ❌ user A đọc được đơn của user B
}
```

**✅ Nên**

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.STUDENT, Role.ADMIN)
@Get(':id')
async getOrder(
  @Param('id', ParseUUIDPipe) id: string,
  @CurrentUser() user: AuthUser,
): Promise<OrderResponseDto> {
  const order = await this.ordersService.findByIdForUser(id, user);
  return OrderResponseDto.from(order);
}

// orders.service.ts
async findByIdForUser(id: string, user: AuthUser): Promise<Order> {
  const order = await this.ordersRepo.findById(id);
  if (!order) throw new OrderNotFoundError(id);
  this.orderPolicy.assertCanView(user, order); // kiểm tra ownership / scope
  return order;
}

// orders.policy.ts
assertCanView(user: AuthUser, order: Order): void {
  const isOwner = order.userId === user.id;
  const isAdmin = user.role === Role.ADMIN;
  if (!isOwner && !isAdmin) throw new ForbiddenActionError('order.view');
  // mặc định: deny
}
```

> Mẹo: trả 404 thay vì 403 khi resource không thuộc về user để tránh lộ sự tồn tại của resource.

---

## 5. DTO & Input Validation — 🔴 P0

Bắt buộc sử dụng Global `ValidationPipe`.

Khuyến nghị:

```typescript
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
```

### Input rules

- Request body/query/params phải có DTO hoặc validation contract phù hợp.
- Không nhận raw unvalidated object vào business logic.
- Không tin tưởng dữ liệu từ client chỉ vì TypeScript đã khai báo type.

`TypeScript type` chỉ tồn tại compile-time; dữ liệu runtime phải được validate.

**❌ Không nên**

```typescript
@Post()
create(@Body() body: any) {           // ❌ any
  return this.service.create(body);   // client gửi { role: 'ADMIN' } cũng lọt vào
}

// hoặc: interface không có tác dụng runtime
interface CreateUserBody { email: string; age: number }
create(@Body() body: CreateUserBody) {} // ❌ không validate gì cả
```

**✅ Nên**

```typescript
// dto/create-user.dto.ts
export class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsInt()
  @Min(16)
  @Max(120)
  age!: number;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;
}

@Post()
create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
  return this.usersService.create(dto);
}
```

Với query/params:

```typescript
export class ListUsersQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 20;
}

@Get(':id')
findOne(@Param('id', ParseUUIDPipe) id: string) { /* ... */ }
```

**Tác dụng của `whitelist` + `forbidNonWhitelisted`:** chặn *mass assignment* — client không thể tự chèn field như `role`, `isAdmin`, `balance`.

---

## 6. Output Serialization — 🔴 P0

Không trả trực tiếp database entity/document ra API.

```text
Database Model
      ↓
Domain/Application
      ↓
Response DTO
      ↓
API Client
```

Response DTO phải kiểm soát rõ:

- Field nào được expose
- Field nào bị loại bỏ
- Format của field
- Nested object nào được phép trả về

Không để password, refresh token, internal identifier hoặc dữ liệu nội bộ lọt ra client.

Có thể dùng:

- `ClassSerializerInterceptor`
- `@Exclude()`
- Response DTO mapping

Ưu tiên explicit mapping đối với response quan trọng hoặc có yêu cầu bảo mật cao.

**❌ Không nên**

```typescript
@Get(':id')
getUser(@Param('id') id: string): Promise<UserEntity> {
  return this.usersRepo.findById(id); // ❌ lộ passwordHash, refreshToken, internalNote...
}
```

**✅ Nên — explicit mapping (khuyến nghị cho dữ liệu nhạy cảm)**

```typescript
export class UserResponseDto {
  id!: string;
  email!: string;
  displayName!: string;
  createdAt!: string; // ISO string

  static from(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      displayName: `${user.firstName} ${user.lastName}`,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

@Get(':id')
async getUser(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
  const user = await this.usersService.getUser(id);
  return UserResponseDto.from(user);
}
```

**✅ Hoặc — dùng `class-transformer`**

```typescript
export class UserResponseDto {
  @Expose() id!: string;
  @Expose() email!: string;
  // các field khác không có @Expose sẽ bị loại
}

app.useGlobalInterceptors(
  new ClassSerializerInterceptor(app.get(Reflector), { strategy: 'excludeAll' }),
);
```

---

## 7. Strict TypeScript — 🟠 P1

Bắt buộc:

```json
{
  "compilerOptions": {
    "strict": true
  }
}
```

### 7.1 Không dùng `any` — 🟠 P1

Không dùng `any` trong production code.

Khi dữ liệu chưa xác định:

```typescript
unknown
```

sau đó phải validate/type-narrow trước khi sử dụng.

Nếu bắt buộc dùng escape hatch, phải giới hạn phạm vi và có lý do rõ ràng.

**❌ Không nên**

```typescript
function parseWebhook(payload: any) {
  return payload.data.user.id; // crash runtime nếu shape khác
}
```

**✅ Nên**

```typescript
function parseWebhook(payload: unknown): string {
  if (
    typeof payload === 'object' && payload !== null &&
    'userId' in payload && typeof (payload as { userId: unknown }).userId === 'string'
  ) {
    return (payload as { userId: string }).userId;
  }
  throw new InvalidWebhookPayloadError();
}
```

**Escape hatch hợp lệ (có lý do, phạm vi hẹp):**

```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// Lý do: thư viện legacy `xyz` không có type, đã bọc trong adapter này.
const raw = legacyLib.call() as any;
```

**ESLint**

```javascript
rules: {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-unsafe-assignment': 'error',
  '@typescript-eslint/no-unsafe-member-access': 'error',
}
```

### 7.2 Explicit Return Types — 🟡 P2

Explicit return type bắt buộc cho:

- Controller handlers
- Public Service methods
- Exported functions
- Complex public APIs

Không bắt buộc máy móc cho mọi local function nếu TypeScript inference đã rõ ràng.

Ví dụ:

```typescript
async getUser(id: string): Promise<UserResponseDto> {
  // ...
}
```

**❌ Không nên**

```typescript
async getUser(id: string) {           // public method thiếu return type
  return this.repo.findById(id);      // vô tình đổi return type khi sửa repo
}
```

**✅ Nên**

```typescript
async getUser(id: string): Promise<User> {
  return this.repo.findById(id);
}

// ✅ local function/inference rõ ràng thì không cần
const ids = users.map((u) => u.id);
```

---

## 8. Configuration & Environment — 🟠 P1

Application phải fail-fast khi thiếu hoặc sai configuration bắt buộc.

Không dùng:

```typescript
process.env.DATABASE_URL
```

rải rác khắp codebase.

Dùng centralized configuration.

Có thể sử dụng `@nestjs/config` kết hợp với `Joi`, `class-validator`, hoặc schema validation tương đương.

Ví dụ:

```typescript
ConfigModule.forRoot({
  validationSchema: Joi.object({
    DATABASE_URL: Joi.string().required(),
    JWT_SECRET: Joi.string().required(),
    PORT: Joi.number().required(), // ❌ không .default(...) — xem 8.1
  }),
});
```

Configuration phải được validate:

```text
Application startup
        ↓
Validate configuration
        ↓
Valid → start
Invalid → fail immediately
```

**❌ Không nên**

```typescript
// rải rác nhiều file
const secret = process.env.JWT_SECRET;                   // có thể undefined
const port = parseInt(process.env.PORT ?? '3000');       // mỗi nơi parse một kiểu
```

**✅ Nên — typed config + inject**

```typescript
// config/app.config.ts
export default registerAs('app', () => ({
  port: Number(process.env.PORT),
  jwtSecret: process.env.JWT_SECRET!,
  databaseUrl: process.env.DATABASE_URL!,
}));

// app.module.ts
ConfigModule.forRoot({
  isGlobal: true,
  load: [appConfig],
  validationSchema: Joi.object({
    DATABASE_URL: Joi.string().uri().required(),
    JWT_SECRET: Joi.string().min(32).required(),
    PORT: Joi.number().port().required(),
  }),
  validationOptions: { abortEarly: false }, // báo hết lỗi trong 1 lần
});

// dùng trong service
constructor(
  @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
) {}

sign(payload: object): string {
  return jwt.sign(payload, this.config.jwtSecret); // ✅ typed, đã validate
}
```

### 8.1 Không bao giờ gán fallback/default ngầm cho env/config — 🔴 P0

**Tuyệt đối không** dùng `||`, `??`, default parameter, `.default()`, `.catch()` hay giá trị mặc định trong `ConfigService.get(key, default)` để "cứu" một biến cấu hình bị thiếu. Thiếu biến → **ứng dụng phải dừng ngay lúc khởi động** (xem rule 8).

**Lý do:**
- Fallback **che giấu lỗi cấu hình**: deploy thiếu biến nhưng app vẫn chạy → bug xuất hiện muộn, khó truy vết.
- Với secret, fallback là **lỗ hổng bảo mật**: production chạy với `"dev-secret"` mà không ai biết.
- Mỗi môi trường (local/staging/prod) chạy với giá trị khác nhau một cách âm thầm → "chạy trên máy tôi thì được".
- Giá trị mặc định nằm trong code là **nguồn sự thật thứ hai**, dễ lệch với cấu hình thật.

**❌ Không nên**

```typescript
const code = process.env.CODE || "code";                       // ❌ fallback bằng ||
const secret = process.env.JWT_SECRET ?? "dev-secret";         // ❌ fallback bằng ?? (nguy hiểm nhất)
const dbUrl = this.config.get<string>("DATABASE_URL", "postgres://localhost:5432/app"); // ❌ default của ConfigService
const port = Number(process.env.PORT) || 3000;                 // ❌ ngầm đổi khi PORT sai định dạng

// ❌ default trong schema cũng là fallback ngầm
PORT: Joi.number().default(3000),
```

**✅ Nên — khai báo bắt buộc, thiếu là fail-fast**

```typescript
// 1) Schema: mọi biến đều required, KHÔNG có .default()
ConfigModule.forRoot({
  isGlobal: true,
  validationSchema: Joi.object({
    CODE: Joi.string().required(),
    JWT_SECRET: Joi.string().min(32).required(),
    DATABASE_URL: Joi.string().uri().required(),
    PORT: Joi.number().port().required(),
  }),
  validationOptions: { abortEarly: false },
});

// 2) Đọc giá trị: dùng getOrThrow (không truyền default)
const code = this.config.getOrThrow<string>("CODE");
```

Khởi động thiếu biến sẽ dừng ngay và báo rõ:

```text
Error: Config validation error: "CODE" is required. "JWT_SECRET" is required
```

**Giá trị khác nhau theo môi trường** (ví dụ `PORT`, timeout) → đặt trong file `.env` / cấu hình deploy của từng môi trường, và commit `.env.example` liệt kê **đủ tên biến** (không chứa giá trị thật). Không đặt trong code.

**Enforce bằng ESLint**

```javascript
// .eslintrc.js
rules: {
  "no-restricted-syntax": [
    "error",
    {
      selector: "LogicalExpression[operator='||'] > MemberExpression.left[object.object.name='process'][object.property.name='env']",
      message: "Không gán fallback cho process.env. Khai báo required trong schema và fail-fast (rule 8.1).",
    },
    {
      selector: "LogicalExpression[operator='??'] > MemberExpression.left[object.object.name='process'][object.property.name='env']",
      message: "Không gán fallback cho process.env. Khai báo required trong schema và fail-fast (rule 8.1).",
    },
  ],
}
```

> Rule này áp dụng cho **cấu hình/env**. Giá trị mặc định thuộc về nghiệp vụ (ví dụ `page = 1` trong DTO phân trang) là chuyện khác và vẫn hợp lệ.

---

## 9. Stateless Services — 🔴 P0

NestJS services mặc định là singleton.

Không lưu request-specific mutable state trong class instance.

**Lý do:** singleton được dùng chung cho mọi request. Nếu request A ghi `currentUser`, request B (chạy đồng thời) có thể đọc nhầm dữ liệu của A → **rò rỉ dữ liệu giữa các user**.

### Không:

```typescript
@Injectable()
export class UserService {
  private currentUser: User;

  async load(id: string): Promise<void> {
    this.currentUser = await this.repo.findById(id); // ❌ race condition giữa các request
  }

  getEmail(): string {
    return this.currentUser.email;
  }
}
```

### Nên:

```typescript
getUser(userId: string): Promise<User> {
  // ...
}
```

```typescript
@Injectable()
export class UserService {
  async getEmail(userId: string): Promise<string> {
    const user = await this.repo.findById(userId); // state nằm trong biến local
    return user.email;
  }
}
```

Request-specific data phải truyền qua method parameters hoặc context abstraction phù hợp.

**Khi cần context theo request** (ví dụ `requestId`, `tenantId`): dùng `AsyncLocalStorage` (qua `nestjs-cls`) thay vì lưu vào field của service.

```typescript
constructor(private readonly cls: ClsService) {}

log(msg: string): void {
  this.logger.log({ msg, requestId: this.cls.getId() });
}
```

---

## 10. Async/Await & Promise Safety — 🟠 P1

Không để floating promises.

Bật:

```text
@typescript-eslint/no-floating-promises
```

thành `error`.

Các Promise phải:

- `await`
- `return`
- hoặc được xử lý rõ ràng khi intentionally fire-and-forget

Fire-and-forget phải có error handling và lifecycle phù hợp.

**❌ Không nên**

```typescript
async register(dto: RegisterDto): Promise<void> {
  const user = await this.usersRepo.create(dto);
  this.mailService.sendWelcome(user.email); // ❌ floating: lỗi bị nuốt, có thể crash process
}
```

**✅ Nên — await khi kết quả quan trọng**

```typescript
await this.mailService.sendWelcome(user.email);
```

**✅ Nên — fire-and-forget có chủ đích, có xử lý lỗi**

```typescript
void this.mailService.sendWelcome(user.email).catch((err: unknown) => {
  this.logger.error('Send welcome mail failed', err instanceof Error ? err.stack : String(err));
});
```

**✅ Tốt hơn — đẩy vào queue để có retry**

```typescript
await this.mailQueue.add('welcome', { userId: user.id }, { attempts: 3, backoff: 5000 });
```

```javascript
// .eslintrc.js
rules: { '@typescript-eslint/no-floating-promises': 'error' }
```

---

## 11. Error Handling — 🟠 P1

Error phải có boundary rõ ràng.

Phân biệt:

```text
Domain/Application Error
        ↓
Error Mapping
        ↓
HTTP Response
```

Không để business logic phụ thuộc HTTP status code.

Không dùng exception để điều khiển flow bình thường của application.

Error response phải có format nhất quán.

**❌ Không nên**

```typescript
// dùng exception làm flow control
try {
  await this.usersRepo.findByEmailOrThrow(email);
  return true;            // tồn tại
} catch {
  return false;           // ❌ "không tìm thấy" là trường hợp bình thường, không phải lỗi
}
```

**✅ Nên**

```typescript
const user = await this.usersRepo.findByEmail(email); // trả về User | null
return user !== null;
```

**Format error response nhất quán**

```typescript
// mọi lỗi đều có cùng shape
{
  "statusCode": 404,
  "code": "USER_NOT_FOUND",
  "message": "User 123 not found",
  "path": "/users/123",
  "timestamp": "2026-01-01T10:00:00.000Z",
  "requestId": "abc-123"
}
```

```typescript
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest<Request>();
    const { status, code, message } = this.mapper.map(exception); // domain → http
    res.status(status).json({
      statusCode: status, code, message,
      path: req.url, timestamp: new Date().toISOString(),
    });
  }
}
```

> Với lỗi không xác định (500): log đầy đủ stack ở server nhưng chỉ trả message chung chung cho client.

### 11.1 Trả về lỗi được định nghĩa trước, không dùng magic string — 🟠 P1

Mọi lỗi (throw trong code và trả về cho client) phải dùng **`ErrorCode` được định nghĩa trước** ở một nơi duy nhất. Không tự viết chuỗi lỗi tùy ý ("User not found", "email_exists", "err-01"...) rải rác trong code.

**Lý do:**
- Client (frontend/mobile) cần **mã lỗi ổn định** để xử lý logic và đa ngôn ngữ. `message` là văn bản cho người đọc, có thể đổi câu chữ bất cứ lúc nào.
- So sánh chuỗi tự do rất dễ sai chính tả, không được compiler kiểm tra, không tìm được usage.
- Có một registry duy nhất → biết hệ thống có **những lỗi nào**, map status/message tập trung, dễ viết tài liệu API và test.

**❌ Không nên**

```typescript
throw new Error("User not found");                       // ❌ magic string
throw new BadRequestException("email already exists");   // ❌ HTTP exception + chuỗi tự do (vi phạm cả 2.2)
return { success: false, error: "NOT_FOUND" };           // ❌ mỗi nơi một kiểu chuỗi

// phía gọi phải so sánh chuỗi, đổi chữ là hỏng
if (err.message === "User not found") { ... }
```

**✅ Nên — một registry, kiểm tra exhaustive lúc compile**

```typescript
// common/errors/error-code.ts
export enum ErrorCode {
  USER_NOT_FOUND = "USER_NOT_FOUND",
  USER_NOT_ACTIVE = "USER_NOT_ACTIVE",
  EMAIL_ALREADY_EXISTS = "EMAIL_ALREADY_EXISTS",
  ORDER_NOT_FOUND = "ORDER_NOT_FOUND",
  FORBIDDEN_ACTION = "FORBIDDEN_ACTION",
  INTERNAL_ERROR = "INTERNAL_ERROR",
}

// common/errors/error-definitions.ts
interface ErrorDefinition {
  status: HttpStatus;
  message: string; // message mặc định cho người đọc
}

// Record<ErrorCode, ...> bắt buộc phải khai báo ĐỦ mọi code → thêm code mới mà quên map là lỗi compile
export const ERROR_DEFINITIONS: Record<ErrorCode, ErrorDefinition> = {
  [ErrorCode.USER_NOT_FOUND]:        { status: HttpStatus.NOT_FOUND,             message: "User not found" },
  [ErrorCode.USER_NOT_ACTIVE]:       { status: HttpStatus.FORBIDDEN,             message: "User is not active" },
  [ErrorCode.EMAIL_ALREADY_EXISTS]:  { status: HttpStatus.CONFLICT,              message: "Email already exists" },
  [ErrorCode.ORDER_NOT_FOUND]:       { status: HttpStatus.NOT_FOUND,             message: "Order not found" },
  [ErrorCode.FORBIDDEN_ACTION]:      { status: HttpStatus.FORBIDDEN,             message: "Action is not allowed" },
  [ErrorCode.INTERNAL_ERROR]:        { status: HttpStatus.INTERNAL_SERVER_ERROR, message: "Internal server error" },
};

// common/errors/domain.error.ts
export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message?: string,
  ) {
    super(message ?? ERROR_DEFINITIONS[code].message);
  }
}
```

```typescript
// service: chỉ nói "lỗi gì" bằng code, không biết HTTP
if (existing) throw new DomainError(ErrorCode.EMAIL_ALREADY_EXISTS);

// filter: tra registry, không hardcode status ở nhiều nơi
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(error: DomainError, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const { status } = ERROR_DEFINITIONS[error.code];
    res.status(status).json({ statusCode: status, code: error.code, message: error.message });
  }
}
```

**Lỗi không xác định** (lỗi thư viện, bug) cũng phải ra dưới một code định nghĩa trước, không lộ nội dung gốc:

```typescript
// AllExceptionsFilter
const code = exception instanceof DomainError ? exception.code : ErrorCode.INTERNAL_ERROR;
```

**Test theo code, không theo message**

```typescript
await expect(service.createUser(dto)).rejects.toMatchObject({ code: ErrorCode.EMAIL_ALREADY_EXISTS });
// e2e
expect(res.body.code).toBe(ErrorCode.EMAIL_ALREADY_EXISTS);
```

**Enforce:** cấm `throw new Error("...")` với chuỗi literal trong tầng application/domain.

```javascript
"no-restricted-syntax": ["error", {
  selector: "ThrowStatement > NewExpression[callee.name='Error'] > Literal",
  message: "Dùng DomainError(ErrorCode.X) thay vì Error với chuỗi tự do (rule 11.1).",
}],
```

---

## 12. Testing & Quality Gate — 🟠 P1

### Unit Test — 🟠 P1

Logic nghiệp vụ quan trọng phải có unit test.

Không dùng coverage percentage như mục tiêu duy nhất. Coverage phải đi cùng với chất lượng test.

Có thể đặt threshold, ví dụ:

```text
80%+
```

nhưng các critical business paths phải được test bất kể coverage tổng thể.

**Ví dụ unit test cho business rule**

```typescript
describe('ScoringService', () => {
  const service = new ScoringService();

  it('trả về 10 điểm cho thành tích cấp quốc gia', () => {
    expect(service.calculate(AchievementLevel.NATIONAL)).toBe(10);
  });

  it('ném lỗi khi level không hợp lệ', () => {
    expect(() => service.calculate('UNKNOWN' as AchievementLevel))
      .toThrow(InvalidAchievementLevelError);
  });
});
```

**Ví dụ test service với mock dependency**

```typescript
describe('OrdersService.createOrder', () => {
  it('từ chối khi user không active', async () => {
    const usersService = { getActiveUserOrThrow: jest.fn().mockRejectedValue(new UserNotActiveError('u1')) };
    const service = new OrdersService(ordersRepoMock, usersService as any);

    await expect(service.createOrder('u1', dto)).rejects.toBeInstanceOf(UserNotActiveError);
    expect(ordersRepoMock.create).not.toHaveBeenCalled();
  });
});
```

### E2E Test — 🟡 P2 (nâng lên 🟠 P1 cho API quan trọng: auth, thanh toán, phân quyền)

Controller/API quan trọng phải có E2E test để kiểm tra:

- Routing
- Validation
- Authentication
- Authorization
- Guards
- Interceptors
- Exception filters
- Database integration khi cần

**Ví dụ E2E**

```typescript
describe('GET /orders/:id (e2e)', () => {
  it('401 khi chưa đăng nhập', () =>
    request(app.getHttpServer()).get(`/orders/${orderId}`).expect(401));

  it('404 khi đơn thuộc về user khác', () =>
    request(app.getHttpServer())
      .get(`/orders/${orderOfUserB}`)
      .set('Authorization', `Bearer ${tokenUserA}`)
      .expect(404));

  it('200 và không lộ field nội bộ', async () => {
    const res = await request(app.getHttpServer())
      .get(`/orders/${orderOfUserA}`)
      .set('Authorization', `Bearer ${tokenUserA}`)
      .expect(200);
    expect(res.body).not.toHaveProperty('internalNote');
  });

  it('400 khi id không phải UUID', () =>
    request(app.getHttpServer())
      .get('/orders/not-a-uuid')
      .set('Authorization', `Bearer ${tokenUserA}`)
      .expect(400));
});
```

---

## 13. Dependency & Architecture Quality Gate — 🟠 P1

CI/CD phải kiểm tra tối thiểu:

- TypeScript compilation
- ESLint
- Unit tests
- E2E tests theo scope
- Circular dependencies
- Unused dependencies/imports
- Security-sensitive lint rules

Architecture rule càng quan trọng càng nên được enforce bằng tooling thay vì chỉ ghi trong Markdown.

**Ví dụ scripts**

```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "lint": "eslint \"src/**/*.ts\" --max-warnings 0",
    "test": "jest --coverage",
    "test:e2e": "jest --config test/jest-e2e.json",
    "check:cycles": "madge --circular --extensions ts src",
    "check:unused": "knip"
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
      - run: npm run check:cycles
      - run: npm run check:unused
      - run: npm test
      - run: npm run test:e2e
```

**Ưu tiên enforce bằng tool cho các rule 🔴 P0/🟠 P1** (1.1, 1.3, 2.2, 7, 10) để không phụ thuộc vào việc reviewer nhớ.

---

### 13.1 Git Hygiene & Repository Integrity: Cấm commit file không rõ nguồn gốc — 🔴 P0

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

## 14. Nguyên tắc thiết kế tổng quát — 🟢 P3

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

Nhưng không reuse nếu reuse làm sai boundary hoặc tạo coupling không cần thiết.

Mục tiêu cuối cùng:

```text
High Cohesion
+
Low Coupling
+
Explicit Boundaries
+
Testability
+
Predictable Failure
```

**Ví dụ: reuse nhưng đúng boundary**

```typescript
// ✅ Reuse qua public API của module
const user = await this.usersService.getActiveUserOrThrow(id);

// ❌ "Reuse" bằng cách copy-paste query của Users sang Orders
//    → tái sử dụng code nhưng phá boundary (vi phạm 1.1)
```

---

## Phụ lục A: Checklist Review PR (NestJS)

**🔴 P0 — Chặn merge nếu thiếu**
- [ ] Không inject Repository/Schema của module khác (1.1)
- [ ] Không có circular dependency (1.3)
- [ ] Use case nhiều bước ghi dữ liệu nằm trong transaction (3)
- [ ] Endpoint có kiểm tra quyền trên resource cụ thể, không chỉ đăng nhập (4)
- [ ] Mọi input có DTO + validation; `whitelist`/`forbidNonWhitelisted` bật (5)
- [ ] Response dùng Response DTO, không lộ field nhạy cảm (6)
- [ ] Service không giữ state theo request (9)
- [ ] Không có fallback/default ngầm cho env/config (`|| "..."`, `??`, `.default()`); thiếu biến thì app fail-fast (8.1)
- [ ] Không có file không rõ nguồn gốc, file rác OS (`%SystemDrive%`, `.DS_Store`), binary lạ hay cache hệ thống trong PR (13.1)

**🟠 P1 — Chặn merge, có thể xin ngoại lệ có lý do**
- [ ] Module chỉ export Service (1.2)
- [ ] Controller không có business rule (2.1); Service không import `HttpException` (2.2); Repository không có business rule (2.3)
- [ ] Không `any`, `strict` bật (7.1)
- [ ] Config được validate lúc khởi động (8)
- [ ] Không floating promise (10)
- [ ] Domain error được map qua filter, format nhất quán (11)
- [ ] Lỗi dùng `ErrorCode` định nghĩa trước, không magic string (11.1)
- [ ] Logic nghiệp vụ mới có unit test (12)
- [ ] CI xanh: typecheck, lint, test, cycles (13)

**🟡 P2 / 🟢 P3 — Gợi ý**
- [ ] Explicit return type cho public method (7.2)
- [ ] E2E cho API mới (12)
- [ ] Reuse/extend trước khi tạo mới (14)

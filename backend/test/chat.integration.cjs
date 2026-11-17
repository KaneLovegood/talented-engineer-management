/* Run after pnpm build with TEST_MONGODB_URI pointing at an isolated local database.
 * CHAT_TEST_SERVER=1 keeps the fixture server on 127.0.0.1:3000 for browser checks.
 * The fixture authentication below exists only in this test process.
 */
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const { APP_GUARD } = require('@nestjs/core');
const { ValidationPipe, UnauthorizedException } = require('@nestjs/common');
const { ConfigService } = require('@nestjs/config');
const { MongooseModule, getModelToken } = require('@nestjs/mongoose');
const request = require('supertest');
const { ChatController } = require('../dist/chat/chat.controller');
const { ChatService } = require('../dist/chat/chat.service');
const { ChatDirectoryService } = require('../dist/chat/chat-directory.service');
const { ChatStreamService } = require('../dist/chat/chat-stream.service');
const { AuthService } = require('../dist/auth/auth.service');
const { AccessTokenGuard } = require('../dist/auth/guards/access-token.guard');
const { CsrfGuard } = require('../dist/auth/guards/csrf.guard');
const { ChatMessageEntity, ChatMessageSchema } = require('../dist/chat/chat-message.schema');
const { AuthUserEntity, AuthUserSchema } = require('../dist/auth/schemas/auth-user.schema');
const {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} = require('../dist/enrollments/schemas/program-enrollment.schema');
const { ProgramEntity, ProgramSchema } = require('../dist/programs/schemas/program.schema');

const ids = {
  student: '507f1f77bcf86cd799439011',
  teacher: '507f1f77bcf86cd799439012',
  outsider: '507f1f77bcf86cd799439013',
  admin: '507f1f77bcf86cd799439014',
};
const programId = '4b456c8a-bded-4fe4-b4d6-7a20d1b0548d';
const names = {
  student: 'Nguyễn Minh Anh',
  teacher: 'Giảng viên phụ trách KSTN',
  outsider: 'Giảng viên chương trình khác',
  admin: 'Quản trị hệ thống',
};
const roles = {
  student: 'STUDENT',
  teacher: 'KSTN_PROGRAM_COORDINATOR',
  outsider: 'KSTN_PROGRAM_COORDINATOR',
  admin: 'SYSTEM_ADMINISTRATOR',
};
const tokens = Object.fromEntries(
  Object.keys(ids).map((key) => [
    key,
    `fixture.${Buffer.from(
      JSON.stringify({
        authVersion: 1,
        tokenType: 'access',
        role: roles[key],
        sessionId: 'test-only',
        sub: ids[key],
        exp: 9999999999,
      }),
    ).toString('base64url')}.fixture`,
  ]),
);
const users = Object.fromEntries(
  Object.keys(ids).map((key) => [
    key,
    {
      id: ids[key],
      name: names[key],
      roleCodes: [roles[key]],
      role: roles[key],
      email: `${key}@iuh.edu.vn`,
      institutionalEmail: `${key}@iuh.edu.vn`,
      institutionalCode: key,
      facultyCodes: ['CNTT'],
      majorCodes: ['KTPM'],
      programIds: key === 'teacher' ? [programId] : [],
      permissions: [],
      createdAt: null,
    },
  ]),
);

async function main() {
  const uri = process.env.TEST_MONGODB_URI;
  assert(
    uri && /^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(uri),
    'Use an isolated loopback TEST_MONGODB_URI',
  );
  const testModule = await Test.createTestingModule({
    imports: [
      MongooseModule.forRoot(uri),
      MongooseModule.forFeature([
        { name: ChatMessageEntity.name, schema: ChatMessageSchema },
        { name: AuthUserEntity.name, schema: AuthUserSchema },
        { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
        { name: ProgramEntity.name, schema: ProgramSchema },
      ]),
    ],
    controllers: [ChatController],
    providers: [
      ChatService,
      ChatDirectoryService,
      ChatStreamService,
      { provide: ConfigService, useValue: { getOrThrow: () => 'http://localhost:4000' } },
      {
        provide: AuthService,
        useValue: {
          authenticateAccessToken: async (token) => {
            const key = Object.keys(tokens).find((name) => tokens[name] === token);
            if (!key) throw new UnauthorizedException();
            return users[key];
          },
        },
      },
      { provide: APP_GUARD, useClass: AccessTokenGuard },
      { provide: APP_GUARD, useClass: CsrfGuard },
    ],
  }).compile();
  const app = testModule.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }),
  );
  // Browser authentication fixture: no real account/password is used or changed.
  app.getHttpAdapter().get('/api/auth/me', (req, res) => {
    const key = Object.keys(tokens).find((name) => req.headers.cookie?.includes(tokens[name]));
    if (!key) return res.status(401).json({ message: 'Fixture login required' });
    res.json(users[key]);
  });
  const accountModel = app.get(getModelToken(AuthUserEntity.name));
  const messageModel = app.get(getModelToken(ChatMessageEntity.name));
  const enrollmentModel = app.get(getModelToken(ProgramEnrollmentEntity.name));
  const programModel = app.get(getModelToken(ProgramEntity.name));
  // Refuse to reuse a database containing existing data.
  assert.equal(await accountModel.countDocuments(), 0, 'Test database must be empty');
  await Promise.all([
    messageModel.init(),
    accountModel.init(),
    enrollmentModel.init(),
    programModel.init(),
  ]);
  await accountModel.create(
    Object.keys(users).map((key) => ({
      _id: ids[key],
      name: names[key],
      institutionalEmail: users[key].email,
      institutionalCode: key,
      role: roles[key],
      status: 'ACTIVE',
      programIds: users[key].programIds,
      passwordHash: 'unused-test-fixture',
    })),
  );
  await programModel.create({
    _id: programId,
    code: 'FIT_SE_K21',
    name: 'Kỹ thuật phần mềm K21',
    majorCode: 'KTPM',
    facultyCode: 'CNTT',
    entryCohortCode: 'K21',
    entryYear: 2025,
    status: 'ACTIVE',
    createdByUserId: ids.admin,
  });
  await enrollmentModel.create({
    studentId: ids.student,
    programId,
    status: 'ACTIVE',
    admittedAt: new Date(),
    entryCycleId: 'test-cycle',
  });
  await app.listen(process.env.CHAT_TEST_SERVER ? 3000 : 0, '127.0.0.1');
  const server = app.getHttpServer();
  const address = server.address();
  const send = (who, peer, input) =>
    request(server)
      .post(`/api/chat/peers/${ids[peer]}/messages`)
      .set('Cookie', `access_token=${tokens[who]}`)
      .set('Origin', 'http://localhost:4000')
      .send(input);
  const get = (who, path) =>
    request(server).get(`/api/chat/${path}`).set('Cookie', `access_token=${tokens[who]}`);
  await request(server).get('/api/chat/conversations').expect(401);
  const contacts = await get('student', 'contacts').expect(200);
  assert.deepEqual(
    contacts.body.map((peer) => peer.id),
    [ids.teacher],
  );
  await send('student', 'outsider', { content: 'forbidden', clientMessageId: randomUUID() }).expect(
    403,
  );
  await send('student', 'teacher', { content: '   ', clientMessageId: randomUUID() }).expect(400);
  await send('student', 'teacher', { content: 'bad key', clientMessageId: 'invalid' }).expect(400);
  await send('student', 'teacher', {
    content: 'x'.repeat(4001),
    clientMessageId: randomUUID(),
  }).expect(400);
  await request(server)
    .post(`/api/chat/peers/${ids.teacher}/messages`)
    .set('Cookie', `access_token=${tokens.student}`)
    .set('Origin', 'https://untrusted.invalid')
    .send({ content: 'blocked origin', clientMessageId: randomUUID() })
    .expect(403);
  const abort = new AbortController();
  const eventResponse = await fetch(`http://127.0.0.1:${address.port}/api/chat/stream`, {
    headers: { Cookie: `access_token=${tokens.teacher}` },
    signal: abort.signal,
  });
  assert.equal(eventResponse.status, 200);
  const reader = eventResponse.body.getReader();
  await reader.read();
  const input = {
    content: 'Thầy ơi, em muốn hỏi về chương trình KSTN.',
    clientMessageId: randomUUID(),
  };
  const copies = await Promise.all([
    send('student', 'teacher', input).expect(201),
    send('student', 'teacher', input).expect(201),
  ]);
  assert.equal(copies[0].body.id, copies[1].body.id);
  assert.equal(await messageModel.countDocuments(), 1);
  const event = await Promise.race([
    reader.read(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('SSE delivery timeout')), 3000)),
  ]);
  assert.match(new TextDecoder().decode(event.value), /chat.changed/);
  abort.abort();
  const inbox = await get('teacher', 'conversations').expect(200);
  assert.equal(inbox.body[0].unreadCount, 1);
  const foreignHistory = await get('outsider', `peers/${ids.student}/messages`).expect(403);
  assert(!foreignHistory.body.messages);
  await get('outsider', 'conversations')
    .expect(200)
    .then((res) => assert.equal(res.body.length, 0));
  await request(server)
    .patch(`/api/chat/peers/${ids.student}/read`)
    .set('Cookie', `access_token=${tokens.teacher}`)
    .set('Origin', 'http://localhost:4000')
    .send({ throughMessageId: copies[0].body.id })
    .expect(204);
  const seen = await get('student', `peers/${ids.teacher}/messages`).expect(200);
  assert(seen.body.messages[0].readAt);
  await send('teacher', 'student', {
    content: 'Chào em, em cần thầy hỗ trợ nội dung nào?',
    clientMessageId: randomUUID(),
  }).expect(201);
  await enrollmentModel.updateOne({ studentId: ids.student }, { $set: { status: 'INACTIVE' } });
  await send('student', 'teacher', {
    content: 'No longer assigned',
    clientMessageId: randomUUID(),
  }).expect(403);
  await get('student', `peers/${ids.teacher}/messages`)
    .expect(200)
    .then((res) => {
      assert.equal(res.body.peer.canMessage, false);
      assert.equal(res.body.messages.length, 2);
    });
  await enrollmentModel.updateOne({ studentId: ids.student }, { $set: { status: 'ACTIVE' } });
  console.log(
    'PASS: authenticated HTTP, CSRF, assignment scope, validation, concurrent deduplication, unread/read receipts, SSE delivery, history privacy and reassignment',
  );
  if (process.env.CHAT_TEST_SERVER) {
    console.log('CHAT_FIXTURE_READY http://127.0.0.1:3000');
    process.on('SIGINT', async () => {
      await app.close();
      process.exit(0);
    });
  } else await app.close();
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});

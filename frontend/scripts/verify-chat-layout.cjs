/* Start backend/test/chat.integration.cjs with CHAT_TEST_SERVER=1 and frontend pnpm dev first.
 * The chat API/SSE is real; unrelated dashboard data is a browser-only fixture.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const base = 'http://localhost:4000';
const output = path.join(process.env.TEMP || '/tmp', 'kstn-chat-verification');
const ids = {
  student: '507f1f77bcf86cd799439011',
  teacher: '507f1f77bcf86cd799439012',
  admin: '507f1f77bcf86cd799439014',
};
const roles = {
  student: 'STUDENT',
  teacher: 'KSTN_PROGRAM_COORDINATOR',
  admin: 'SYSTEM_ADMINISTRATOR',
};
const program = {
  id: '4b456c8a-bded-4fe4-b4d6-7a20d1b0548d',
  code: 'FIT_SE_K21',
  name: 'Kỹ thuật phần mềm K21',
  majorName: 'Kỹ thuật phần mềm',
  majorCode: 'KTPM',
  facultyCode: 'CNTT',
  entryCohortCode: 'K21',
  status: 'ACTIVE',
  talentedEngineerYear: 1,
};
const cycle = {
  id: 'test-cycle',
  programId: program.id,
  name: 'Xét tuyển đầu vào Năm 1 - KSTN - KTPM K21',
  quota: 20,
  roundNumber: 1,
  type: 'ADMISSION',
  status: 'IN_PROGRESS',
  academicYear: '2026-2027',
  applicationEndAt: '2026-11-23T10:49:00Z',
  applicationStartAt: '2026-11-01T00:00:00Z',
  intakePaused: false,
};

async function makePage(browser, who, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const token = `fixture.${Buffer.from(JSON.stringify({ authVersion: 1, tokenType: 'access', role: roles[who], sessionId: 'test-only', sub: ids[who], exp: 9999999999 })).toString('base64url')}.fixture`;
  await context.addCookies([{ name: 'access_token', value: token, url: base }]);
  await context.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/chat/') || url.pathname === '/api/auth/me')
      return route.continue();
    let data = [];
    if (url.pathname === '/api/programs') data = [program];
    else if (url.pathname === '/api/program-cycles')
      data = { items: [cycle], pagination: { total: 1, totalPages: 1, hasNextPage: false } };
    else if (url.pathname === '/api/system-config') data = {};
    else if (url.pathname.includes('appearance')) data = { appearance: null };
    else if (url.pathname.includes('unread-count')) data = { count: 0 };
    else if (url.pathname === '/api/user-workspace/contacts')
      data = {
        system: [
          {
            id: ids.teacher,
            name: 'Giảng viên phụ trách KSTN',
            email: 'teacher@iuh.edu.vn',
            role: 'KSTN_PROGRAM_COORDINATOR',
          },
        ],
        personal: [],
      };
    if (url.pathname.endsWith('/stream'))
      return route.fulfill({ contentType: 'text/event-stream', body: ': fixture\n\n' });
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${base}/dashboard/${who === 'admin' ? 'admission-cycles' : 'notifications'}`);
  await page.getByRole('button', { name: 'Thông báo', exact: true }).waitFor({ timeout: 60000 });
  return { page, context, errors };
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const admin = await makePage(browser, 'admin');
    const table = admin.page.getByRole('table', { name: 'Danh sách đợt xét tuyển' });
    await table.waitFor();
    for (const width of [1440, 768, 390]) {
      await admin.page.setViewportSize({ width, height: 900 });
      if (width >= 640) {
        const cells = await table.locator('thead th').evaluateAll((elements) =>
          elements.map((element) => {
            const rect = element.getBoundingClientRect();
            return { x: rect.x, y: rect.y, width: rect.width };
          }),
        );
        assert.equal(cells.length, 5);
        assert(
          cells.every((cell) => Math.abs(cell.y - cells[0].y) < 2),
          'headers must share one row',
        );
        assert(
          cells.every((cell, index) => !index || cell.x > cells[index - 1].x),
          'columns must advance horizontally',
        );
      }
      assert(
        await admin.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'no page horizontal overflow',
      );
      await admin.page.screenshot({
        animations: 'disabled',
        path: path.join(output, `admissions-${width}.png`),
      });
      await admin.page.getByRole('button', { name: 'Thông báo', exact: true }).click();
      const popup = admin.page
        .getByRole('heading', { name: 'Thông báo', exact: true })
        .locator('..')
        .locator('..')
        .locator('..');
      const box = await popup.boundingBox();
      assert(
        box && box.width >= 300 && box.x >= 0 && box.x + box.width <= width + 1,
        'notification popup fits viewport',
      );
      await admin.page.screenshot({
        animations: 'disabled',
        path: path.join(output, `notifications-${width}.png`),
      });
      await admin.page.getByRole('button', { name: 'Thông báo', exact: true }).click();
    }
    const student = await makePage(browser, 'student', 390);
    const teacher = await makePage(browser, 'teacher');
    await student.page
      .getByRole('button', { name: /^Tin nhắn/ })
      .first()
      .click();
    await student.page.getByRole('button', { name: 'Liên hệ', exact: true }).click();
    const assigned = student.page.getByRole('button', { name: /Giảng viên phụ trách KSTN/ });
    await assigned.waitFor();
    assert.equal(
      await student.page.getByRole('button', { name: /Giảng viên chương trình khác/ }).count(),
      0,
    );
    await student.page.screenshot({
      animations: 'disabled',
      path: path.join(output, 'student-contacts-390.png'),
    });
    await assigned.click();
    await student.page.getByRole('textbox', { name: 'Tin nhắn', exact: true }).waitFor();
    await teacher.page
      .getByRole('button', { name: /^Tin nhắn/ })
      .first()
      .click();
    await teacher.page.getByRole('button', { name: /Nguyễn Minh Anh/ }).click();
    const content = `Em muốn hỏi lịch học KSTN ${Date.now()}`;
    await student.page.getByRole('textbox', { name: 'Tin nhắn', exact: true }).fill(content);
    await student.page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
    await teacher.page.getByText(content, { exact: true }).waitFor({ timeout: 10000 });
    const reply = `Thầy đã nhận được câu hỏi ${Date.now()}`;
    await teacher.page.getByRole('textbox', { name: 'Tin nhắn', exact: true }).fill(reply);
    await teacher.page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
    await student.page.getByText(reply, { exact: true }).waitFor({ timeout: 10000 });
    for (const width of [390, 768, 1440]) {
      await student.page.setViewportSize({ width, height: 900 });
      await student.page.screenshot({
        animations: 'disabled',
        path: path.join(output, `chat-${width}.png`),
      });
      assert(
        await student.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      );
      const composer = await student.page
        .getByRole('textbox', { name: 'Tin nhắn', exact: true })
        .boundingBox();
      assert(composer && composer.x >= 0 && composer.y + composer.height <= 900);
    }
    await student.page.reload();
    await student.page.getByRole('button', { name: /Giảng viên phụ trách KSTN/ }).click();
    await student.page.getByText(reply, { exact: true }).waitFor();
    await student.context.setOffline(true);
    await student.page
      .getByRole('textbox', { name: 'Tin nhắn', exact: true })
      .fill('Tin gửi khi mất kết nối');
    await student.page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
    await student.page.getByRole('button', { name: 'Gửi lại', exact: true }).waitFor();
    await student.context.setOffline(false);
    await student.page.getByRole('button', { name: 'Gửi lại', exact: true }).click();
    await teacher.page
      .getByText('Tin gửi khi mất kết nối', { exact: true })
      .waitFor({ timeout: 10000 });
    assert.equal(
      await teacher.page.getByText('Tin gửi khi mất kết nối', { exact: true }).count(),
      1,
    );
    for (const fixture of [admin, student, teacher]) assert.deepEqual(fixture.errors, []);
    console.log(
      'PASS: table columns, notification bounds, mobile/tablet/desktop, assigned contacts, two-account realtime, persistence, offline retry, no browser exceptions',
    );
    console.log(`Screenshots: ${output}`);
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});

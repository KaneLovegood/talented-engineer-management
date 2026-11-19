/* Captures real screenshots of the KSTN web interface with step callouts
 * directly over live UI elements into frontend/public/ai-guides/*.png.
 * Run from frontend/: node scripts/capture-ai-guide-screenshots.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE_URL = process.env.CAPTURE_BASE_URL || 'http://localhost:4000';
const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'ai-guides');

const IDS = {
  coordinator: '507f1f77bcf86cd799439012',
  program: '4b456c8a-bded-4fe4-b4d6-7a20d1b0548d',
  student: '507f1f77bcf86cd799439011',
  staff: '507f1f77bcf86cd799439014',
};

const ALL_STAFF_PERMS = [
  'PROGRAM_READ',
  'PROGRAM_CREATE',
  'PROGRAM_UPDATE',
  'PROGRAM_DELETE',
  'PROGRAM_APPROVE',
  'PROGRAM_CYCLE_READ',
  'PROGRAM_CYCLE_CREATE',
  'PROGRAM_CYCLE_UPDATE',
  'PROGRAM_CYCLE_APPROVE',
  'CRITERIA_READ',
  'CRITERIA_CREATE',
  'CRITERIA_UPDATE',
  'ACHIEVEMENT_READ',
  'COORDINATOR_READ',
  'USER_READ',
  'ROLE_READ',
  'SYSTEM_CONFIG_READ',
  'SYSTEM_CONFIG_UPDATE',
  'SEO_CONFIG_READ',
  'FACULTY_READ',
  'MAJOR_READ',
];

function makeJwtCookie(sub, role) {
  const payload = {
    authVersion: 1,
    exp: 9999999999,
    role,
    sessionId: 'capture-session',
    sub,
    tokenType: 'access',
  };
  return `fixture.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.fixture`;
}

const FIXTURE_DATA = {
  program: {
    code: 'FIT_SE_K21',
    createdAt: '2026-09-01T00:00:00.000Z',
    description: 'Chương trình đào tạo Kỹ sư Tài năng ngành Kỹ thuật phần mềm khóa 21',
    entryCohortCode: 'K21',
    entryYear: 2025,
    facultyCode: 'CNTT',
    facultyName: 'Khoa Công nghệ Thông tin',
    id: IDS.program,
    majorCode: 'KTPM',
    majorName: 'Kỹ thuật phần mềm',
    name: 'Kỹ sư Tài năng Kỹ thuật phần mềm K21',
    status: 'ACTIVE',
    talentedEngineerYear: 1,
    totalClassCapacity: 30,
  },
  cycle: {
    academicYear: '2026-2027',
    allowPaperSubmission: true,
    applicationEndAt: '2026-12-20T16:59:00.000Z',
    applicationStartAt: '2026-10-01T00:00:00.000Z',
    criteria: [
      {
        achievementTypeId: 'type-gpa',
        code: 'GPA',
        condition: 'GPA >= 3.2',
        evidence: 'Bảng điểm học kỳ',
        inputSchema: [],
        isMandatory: true,
        maxScore: 40,
        name: 'Điểm học lực tích lũy (GPA)',
        pointsDescription: 'Tối đa 40 điểm',
        requiresStudentSelection: true,
      },
    ],
    id: '01930000-0000-7000-8000-000000000001',
    intakePaused: false,
    isExpired: false,
    name: 'Tuyển sinh KSTN K21 - Đợt 1',
    programCode: 'FIT_SE_K21',
    programId: IDS.program,
    programName: 'Kỹ sư Tài năng Kỹ thuật phần mềm K21',
    quota: 30,
    reviewEndAt: '2026-12-28T16:59:00.000Z',
    reviewStartAt: '2026-12-21T00:00:00.000Z',
    roundNumber: 1,
    scoringRuleSet: {
      code: 'RS-K21',
      id: '01930000-0000-7000-8000-000000000010',
      title: 'Bộ tiêu chí tuyển sinh KSTN K21',
      versionCode: 'v1',
    },
    status: 'IN_PROGRESS',
    type: 'ADMISSION',
  },
};

function buildApiHandler(role, options = {}) {
  const isStudent = role === 'STUDENT';
  const authUser = isStudent
    ? {
        avatarUrl: null,
        createdAt: null,
        email: '21001234.anh@student.iuh.edu.vn',
        facultyCodes: ['CNTT'],
        id: IDS.student,
        institutionalCode: '21001234',
        majorCodes: ['KTPM'],
        name: 'Nguyễn Minh Anh',
        permissions: [
          'ACHIEVEMENT_READ',
          'ACHIEVEMENT_CREATE',
          'ACHIEVEMENT_UPDATE',
          'ACHIEVEMENT_DELETE',
        ],
        programIds: [IDS.program],
        roleCodes: ['STUDENT'],
      }
    : {
        avatarUrl: null,
        createdAt: null,
        email: 'giangvien.kstn@iuh.edu.vn',
        facultyCodes: ['CNTT'],
        id: IDS.staff,
        institutionalCode: 'GV0012',
        majorCodes: ['KTPM'],
        name: 'TS. Trần Hoàng Nam',
        permissions: ALL_STAFF_PERMS,
        programIds: [IDS.program],
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
      };

  const studentApp = {
    academicYear: '2026-2027',
    applicationForm: {},
    attemptNumber: 1,
    blockedReasonCode: null,
    canEdit: true,
    canReapply: false,
    canSubmit: true,
    cycleId: FIXTURE_DATA.cycle.id,
    cycleName: FIXTURE_DATA.cycle.name,
    decisionReason: 'Vui lòng bổ sung bản scan bảng điểm có dấu xác nhận rõ nét.',
    draft: null,
    draftRevision: 1,
    facultyName: 'Khoa Công nghệ Thông tin',
    hasSubmittedSuccessfully: true,
    id: '01930000-0000-7000-8000-000000000020',
    lastResubmittedAt: null,
    lastSavedAt: '2026-11-18T10:00:00.000Z',
    paperReceivedAt: null,
    programCode: FIXTURE_DATA.program.code,
    programId: IDS.program,
    programName: FIXTURE_DATA.program.name,
    requiresCriteriaResubmission: true,
    resubmitCount: 0,
    reviewRevision: 1,
    selections: [],
    sourceApplicationId: null,
    status: 'NEEDS_SUPPLEMENT',
    submissionMethod: 'ONLINE',
    submissionRevision: 1,
    submittedAt: '2026-11-17T08:30:00.000Z',
    totalScore: 78,
    updatedAt: '2026-11-18T10:00:00.000Z',
  };

  const achievementItem = {
    achievementType: {
      attributesSchema: [],
      code: 'IELTS',
      configurationType: 'LANGUAGE_CERTIFICATE',
      description: 'Chứng chỉ tiếng Anh quốc tế',
      id: 'type-ielts',
      name: 'Chứng chỉ Ngoại ngữ IELTS',
    },
    aiJobId: null,
    attributes: {},
    createdAt: '2026-11-10T00:00:00.000Z',
    evidence: [
      {
        documentType: 'CERTIFICATE',
        fileId: 'file-1',
        id: 'ev-1',
        mimeType: 'application/pdf',
        originalName: 'IELTS_7.0_MinhAnh.pdf',
        sizeBytes: 512000,
        verificationStatus: 'VERIFIED',
      },
    ],
    id: '01930000-0000-7000-8000-000000000030',
    inWarehouse: true,
    issuedDate: '2026-06-15T00:00:00.000Z',
    issuer: 'British Council',
    level: 'Quốc tế',
    locked: false,
    numericValue: 7.0,
    reviewerComment: null,
    sourceFlow: 'MANUAL',
    status: 'APPROVED',
    submittedAt: '2026-11-10T01:00:00.000Z',
    textValue: '7.0 IELTS',
    title: 'Chứng chỉ IELTS Academic 7.0',
    updatedAt: '2026-11-10T01:00:00.000Z',
  };

  const reviewerRow = {
    academicYear: '2026-2027',
    attemptNumber: 1,
    cycleId: FIXTURE_DATA.cycle.id,
    cycleName: FIXTURE_DATA.cycle.name,
    facultyName: 'Khoa Công nghệ Thông tin',
    id: studentApp.id,
    programId: IDS.program,
    programName: FIXTURE_DATA.program.name,
    resubmitCount: 1,
    status: 'PENDING',
    studentCode: '21001234',
    studentEmail: '21001234.anh@student.iuh.edu.vn',
    studentId: IDS.student,
    studentName: 'Nguyễn Minh Anh',
    submissionMethod: 'ONLINE',
    submittedAt: '2026-11-18T09:15:00.000Z',
    totalScore: 84.5,
  };

  const ruleSet = {
    code: 'RS-K21',
    createdAt: '2026-10-01T00:00:00.000Z',
    description: 'Bộ tiêu chí xét tuyển đầu vào KSTN năm 2026-2027',
    id: '01930000-0000-7000-8000-000000000010',
    isSystemTemplate: false,
    lifecycle: 'ACTIVE',
    majorCode: 'KTPM',
    name: 'Bộ tiêu chí KSTN KTPM K21',
    publicationScope: 'DEPARTMENT',
    status: 'ACTIVE',
    templateKind: 'ADMISSION',
    updatedAt: '2026-11-01T00:00:00.000Z',
    versionCount: 2,
  };

  return async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;

    if (p.endsWith('/stream')) {
      return route.fulfill({ body: ': fixture\n\n', contentType: 'text/event-stream' });
    }

    let data = [];
    if (p === '/api/auth/me') data = authUser;
    else if (p === '/api/auth/me/appearance') data = { appearance: null };
    else if (p === '/api/system-config' || p === '/api/system-config/admin') {
      data = {
        address: '12 Nguyễn Văn Bảo, P.4, Q.Gò Vấp, TP.HCM',
        allowedEvidenceExtensions: 'pdf,png,jpg,jpeg',
        announcementEnabled: false,
        contactEmail: 'kstn@fit.iuh.edu.vn',
        contactPhone: '028 38940 390',
        facultyName: 'Khoa Công nghệ Thông tin',
        institutionName: 'Trường Đại học Công nghiệp TP.HCM (IUH)',
        maxEvidenceFileSizeMb: 10,
        shortName: 'KSTN - IUH',
        staffGuide: '# Hướng dẫn Cán bộ\n- Duyệt hồ sơ tại mục **Đợt xét duyệt**.',
        studentGuide: '# Hướng dẫn Sinh viên\n- Nộp hồ sơ tại mục **Đợt xét tuyển**.',
        systemName: 'Hệ thống Quản lý Kỹ sư Tài năng - KSTN IUH',
      };
    } else if (p === '/api/notifications') {
      data = [
        {
          createdAt: '2026-11-19T06:30:00.000Z',
          data: { applicationId: studentApp.id, cycleId: FIXTURE_DATA.cycle.id },
          id: 'notif-1',
          message: 'Giảng viên đã gửi phản hồi yêu cầu bổ sung minh chứng bảng điểm.',
          read: false,
          title: 'Hồ sơ cần bổ sung minh chứng',
          type: 'APPLICATION_NEEDS_SUPPLEMENT',
        },
        {
          createdAt: '2026-11-18T08:00:00.000Z',
          data: { cycleId: FIXTURE_DATA.cycle.id },
          id: 'notif-2',
          message: 'Đợt Tuyển sinh KSTN K21 - Đợt 1 đang mở tiếp nhận hồ sơ.',
          read: true,
          title: 'Đợt xét tuyển KSTN đang mở',
          type: 'CYCLE_OPENED',
        },
      ];
    } else if (p === '/api/notifications/unread-count') data = { count: 1 };
    else if (p === '/api/chat/conversations') data = [];
    else if (p === '/api/chat/contacts') {
      data = [
        {
          canMessage: true,
          email: 'dieuphoivien.kstn@iuh.edu.vn',
          id: IDS.coordinator,
          name: 'TS. Lê Thị Thu Hà',
          programNames: [FIXTURE_DATA.program.name],
          role: 'KSTN_PROGRAM_COORDINATOR',
        },
      ];
    } else if (p === '/api/user-workspace/contacts') {
      data = {
        personal: [],
        system: [
          {
            email: 'dieuphoivien.kstn@iuh.edu.vn',
            id: IDS.coordinator,
            name: 'TS. Lê Thị Thu Hà',
            role: 'KSTN_PROGRAM_COORDINATOR',
          },
        ],
      };
    } else if (p === '/api/student/admission-cycles') data = [FIXTURE_DATA.cycle];
    else if (p === '/api/student/applications')
      data = options.emptyApplications ? [] : [studentApp];
    else if (p === '/api/programs/creation-options')
      data = { existingCodes: [], faculties: [], majors: [] };
    else if (p === '/api/student/achievement-warehouse') {
      data = {
        items: [achievementItem],
        summary: { canStore: true, limit: 20, remaining: 19, used: 1 },
      };
    } else if (p === '/api/student/achievement-warehouse/summary') {
      data = { canStore: true, limit: 20, remaining: 19, used: 1 };
    } else if (p === '/api/achievements/my') data = [achievementItem];
    else if (p === '/api/achievements/types') data = [achievementItem.achievementType];
    else if (p === '/api/student/me/class') {
      data = {
        class: { capacity: 30, code: 'DHKTPM21ATT', id: 'class-1', name: 'Lớp DHKTPM21ATT - KSTN' },
        currentKstnYear: 1,
        enrollmentId: 'enr-1',
        isAnnounced: true,
        program: {
          code: FIXTURE_DATA.program.code,
          entryCohortCode: 'K21',
          id: IDS.program,
          name: FIXTURE_DATA.program.name,
        },
      };
    } else if (p === '/api/student/me/class/members') {
      data = {
        items: [
          {
            classId: 'class-1',
            className: 'DHKTPM21A',
            cohort: 'K21',
            currentKstnYear: 1,
            enrollmentId: 'enr-1',
            id: IDS.student,
            institutionalEmail: '21001234.anh@student.iuh.edu.vn',
            name: 'Nguyễn Minh Anh',
            publishedFields: ['institutionalEmail'],
            studentCode: '21001234',
          },
          {
            classId: 'class-1',
            className: 'DHKTPM21B',
            cohort: 'K21',
            currentKstnYear: 1,
            enrollmentId: 'enr-2',
            id: 'stu-2',
            institutionalEmail: '21005678.minh@student.iuh.edu.vn',
            name: 'Trần Quang Minh',
            publishedFields: ['institutionalEmail'],
            studentCode: '21005678',
          },
        ],
        pagination: {
          hasNextPage: false,
          hasPreviousPage: false,
          limit: 40,
          page: 1,
          total: 2,
          totalPages: 1,
        },
      };
    } else if (p === '/api/programs') {
      data = url.searchParams.has('page')
        ? {
            items: [FIXTURE_DATA.program],
            pagination: {
              hasNextPage: false,
              hasPreviousPage: false,
              limit: 20,
              page: 1,
              total: 1,
              totalPages: 1,
            },
          }
        : [FIXTURE_DATA.program];
    } else if (p === '/api/program-cycles') {
      data = url.searchParams.has('page')
        ? {
            items: [FIXTURE_DATA.cycle],
            pagination: {
              hasNextPage: false,
              hasPreviousPage: false,
              limit: 20,
              page: 1,
              total: 1,
              totalPages: 1,
            },
          }
        : [FIXTURE_DATA.cycle];
    } else if (p === '/api/achievements/types') {
      data = [achievementItem.achievementType];
    } else if (p === '/api/reviewer/applications') {
      data =
        url.searchParams.has('limit') || url.searchParams.has('cursor')
          ? { hasMore: false, items: [reviewerRow], nextCursor: null, total: 1 }
          : [reviewerRow];
    } else if (p === '/api/reviewer/applications/stats') {
      data = {
        byCycle: [{ count: 12, cycleId: FIXTURE_DATA.cycle.id }],
        byStatus: { APPROVED: 6, NEEDS_SUPPLEMENT: 2, PENDING: 4, REJECTED: 0 },
        total: 12,
      };
    } else if (p === '/api/scoring/rule-sets') {
      data = {
        items: [ruleSet],
        pagination: {
          hasNextPage: false,
          hasPreviousPage: false,
          limit: 20,
          page: 1,
          total: 1,
          totalPages: 1,
        },
      };
    } else if (p === '/api/scoring/criterion-templates') {
      data = [];
    } else if (p.startsWith('/api/scoring/rule-sets/')) {
      data = { ...ruleSet, versions: [] };
    }

    return route.fulfill({
      body: JSON.stringify(data),
      contentType: 'application/json',
    });
  };
}

async function annotateTargets(page, targets) {
  await page.evaluate((list) => {
    document.querySelectorAll('[data-ai-capture-overlay]').forEach((el) => el.remove());

    const container = document.createElement('div');
    container.setAttribute('data-ai-capture-overlay', 'true');
    container.style.position = 'fixed';
    container.style.inset = '0';
    container.style.pointerEvents = 'none';
    container.style.zIndex = '99999';

    function isVisible(el) {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      const st = window.getComputedStyle(el);
      return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
    }

    for (const item of list) {
      let targetEl = null;
      if (item.selector) {
        const els = Array.from(document.querySelectorAll(item.selector));
        targetEl = els.find(isVisible) || null;
      }
      if (!targetEl && item.textMatch) {
        const scope =
          item.scope === 'main' ? document.querySelector('main') || document.body : document.body;
        const lower = item.textMatch.toLowerCase();
        const controls = Array.from(
          scope.querySelectorAll('button, a, [role="tab"], [role="button"], span, td, tr'),
        );
        targetEl =
          controls.find(
            (el) => isVisible(el) && (el.textContent || '').toLowerCase().includes(lower),
          ) || null;
      }
      if (!targetEl) continue;

      const rect = targetEl.getBoundingClientRect();
      const pad = 4;
      const box = document.createElement('div');
      box.style.position = 'fixed';
      box.style.left = `${Math.max(2, rect.left - pad)}px`;
      box.style.top = `${Math.max(2, rect.top - pad)}px`;
      box.style.width = `${rect.width + pad * 2}px`;
      box.style.height = `${rect.height + pad * 2}px`;
      box.style.border = '3px solid #dc2626';
      box.style.borderRadius = '12px';
      box.style.boxShadow = '0 0 0 4px rgba(220, 38, 38, 0.22)';
      box.style.background = 'rgba(220, 38, 38, 0.05)';

      const badge = document.createElement('div');
      badge.textContent = `Bước ${item.step}: ${item.label}`;
      badge.style.position = 'fixed';
      const placeBelow = rect.top < 42;
      badge.style.left = `${Math.max(6, Math.min(window.innerWidth - 220, rect.left))}px`;
      badge.style.top = placeBelow ? `${rect.bottom + 8}px` : `${Math.max(6, rect.top - 30)}px`;
      badge.style.background = '#dc2626';
      badge.style.color = '#ffffff';
      badge.style.fontFamily = 'Inter, sans-serif';
      badge.style.fontSize = '12px';
      badge.style.fontWeight = '700';
      badge.style.padding = '3px 10px';
      badge.style.borderRadius = '9999px';
      badge.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.22)';
      badge.style.whiteSpace = 'nowrap';

      container.appendChild(box);
      container.appendChild(badge);
    }

    document.body.appendChild(container);
  }, targets);
}

async function createSessionContext(browser, role, options = {}) {
  const context = await browser.newContext({
    deviceScaleFactor: 1.25,
    viewport: { height: 900, width: 1440 },
  });
  const sub = role === 'STUDENT' ? IDS.student : IDS.staff;
  await context.addCookies([
    { name: 'access_token', url: BASE_URL, value: makeJwtCookie(sub, role) },
  ]);
  await context.route('**/api/**', buildApiHandler(role, options));
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(60000);
  return { context, page };
}

async function captureGuide(page, filename, routePath, waitText, targets, beforeAnnotate) {
  await page.goto(`${BASE_URL}${routePath}`);
  await page
    .locator(`text=${waitText}`)
    .locator('visible=true')
    .first()
    .waitFor({ timeout: 45000 });
  await page.waitForTimeout(450);
  if (beforeAnnotate) {
    await beforeAnnotate(page);
    await page.waitForTimeout(300);
  }
  await annotateTargets(page, targets);
  await page.waitForTimeout(150);
  const outPath = path.join(OUTPUT_DIR, filename);
  await page.screenshot({ animations: 'disabled', path: outPath });
  console.log(`Captured real UI screenshot: ${filename}`);
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  try {
    const freshStudent = await createSessionContext(browser, 'STUDENT', {
      emptyApplications: true,
    });
    await captureGuide(
      freshStudent.page,
      'student_apply.png',
      '/dashboard/cycles',
      'Tuyển sinh KSTN K21',
      [
        { label: 'Đợt xét tuyển', selector: 'aside nav a[href="/dashboard/cycles"]', step: 1 },
        {
          label: 'Chọn đợt để nộp hồ sơ',
          scope: 'main',
          step: 2,
          textMatch: 'Tuyển sinh KSTN K21',
        },
      ],
    );
    await freshStudent.context.close();

    const student = await createSessionContext(browser, 'STUDENT');
    await captureGuide(
      student.page,
      'student_supplement.png',
      '/dashboard/applications',
      'Tuyển sinh KSTN K21',
      [
        { label: 'Hồ sơ xét tuyển', selector: 'a[href="/dashboard/applications"]', step: 1 },
        { label: 'Mở hồ sơ cần bổ sung', scope: 'main', step: 2, textMatch: 'Cần bổ sung' },
      ],
    );
    await captureGuide(
      student.page,
      'student_achievement.png',
      '/dashboard/achievements',
      'Chứng chỉ IELTS Academic 7.0',
      [
        { label: 'Thành tích cá nhân', selector: 'a[href="/dashboard/achievements"]', step: 1 },
        { label: 'Khai báo thành tích', scope: 'main', step: 2, textMatch: 'Khai báo thành tích' },
      ],
    );
    await captureGuide(student.page, 'student_class.png', '/dashboard/my-class', 'DHKTPM21ATT', [
      { label: 'Lớp của tôi', selector: 'a[href="/dashboard/my-class"]', step: 1 },
      { label: 'Chuyển chế độ Danh sách', scope: 'main', step: 2, textMatch: 'Danh sách' },
    ]);
    await captureGuide(
      student.page,
      'student_contact_staff.png',
      '/dashboard',
      'Nguyễn Minh Anh',
      [
        { label: 'Mở bảng Liên hệ', selector: 'button[aria-label="Liên hệ"]', step: 1 },
        { label: 'Nhắn tin giảng viên', selector: 'button[aria-label^="Nhắn tin cho"]', step: 2 },
      ],
      async (p) => {
        await p.getByRole('button', { exact: true, name: 'Liên hệ' }).click();
        await p.getByText('TS. Lê Thị Thu Hà').first().waitFor({ timeout: 15000 });
      },
    );
    await student.page.getByRole('button', { name: 'Đóng tiện ích' }).click();
    await captureGuide(
      student.page,
      'shared_profile.png',
      '/dashboard',
      'Nguyễn Minh Anh',
      [
        { label: 'Menu tài khoản', selector: 'button[aria-label^="Tài khoản "]', step: 1 },
        { label: 'Trang cá nhân', selector: 'a[href="/dashboard/profile"]', step: 2 },
      ],
      async (p) => {
        await p.locator('button[aria-label^="Tài khoản "]').click();
        await p.locator('a[href="/dashboard/profile"]').waitFor({ timeout: 10000 });
      },
    );
    await captureGuide(
      student.page,
      'shared_notifications.png',
      '/dashboard',
      'Nguyễn Minh Anh',
      [
        { label: 'Chuông thông báo', selector: 'button[aria-label="Thông báo"]', step: 1 },
        {
          label: 'Xem tất cả thông báo',
          scope: 'body',
          step: 2,
          textMatch: 'Xem tất cả thông báo',
        },
      ],
      async (p) => {
        await p.getByRole('button', { exact: true, name: 'Thông báo' }).click();
        await p.getByText('Hồ sơ cần bổ sung minh chứng').first().waitFor({ timeout: 10000 });
      },
    );
    await captureGuide(
      student.page,
      'shared_appearance.png',
      '/dashboard/system-config/appearance',
      'Tùy chỉnh giao diện',
      [
        {
          label: 'Tùy chỉnh giao diện',
          selector: 'a[href="/dashboard/system-config/appearance"]',
          step: 1,
        },
        { label: 'Chế độ Sáng / Tối', scope: 'main', step: 2, textMatch: 'Tối' },
      ],
    );
    await student.context.close();

    const staff = await createSessionContext(browser, 'SYSTEM_ADMINISTRATOR');
    await captureGuide(
      staff.page,
      'staff_manage_program.png',
      '/dashboard/programs',
      'Kỹ sư Tài năng Kỹ thuật phần mềm K21',
      [
        {
          label: 'Danh sách chương trình',
          selector: 'aside nav a[href="/dashboard/programs"]',
          step: 1,
        },
        { label: 'Thêm chương trình', selector: 'a[aria-label="Thêm chương trình mới"]', step: 2 },
      ],
    );
    await captureGuide(
      staff.page,
      'staff_manage_cycle.png',
      '/dashboard/admission-cycles',
      'Tuyển sinh KSTN K21 - Đợt 1',
      [
        {
          label: 'Đợt xét duyệt',
          selector: 'aside nav a[href="/dashboard/admission-cycles"]',
          step: 1,
        },
        { label: 'Tạo đợt xét tuyển', selector: 'a[aria-label="Tạo đợt xét tuyển mới"]', step: 2 },
      ],
    );
    await captureGuide(
      staff.page,
      'staff_review_application.png',
      '/dashboard/applications',
      'Nguyễn Minh Anh',
      [
        {
          label: 'Đợt xét duyệt',
          selector: 'aside nav a[href="/dashboard/admission-cycles"]',
          step: 1,
        },
        { label: 'Bấm Duyệt hồ sơ', selector: 'main table tbody button', step: 2 },
      ],
    );
    await captureGuide(
      staff.page,
      'staff_scoring_criteria.png',
      '/dashboard/scoring',
      'Bộ tiêu chí KSTN KTPM K21',
      [
        { label: 'Tiêu chí đánh giá', selector: 'aside nav a[href="/dashboard/scoring"]', step: 1 },
        {
          label: 'Tạo mới bộ tiêu chí',
          selector:
            'button[aria-label="Tùy chọn tạo mới"], button[aria-label="Tạo bộ tiêu chí mới"]',
          step: 2,
        },
      ],
    );
    await captureGuide(
      staff.page,
      'staff_system_config.png',
      '/dashboard/system-config',
      'Thông tin Hệ thống',
      [
        {
          label: 'Thông tin hệ thống',
          selector: 'aside nav a[href="/dashboard/system-config"]',
          step: 1,
        },
        { label: 'Tài liệu hướng dẫn', scope: 'main', step: 2, textMatch: 'Tài liệu hướng dẫn' },
      ],
    );
    await staff.context.close();
    console.log('ALL REAL AI GUIDE SCREENSHOTS CAPTURED SUCCESSFULLY!');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

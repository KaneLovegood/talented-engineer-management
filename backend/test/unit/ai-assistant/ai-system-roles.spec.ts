import { AiAgentToolsService } from '../../../src/ai-assistant/ai-agent-tools.service';
import { AiAssistantService } from '../../../src/ai-assistant/ai-assistant.service';
import { AiLocalFallbackService } from '../../../src/ai-assistant/ai-local-fallback.service';
import {
  planAgentExecution,
  runHybridPreGrounding,
} from '../../../src/ai-assistant/ai-orchestrator.helper';
import type { AuthUser } from '../../../src/auth/auth.types';
import { query } from '../../helpers/workspace';

describe('AiAssistant system roles database lookup and smart routing', () => {
  const studentUser: AuthUser = {
    createdAt: null,
    email: 'sv@iuh.edu.vn',
    facultyCodes: ['FIT'],
    id: 'student-1',
    institutionalCode: '22684551',
    majorCodes: ['SE'],
    name: 'Nguyễn Văn Sinh Viên',
    permissions: ['ACHIEVEMENT_READ'],
    programIds: [],
    roleCodes: ['STUDENT'],
  };

  const mockRoleDocs = [
    {
      _id: 'r1',
      code: 'SYSTEM_ADMINISTRATOR',
      description: 'Quản trị viên hệ thống',
      isSystem: true,
      name: 'Quản trị hệ thống',
      scopeType: 'ALL',
      status: 'ACTIVE',
    },
    {
      _id: 'r2',
      code: 'FACULTY_ADMINISTRATOR',
      description: 'Quản trị nghiệp vụ trong phạm vi Khoa',
      isSystem: true,
      name: 'Giáo vụ Khoa',
      scopeType: 'FACULTY',
      status: 'ACTIVE',
    },
    {
      _id: 'r3',
      code: 'CUSTOM_ADVISOR',
      description: 'Vai trò mới tạo trong CSDL',
      isSystem: false,
      name: 'Cố vấn học tập KSTN',
      scopeType: 'MAJOR',
      status: 'ACTIVE',
    },
  ];

  function createHarness() {
    const roleModel = {
      find: jest.fn(() => query(mockRoleDocs)),
    };
    const systemConfigService = {
      getConfig: jest.fn().mockResolvedValue({
        allowedEvidenceExtensions: 'pdf,png,jpg,jpeg',
        contactEmail: 'kstn@fit.iuh.edu.vn',
        contactPhone: '02838940390',
        facultyName: 'Khoa CNTT',
        institutionName: 'IUH',
        maxEvidenceFileSizeMb: 10,
        staffGuide: '',
        studentGuide: '',
        systemName: 'KSTN IUH',
      }),
    };
    const toolsService = new AiAgentToolsService(
      systemConfigService as never,
      {
        getAdmissionCycles: jest.fn().mockResolvedValue([]),
        getMyApplications: jest.fn().mockResolvedValue([]),
      } as never,
      { listMine: jest.fn().mockResolvedValue([]) } as never,
      { getMyClass: jest.fn().mockResolvedValue({ class: null, program: null }) } as never,
      { list: jest.fn().mockResolvedValue([]) } as never,
      { listPrograms: jest.fn().mockResolvedValue([]) } as never,
      { listCycles: jest.fn().mockResolvedValue([]) } as never,
      {
        getReviewerApplicationStats: jest
          .fn()
          .mockResolvedValue({ byCycle: [], byStatus: {}, total: 0 }),
      } as never,
      { getUnreadCount: jest.fn().mockResolvedValue(0) } as never,
      { search: jest.fn().mockResolvedValue([]) } as never,
      undefined,
      undefined,
      undefined,
      roleModel as never,
    );
    const fallbackService = new AiLocalFallbackService(toolsService);
    const messageModel = {
      create: jest.fn(),
      find: jest.fn(() => query([])),
      findOne: jest.fn(() => query(null)),
    };
    const providerClient = { runWithFallback: jest.fn().mockResolvedValue(null) };
    const service = new AiAssistantService(
      messageModel as never,
      toolsService,
      providerClient as never,
      fallbackService,
      systemConfigService as never,
    );

    return { fallbackService, messageModel, roleModel, service, toolsService };
  }

  it('reads exact active role names from MongoDB roleModel without exposing raw English codes', async () => {
    const { roleModel, toolsService } = createHarness();
    const res = await toolsService.executeTool(studentUser, 'get_system_roles', {});
    const data = res.data as { roles: Array<Record<string, unknown>>; totalRoles: number };

    expect(roleModel.find).toHaveBeenCalledWith({ status: 'ACTIVE' });
    expect(data.totalRoles).toBe(3);
    expect(data.roles.map((r) => r.name)).toEqual([
      'Quản trị hệ thống',
      'Giáo vụ Khoa',
      'Cố vấn học tập KSTN',
    ]);
    expect(JSON.stringify(data.roles)).not.toContain('FACULTY_ADMINISTRATOR');
    expect(JSON.stringify(data.roles)).not.toContain('SYSTEM_ADMINISTRATOR');
  });

  it('includes get_system_roles in scoped declarations and hybrid pre-grounding when user asks "có mấy role"', async () => {
    const { toolsService } = createHarness();
    const userMessage = 'trong hệ thống này có mấy role';

    const declNames = toolsService
      .getScopedDeclarations(studentUser, userMessage)
      .map((t) => t.name);
    expect(declNames).toContain('get_system_roles');

    const plan = planAgentExecution(userMessage, []);
    expect(plan.needsSystemRoles).toBe(true);

    const toolsUsed = new Set<string>();
    const grounded = await runHybridPreGrounding({
      collectedActions: [],
      collectedCitations: [],
      detailLevel: 'compact',
      permittedHrefs: new Set(['/dashboard/applications']),
      plan,
      searchQuery: userMessage,
      toolsService,
      toolsUsed,
      user: studentUser,
      userMessage,
    });

    expect(toolsUsed.has('get_system_roles')).toBe(true);
    expect(grounded.text).toContain('3 vai trò đang hoạt động');
    expect(grounded.text).toContain('Giáo vụ Khoa');
    expect(grounded.text).toContain('Cố vấn học tập KSTN');
  });

  it('returns exact DB role names in AiLocalFallbackService when answering "có mấy role"', async () => {
    const { fallbackService } = createHarness();
    const reply = await fallbackService.answer(studentUser, 'trong hệ thống này có mấy role');

    expect(reply.toolsUsed).toContain('get_system_roles');
    expect(reply.content).toContain('3 vai trò');
    expect(reply.content).toContain('Quản trị hệ thống');
    expect(reply.content).toContain('Giáo vụ Khoa');
    expect(reply.content).toContain('Cố vấn học tập KSTN');
  });
});

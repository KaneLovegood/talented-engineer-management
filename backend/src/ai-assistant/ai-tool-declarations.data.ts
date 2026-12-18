import type { AuthUser } from '../auth/auth.types';
import type { AiConversationTurn, AiToolDeclaration } from './ai-assistant.types';
import { normalizeVietnameseText } from './ai-knowledge.data';

export function buildAllToolDeclarations(user: AuthUser): AiToolDeclaration[] {
  const isStudent = user.roleCodes.includes('STUDENT');
  const tools: AiToolDeclaration[] = [
    {
      description:
        'Lấy thông tin cẩm nang hướng dẫn sử dụng hệ thống KSTN (sinh viên hoặc cán bộ/giảng viên), quy định nộp minh chứng (dung lượng tối đa, định dạng file) và thông tin liên hệ hỗ trợ.',
      name: 'get_system_guide_and_rules',
      parameters: { properties: {}, type: 'object' },
    },
    {
      description:
        'Xem thông tin vai trò, phạm vi Khoa/Ngành/Chương trình và danh sách các chức năng mà người dùng hiện tại được phép sử dụng.',
      name: 'get_my_profile_and_permissions',
      parameters: { properties: {}, type: 'object' },
    },
    {
      description:
        'Đọc trực tiếp danh sách tất cả vai trò (role) đang hoạt động từ cơ sở dữ liệu hệ thống KSTN (đúng tên vai trò tiếng Việt, mô tả và phạm vi dữ liệu). Gọi ngay khi người dùng hỏi hệ thống có mấy role/vai trò, gồm những role/vai trò nào, hoặc hỏi chức năng của các vai trò.',
      name: 'get_system_roles',
      parameters: { properties: {}, type: 'object' },
    },
    {
      description:
        'Tra cứu hướng dẫn thao tác từng bước và đường dẫn điều hướng chính xác trong ứng dụng KSTN theo chủ đề hoặc câu hỏi (nộp hồ sơ, bổ sung minh chứng, thành tích, lớp học, mở đợt, chấm điểm, phân quyền, cấu hình...).',
      name: 'get_app_navigation_guide',
      parameters: {
        properties: {
          topic: {
            description:
              'Từ khóa hoặc chủ đề cần hướng dẫn (ví dụ: bo sung minh chung, kho thanh tich, cham diem, mo dot xet duyet, xep lop).',
            type: 'string',
          },
        },
        type: 'object',
      },
    },
    {
      description:
        'Tìm kiếm trong tài liệu hướng dẫn và quy tắc hệ thống KSTN (quy trình sinh viên, nghiệp vụ giảng viên, thang điểm theo bậc/tuyến tính/ma trận, phạm vi và bảo mật dữ liệu).',
      name: 'search_knowledge_base',
      parameters: {
        properties: {
          query: {
            description: 'Câu hỏi hoặc từ khóa cần tra cứu trong bộ tài liệu nghiệp vụ KSTN.',
            type: 'string',
          },
        },
        required: ['query'],
        type: 'object',
      },
    },
    {
      description:
        'Tra cứu chi tiết một đợt xét tuyển/xét duyệt cụ thể: mốc thời gian, chỉ tiêu, bộ tiêu chí đánh giá, phương pháp chấm điểm và yêu cầu minh chứng từng tiêu chí.',
      name: 'get_cycle_details_and_criteria',
      parameters: {
        properties: {
          cycleQuery: {
            description:
              'Tên hoặc ID đợt cần tra cứu. Nếu có nhiều đợt phù hợp, hỏi sinh viên chọn trước.',
            type: 'string',
          },
        },
        type: 'object',
      },
    },
    {
      description:
        'Xem chi tiết hồ sơ xét tuyển (với sinh viên: từng tiêu chí, trạng thái duyệt và nhận xét giảng viên; với giảng viên: danh sách ưu tiên các hồ sơ đang chờ duyệt, yêu cầu bổ sung hoặc sinh viên vừa nộp lại trong phạm vi phụ trách).',
      name: 'get_application_review_details',
      parameters: {
        properties: {
          cycleQuery: {
            description: 'Tên hoặc từ khóa đợt xét duyệt cần lọc hồ sơ (tùy chọn).',
            type: 'string',
          },
        },
        type: 'object',
      },
    },
    {
      description:
        'Xem lịch sắp tới trong 14 ngày (mốc đợt xét tuyển + sự kiện cá nhân), danh sách nhiệm vụ chưa hoàn thành và các thông báo chưa đọc gần nhất của tài khoản hiện tại.',
      name: 'get_my_schedule_and_notifications',
      parameters: { properties: {}, type: 'object' },
    },
    {
      description:
        'Đọc chi tiết đúng đối tượng (Đợt xét duyệt/xét tuyển, Hồ sơ xét tuyển hoặc Chương trình KSTN) mà người dùng đang mở trực tiếp trên màn hình hiện tại.',
      name: 'get_current_page_entity_context',
      parameters: { properties: {}, type: 'object' },
    },
    {
      description:
        'Tạo thẻ đề xuất nhắc việc / sự kiện cá nhân (chưa lưu ngay, chờ người dùng bấm Xác nhận trên khung chat). Gọi khi người dùng nhờ nhắc hạn nộp, tạo nhiệm vụ hoặc thêm lịch cá nhân.',
      name: 'propose_personal_reminder',
      parameters: {
        properties: {
          dueDate: {
            description: 'Thời hạn ISO-8601 (VD: 2026-12-10T17:00:00+07:00) cho nhiệm vụ.',
            type: 'string',
          },
          endTime: {
            description: 'Thời gian kết thúc ISO-8601 cho sự kiện lịch (tùy chọn).',
            type: 'string',
          },
          location: {
            description: 'Địa điểm hoặc ghi chú ngắn cho sự kiện (tùy chọn).',
            type: 'string',
          },
          startTime: {
            description: 'Thời gian bắt đầu ISO-8601 cho sự kiện lịch (CREATE_CALENDAR_EVENT).',
            type: 'string',
          },
          title: {
            description: 'Tiêu đề ngắn gọn, rõ ràng cho nhiệm vụ hoặc sự kiện nhắc lịch.',
            type: 'string',
          },
          type: {
            description:
              'Loại nhắc việc: CREATE_TASK (nhiệm vụ) hoặc CREATE_CALENDAR_EVENT (lịch).',
            type: 'string',
          },
        },
        required: ['type', 'title'],
        type: 'object',
      },
    },
  ];

  if (isStudent) {
    tools.push(
      {
        description:
          'Tra cứu tổng quan dữ liệu thực tế của sinh viên đang đăng nhập: các đợt xét tuyển đang mở phù hợp, trạng thái hồ sơ xét tuyển, số lượng thành tích trong kho (tối đa 20), thông tin lớp KSTN đã công bố và điều phối viên phụ trách.',
        name: 'get_student_status',
        parameters: { properties: {}, type: 'object' },
      },
      {
        description:
          'Ước tính điểm xét tuyển tham khảo dựa trên công thức tính điểm thực tế của đợt đang mở (theo bậc, tuyến tính, ma trận) từ các thông số sinh viên cung cấp (VD: GPA, IELTS, giải thưởng...).',
        name: 'estimate_student_score',
        parameters: {
          properties: {
            cycleQuery: {
              description:
                'Tên hoặc ID đợt cần ước tính. Nếu có nhiều đợt phù hợp, hỏi sinh viên chọn trước.',
              type: 'string',
            },
            entries: {
              description:
                'Chuỗi JSON ánh xạ mã tiêu chí sang các trường đã tra cứu bằng get_cycle_details_and_criteria. Dùng đúng code và fields.key, không đoán khóa trường; chỉ truyền giá trị sinh viên cung cấp.',
              type: 'string',
            },
          },
          type: 'object',
        },
      },
    );
  } else {
    tools.push({
      description:
        'Tra cứu tổng quan dữ liệu thực tế thuộc phạm vi phụ trách của giảng viên/cán bộ: số chương trình, đợt xét duyệt đang mở/chờ, thống kê hồ sơ theo trạng thái và số thông báo chưa đọc.',
      name: 'get_staff_workspace_overview',
      parameters: { properties: {}, type: 'object' },
    });
  }

  return tools;
}

export function selectScopedToolDeclarations(
  user: AuthUser,
  userMessage: string,
  history: AiConversationTurn[] = [],
): AiToolDeclaration[] {
  const all = buildAllToolDeclarations(user);
  const recentContext = history
    .slice(-2)
    .filter((t) => t.role === 'user')
    .map((t) => t.content)
    .join(' ');
  const normalized = normalizeVietnameseText(`${recentContext} ${userMessage}`);

  const coreNames = new Set(['get_app_navigation_guide', 'search_knowledge_base']);
  const isStudent = user.roleCodes.includes('STUDENT');

  if (
    /\brole(?:s)?\b|quyen|vai tro|pham vi|khoa|nganh|profile|tai khoan|tac nhan/.test(normalized)
  ) {
    coreNames.add('get_my_profile_and_permissions');
    coreNames.add('get_system_roles');
  }
  if (
    /quy dinh|file|tep|minh chung|dung luong|dinh dang|lien he|email|hotline|zalo/.test(normalized)
  ) {
    coreNames.add('get_system_guide_and_rules');
  }
  if (
    /cua toi|cua em|cua minh|ho so|trang thai|thong ke|bao nhieu|dot|diem|lop|cho duyet|kiem tra|thanh tich|dieu phoi|han nop|chua doc/.test(
      normalized,
    )
  ) {
    coreNames.add(isStudent ? 'get_student_status' : 'get_staff_workspace_overview');
  }
  if (/tieu chi|thang diem|barem|cong thuc|chi tieu|dot|yeu cau minh chung/.test(normalized)) {
    coreNames.add('get_cycle_details_and_criteria');
  }
  if (
    /chi tiet ho so|nhan xet|bo sung|nop lai|cho duyet|liet ke ho so|uu tien|can cham/.test(
      normalized,
    )
  ) {
    coreNames.add('get_application_review_details');
  }
  if (
    /lich|su kien|nhiem vu|deadline|han chot|tuan nay|hom nay|thong bao|chua doc/.test(normalized)
  ) {
    coreNames.add('get_my_schedule_and_notifications');
  }
  if (
    /nay|hien tai|trang nay|dot nay|ho so nay|chuong trinh nay|dang xem|dang mo/.test(normalized)
  ) {
    coreNames.add('get_current_page_entity_context');
  }
  if (
    /nhac|tao nhiem vu|tao lich|them lich|dat lich|hen gio|ghi nho|task|reminder/.test(normalized)
  ) {
    coreNames.add('propose_personal_reminder');
  }
  if (
    isStudent &&
    /uoc tinh|tinh thu|duoc may diem|bao nhieu diem|gpa|ielts|toeic|dieu kien|xet tuyen/.test(
      normalized,
    )
  ) {
    coreNames.add('estimate_student_score');
    coreNames.add('get_cycle_details_and_criteria');
  }

  return all.filter((tool) => coreNames.has(tool.name));
}

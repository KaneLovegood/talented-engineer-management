export interface AssistantKnowledgeDocument {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  category: string;
  content: string;
  id: string;
  isActive: boolean;
  title: string;
  updatedAt: string;
}

export interface AssistantConfigData {
  assistantName: string;
  enabled: boolean;
  knowledgeDocuments: AssistantKnowledgeDocument[];
  modelOverride?: string;
  systemInstructions: string;
  temperature: number;
  welcomeGreeting: string;
}

export const DEFAULT_ASSISTANT_CONFIG: AssistantConfigData = {
  assistantName: 'Trợ lý ảo KSTN IUH',
  enabled: true,
  knowledgeDocuments: [
    {
      audience: 'STUDENT',
      category: 'Tuyển sinh',
      content:
        'Sinh viên theo dõi thông báo đợt tuyển trên cổng KSTN, chuẩn bị minh chứng học tập, nghiên cứu và khai báo trực tuyến. Khi hồ sơ yêu cầu bổ sung, sinh viên cần cập nhật minh chứng trước thời hạn quy định.',
      id: 'doc-quy-trinh-nop-ho-so',
      isActive: true,
      title: 'Quy trình nộp hồ sơ xét tuyển KSTN',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      audience: 'STAFF',
      category: 'Xét duyệt',
      content:
        'Điều phối viên tiếp nhận và đối soát minh chứng, ghi nhận điểm hoặc gửi yêu cầu bổ sung. Sau khi hoàn tất thẩm định, điều phối viên lập dự thảo danh sách trúng tuyển để trình Phòng Đào tạo và Ban Giám hiệu phê duyệt.',
      id: 'doc-quy-trinh-cham-duyet',
      isActive: true,
      title: 'Quy trình thẩm định và phê duyệt hồ sơ',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      audience: 'BOTH',
      category: 'Quy định & Chính sách',
      content:
        'Sinh viên KSTN được hưởng các chính sách ưu đãi học phí, học bổng khuyến khích tài năng, phòng lab nghiên cứu chuyên biệt và ưu tiên xét học bổng sau đại học. Sinh viên cần duy trì điểm trung bình học tập GPA theo quy định của chương trình từng học kỳ.',
      id: 'doc-chinh-sach-hoc-bong-kstn',
      isActive: true,
      title: 'Chính sách học bổng và duy trì chương trình KSTN',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  modelOverride: '',
  systemInstructions:
    'Luôn trả lời bằng tiếng Việt thân thiện, rõ ràng, dễ hiểu. Tuân thủ quyền hạn, hướng dẫn quy trình thao tác chính xác theo quy chế IUH.',
  temperature: 0.25,
  welcomeGreeting:
    'Xin chào! Tôi là Trợ lý ảo của Hệ thống Quản lý Kỹ sư Tài năng IUH. Tôi có thể hỗ trợ gì cho bạn hôm nay?',
};

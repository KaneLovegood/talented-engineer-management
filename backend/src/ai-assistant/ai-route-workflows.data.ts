import type { AiVisualGuide, AiVisualStep } from './ai-assistant.types';

interface Entry {
  href: string;
  label: string;
  summary?: string;
  steps?: string[];
}
interface Action {
  label: string;
  selector: string;
  description: string;
}

// Selectors are tied to accessible labels in the rendered frontend, not LLM-generated CSS.
const ROUTE_ACTIONS: Record<string, Action> = {
  '/dashboard/users': {
    label: 'Thêm tài khoản mới',
    selector: 'button[aria-label="Thêm tài khoản mới"]',
    description:
      'Nếu cần tạo tài khoản, bấm Thêm tài khoản mới. Nếu cần sửa, chọn đúng tài khoản trong danh sách rồi mở thao tác chỉnh sửa. Sau khi biểu mẫu mở, chọn “Hướng dẫn từng ô trên biểu mẫu” để được chỉ đúng các trường đang hiển thị.',
  },
  '/dashboard/departments/faculties': {
    label: 'Thêm khoa mới',
    selector: 'button[aria-label="Thêm khoa mới"]',
    description:
      'Để tạo khoa, mở Thêm khoa mới; để xem hoặc sửa khoa hiện có, chọn đúng khoa trong danh sách. Chỉ thực hiện thao tác nếu tài khoản có quyền và nút đang hiển thị.',
  },
  '/dashboard/coordinators': {
    label: 'Thêm người phụ trách',
    selector: 'button[aria-label="Thêm người phụ trách"]',
    description:
      'Mở Thêm người phụ trách nếu cần phân công mới. Chọn cán bộ và chương trình trong phạm vi được phép. Với phân công hiện có, mở đúng mục cần cập nhật trước khi chỉnh sửa.',
  },
  '/dashboard/templates': {
    label: 'Tạo mẫu mới',
    selector: 'button[aria-label="Tạo mẫu mới"]',
    description:
      'Nếu cần tạo mẫu, mở Tạo mẫu rồi chọn loại mẫu phù hợp. Với mẫu có sẵn, chọn đúng mẫu để xem, sao chép hoặc chỉnh sửa theo quyền. Không nhầm việc sửa mẫu với sửa bộ tiêu chí của đợt đang dùng.',
  },
  '/dashboard/permissions': {
    label: 'Lưu thay đổi phân quyền',
    selector: '[aria-label="Lưu thay đổi phân quyền"]',
    description:
      'Chọn đúng vai trò, đối chiếu các quyền cần thay đổi và rà soát phạm vi tác động. Sau khi sửa, kiểm tra phần Lưu thay đổi phân quyền. Chỉ tự bấm lưu khi đã xác nhận đúng quyền; hướng dẫn không tự cấp quyền.',
  },
  '/dashboard/final-results': {
    label: 'Danh sách tờ trình phê duyệt',
    selector: '[aria-label="Danh sách tờ trình phê duyệt"]',
    description:
      'Chọn đúng tờ trình và đợt cần xử lý. Đối chiếu danh sách, trạng thái và quyền của bạn trước khi thực hiện bước thẩm định/phê duyệt đang được phép. Không bỏ qua bước của đơn vị khác.',
  },
};

export function buildRouteWorkflow(topic: string, entry: Entry): AiVisualGuide {
  const action = ROUTE_ACTIONS[entry.href];
  const steps: AiVisualStep[] = [
    {
      href: entry.href,
      stepNumber: 1,
      title: `Mở ${entry.label}`,
      hotspotLabel: entry.label,
      targetArea: 'main',
      selector: 'h1',
      description: `Bạn đang mở ${entry.label}. Kiểm tra đúng trang, bộ lọc và phạm vi dữ liệu trước khi chọn đối tượng cần thao tác.`,
    },
  ];
  for (const description of entry.steps ?? []) {
    steps.push({
      href: entry.href,
      navigation: 'manual',
      stepNumber: steps.length + 1,
      title: `Thao tác tại ${entry.label}`,
      hotspotLabel: entry.label,
      targetArea: 'main',
      description,
    });
  }
  if (action) {
    steps.push({
      href: entry.href,
      navigation: 'manual',
      stepNumber: steps.length + 1,
      title: action.label,
      hotspotLabel: action.label,
      targetArea: 'main',
      selector: action.selector,
      description: action.description,
    });
  }
  steps.push({
    href: entry.href,
    navigation: 'manual',
    stepNumber: steps.length + 1,
    title: 'Hướng dẫn biểu mẫu và kiểm tra kết quả',
    hotspotLabel: 'Biểu mẫu đang mở',
    targetArea: 'main',
    description:
      'Khi đã mở biểu mẫu, bấm “Hướng dẫn từng ô trên biểu mẫu” để đi qua các trường thực tế. Với biểu mẫu nhiều tab/bước, mở phần tiếp theo rồi dùng lại nút này. Tự thực hiện thao tác lưu/gửi khi sẵn sàng và kiểm tra thông báo thành công hoặc lỗi. Kết thúc hướng dẫn không đồng nghĩa dữ liệu đã được lưu.',
  });
  return { diagramId: '', topic, title: entry.label, summary: entry.summary ?? entry.label, steps };
}

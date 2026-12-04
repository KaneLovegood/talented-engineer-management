import type { AiVisualGuide } from './ai-assistant.types';

export const VISUAL_GUIDES_BY_KEY: Record<string, AiVisualGuide> = {
  student_apply: {
    diagramId: 'student_apply',
    steps: [
      {
        description:
          'Trên thanh điều hướng bên trái (hoặc thanh dưới trên điện thoại), chọn mục "Đợt xét tuyển".',
        hotspotLabel: 'Menu Đợt xét tuyển',
        href: '/dashboard/cycles',
        selector: 'a[href="/dashboard/cycles"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở danh sách Đợt xét tuyển',
      },
      {
        description:
          'Tại thẻ/dòng đợt tuyển đang mở thuộc ngành và khóa của bạn, nhấn nút "Nộp hồ sơ" để mở biểu mẫu khai báo.',
        hotspotLabel: 'Nút Nộp hồ sơ',
        href: '/dashboard/cycles',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Nộp hồ sơ',
        title: 'Chọn đợt và bấm Nộp hồ sơ',
      },
      {
        description:
          'Điền thông tin cá nhân, gắn thành tích từ kho cho từng tiêu chí. Bạn có thể bấm "Lưu nháp" để lưu tạm hoặc bấm "Nộp hồ sơ" khi hoàn tất.',
        hotspotLabel: 'Lưu nháp / Nộp hồ sơ',
        href: '/dashboard/applications',
        selector: 'a[href="/dashboard/applications"]',
        stepNumber: 3,
        targetArea: 'main',
        textMatch: 'Lưu nháp',
        title: 'Khai báo tiêu chí, Lưu nháp & Nộp',
      },
    ],
    summary: 'Lộ trình từ Cổng sinh viên -> Đợt xét tuyển -> Khai báo và Nộp hồ sơ.',
    title: 'Hướng dẫn nộp hồ sơ xét tuyển KSTN',
    topic: 'apply',
  },
  student_supplement: {
    diagramId: 'student_supplement',
    steps: [
      {
        description:
          'Nhấn vào biểu tượng "Thông báo" (chuông) trên góc phải hoặc vào mục "Hồ sơ xét tuyển" ở menu bên trái.',
        hotspotLabel: 'Menu Hồ sơ xét tuyển',
        href: '/dashboard/applications',
        selector: 'a[href="/dashboard/applications"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở mục Hồ sơ xét tuyển',
      },
      {
        description:
          'Mở hồ sơ có trạng thái "Yêu cầu bổ sung" để xem nhận xét của giảng viên tại từng tiêu chí cần sửa.',
        hotspotLabel: 'Hồ sơ cần bổ sung',
        href: '/dashboard/applications',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Chỉnh sửa hồ sơ',
        title: 'Xem nhận xét & Chỉnh sửa hồ sơ',
      },
      {
        description:
          'Tải lại tệp minh chứng rõ nét hoặc cập nhật thông tin, sau đó bấm "Nộp lại hồ sơ" / "Nộp lại để duyệt" trước hạn chót.',
        hotspotLabel: 'Nút Nộp lại hồ sơ',
        href: '/dashboard/applications',
        stepNumber: 3,
        targetArea: 'main',
        textMatch: 'Nộp lại',
        title: 'Cập nhật minh chứng & Nộp lại',
      },
    ],
    summary: 'Nhấn từ Hồ sơ xét tuyển -> Mở hồ sơ cần bổ sung -> Sửa minh chứng -> Nộp lại.',
    title: 'Xử lý hồ sơ Yêu cầu bổ sung minh chứng',
    topic: 'supplement',
  },
  student_achievement: {
    diagramId: 'student_achievement',
    steps: [
      {
        description:
          'Chọn mục "Thành tích cá nhân" trên thanh điều hướng bên trái (hoặc thanh dưới trên điện thoại).',
        hotspotLabel: 'Menu Thành tích cá nhân',
        href: '/dashboard/achievements',
        selector: 'a[href="/dashboard/achievements"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở Kho thành tích cá nhân',
      },
      {
        description:
          'Nhấn nút "Khai báo thành tích" ở góc trên khu vực danh sách (kho lưu trữ tối đa 20 thành tích).',
        hotspotLabel: 'Khai báo thành tích',
        href: '/dashboard/achievements',
        selector:
          'button[aria-label="Khai báo thành tích mới"], a[aria-label="Khai báo thành tích mới"]',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Khai báo thành tích',
        title: 'Bấm Khai báo thành tích mới',
      },
      {
        description:
          'Nhập tên giải thưởng/chứng chỉ, đơn vị cấp, ngày cấp và tải tệp minh chứng (PDF/PNG/JPG, tối đa 10MB) rồi lưu vào kho.',
        hotspotLabel: 'Biểu mẫu khai báo',
        href: '/dashboard/achievements/declare',
        stepNumber: 3,
        targetArea: 'main',
        textMatch: 'Lưu',
        title: 'Điền thông tin & Tải minh chứng',
      },
    ],
    summary: 'Mở Thành tích cá nhân -> Khai báo thành tích -> Đính kèm minh chứng.',
    title: 'Khai báo & quản lý Kho thành tích cá nhân',
    topic: 'achievement',
  },
  student_class: {
    diagramId: 'student_class',
    steps: [
      {
        description:
          'Sau khi trúng tuyển và điều phối viên công bố lớp, chọn mục "Lớp của tôi" ở menu bên trái.',
        hotspotLabel: 'Menu Lớp của tôi',
        href: '/dashboard/my-class',
        selector: 'a[href="/dashboard/my-class"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở trang Lớp của tôi',
      },
      {
        description: 'Xem tên chương trình, mã lớp KSTN và chọn xem danh sách thành viên cùng lớp.',
        hotspotLabel: 'Danh sách lớp & thành viên',
        href: '/dashboard/my-class/members',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Thành viên',
        title: 'Xem thông tin lớp & bạn cùng lớp',
      },
    ],
    summary: 'Mở Lớp của tôi -> Xem lớp KSTN & Thành viên lớp.',
    title: 'Xem lớp KSTN & danh sách thành viên',
    topic: 'class',
  },
  student_contact_staff: {
    diagramId: 'student_contact_staff',
    steps: [
      {
        description:
          'Trên thanh tiện ích bên phải màn hình, nhấn biểu tượng "Tin nhắn" (hình bong bóng chat) để mở danh sách trao đổi với giảng viên.',
        hotspotLabel: 'Biểu tượng Tin nhắn',
        href: '/dashboard',
        selector: 'button[aria-label^="Tin nhắn"]',
        stepNumber: 1,
        targetArea: 'companion',
        title: 'Mở bảng Tin nhắn trên thanh tiện ích',
      },
      {
        description:
          'Chọn tên Điều phối viên KSTN phụ trách chương trình của bạn trong danh bạ để nhắn tin trực tiếp 1–1 theo thời gian thực.',
        hotspotLabel: 'Chọn Điều phối viên KSTN',
        href: '/dashboard',
        selector: 'button[aria-label^="Tin nhắn"]',
        stepNumber: 2,
        targetArea: 'companion',
        textMatch: 'Danh bạ',
        title: 'Chọn giảng viên & Gửi tin nhắn',
      },
    ],
    summary: 'Thanh tiện ích bên phải -> Tin nhắn -> Chọn Điều phối viên KSTN -> Nhắn tin 1–1.',
    title: 'Nhắn tin với Giảng viên phụ trách KSTN',
    topic: 'contact_staff',
  },
  staff_review_application: {
    diagramId: 'staff_review_application',
    steps: [
      {
        description:
          'Ở menu bên trái dưới nhóm CHƯƠNG TRÌNH, chọn "Đợt xét duyệt" (KHÔNG bấm nút Tạo đợt mới).',
        hotspotLabel: 'Menu Đợt xét duyệt',
        href: '/dashboard/admission-cycles',
        selector: 'a[href="/dashboard/admission-cycles"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở danh sách Đợt xét duyệt',
      },
      {
        description:
          'Mở chi tiết đợt đang xét, chuyển sang danh sách hồ sơ sinh viên và bấm nút "Duyệt hồ sơ" ở dòng sinh viên cần kiểm tra.',
        hotspotLabel: 'Bấm Duyệt hồ sơ',
        href: '/dashboard/applications',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Duyệt hồ sơ',
        title: 'Mở danh sách & chọn Duyệt hồ sơ',
      },
      {
        description:
          'Kiểm tra từng minh chứng tiêu chí: bấm Duyệt/Chấm điểm hoặc chọn Yêu cầu bổ sung kèm nhận xét cụ thể.',
        hotspotLabel: 'Chấm điểm / Yêu cầu bổ sung',
        href: '/dashboard/applications',
        stepNumber: 3,
        targetArea: 'main',
        textMatch: 'Yêu cầu bổ sung',
        title: 'Thẩm định & Phản hồi sinh viên',
      },
    ],
    summary: 'Đợt xét duyệt -> Mở danh sách hồ sơ -> Thẩm định minh chứng / Yêu cầu bổ sung.',
    title: 'Quy trình thẩm định & chấm điểm hồ sơ',
    topic: 'review_application',
  },
  staff_manage_cycle: {
    diagramId: 'staff_manage_cycle',
    steps: [
      {
        description: 'Ở thanh menu bên trái, mở nhóm CHƯƠNG TRÌNH -> chọn "Đợt xét duyệt".',
        hotspotLabel: 'Menu Đợt xét duyệt',
        href: '/dashboard/admission-cycles',
        selector: 'a[href="/dashboard/admission-cycles"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Vào mục Đợt xét duyệt',
      },
      {
        description:
          'Nhấn nút "Tạo đợt xét tuyển" ở góc trên để thiết lập chương trình, loại đợt, hạn nộp và bộ tiêu chí đánh giá.',
        hotspotLabel: 'Nút Tạo đợt xét tuyển',
        href: '/dashboard/admission-cycles',
        selector:
          'a[aria-label="Tạo đợt xét tuyển mới"], button[aria-label="Tạo đợt xét tuyển mới"]',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Tạo đợt xét tuyển',
        title: 'Tạo hoặc mở đợt xét duyệt',
      },
      {
        description:
          'Sau khi hoàn tất chấm duyệt, vào chi tiết đợt để lập danh sách đề xuất trúng tuyển, trình Phòng Đào tạo -> Ban Giám hiệu và bấm "Công bố kết quả trúng tuyển".',
        hotspotLabel: 'Trình duyệt & Công bố',
        href: '/dashboard/final-results',
        stepNumber: 3,
        targetArea: 'main',
        textMatch: 'Công bố kết quả trúng tuyển',
        title: 'Trình phê duyệt & Công bố kết quả',
      },
    ],
    summary: 'Đợt xét duyệt -> Tạo/mở đợt -> Lập đề xuất trình duyệt -> Công bố kết quả.',
    title: 'Vận hành Đợt xét duyệt & Trình phê duyệt',
    topic: 'manage_cycle',
  },
  staff_manage_program: {
    diagramId: 'staff_manage_program',
    steps: [
      {
        description: 'Ở menu bên trái nhóm CHƯƠNG TRÌNH, chọn "Danh sách chương trình".',
        hotspotLabel: 'Menu Danh sách chương trình',
        href: '/dashboard/programs',
        selector: 'aside nav a[href="/dashboard/programs"], a[href="/dashboard/programs"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở Danh sách chương trình',
      },
      {
        description:
          'Chọn chương trình KSTN tương ứng (hoặc bấm nút "Thêm chương trình" ở góc trên) để xem các lớp KSTN và sĩ số.',
        hotspotLabel: 'Thêm / Mở chương trình',
        href: '/dashboard/programs',
        selector:
          'a[aria-label="Thêm chương trình mới"], button[aria-label="Thêm chương trình mới"]',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Thêm chương trình',
        title: 'Mở chương trình & quản lý lớp',
      },
      {
        description:
          'Trong chi tiết lớp KSTN, xếp sinh viên đã trúng tuyển vào lớp rồi nhấn "Công bố danh sách lớp" để sinh viên nhìn thấy lớp.',
        hotspotLabel: 'Công bố danh sách lớp',
        href: '/dashboard/programs',
        stepNumber: 3,
        targetArea: 'main',
        textMatch: 'Công bố danh sách lớp',
        title: 'Xếp lớp & Công bố danh sách lớp',
      },
    ],
    summary: 'Danh sách chương trình -> Chi tiết lớp -> Xếp sinh viên -> Công bố danh sách lớp.',
    title: 'Quản lý chương trình & Xếp lớp KSTN',
    topic: 'manage_program',
  },
  staff_scoring_criteria: {
    diagramId: 'staff_scoring_criteria',
    steps: [
      {
        description:
          'Ở thanh menu trái nhóm CHƯƠNG TRÌNH, chọn "Tiêu chí đánh giá" (hoặc "Thư viện mẫu" để dùng lại mẫu chuẩn).',
        hotspotLabel: 'Menu Tiêu chí đánh giá',
        href: '/dashboard/scoring',
        selector: 'a[href="/dashboard/scoring"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở trang Tiêu chí đánh giá',
      },
      {
        description:
          'Chọn hoặc bấm "Tạo mới" để tạo bộ tiêu chí, cấu hình thang điểm theo cách tính bậc, tuyến tính hoặc ma trận rồi phát hành phiên bản.',
        hotspotLabel: 'Tạo / Chỉnh bộ tiêu chí',
        href: '/dashboard/scoring',
        selector: 'button[aria-label="Tùy chọn tạo mới"], button[aria-label="Tạo bộ tiêu chí mới"]',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Tạo mới',
        title: 'Cấu hình bộ tiêu chí & thang điểm',
      },
    ],
    summary:
      'Tiêu chí đánh giá -> Cấu hình thang điểm theo bậc, tuyến tính hoặc ma trận -> Gắn vào đợt.',
    title: 'Thiết lập Tiêu chí đánh giá KSTN',
    topic: 'scoring_criteria',
  },
  staff_departments_staff: {
    diagramId: 'staff_manage_program',
    steps: [
      {
        description:
          'Ở menu bên trái nhóm CƠ CẤU TỔ CHỨC, chọn "Quản lý khoa", "Quản lý ngành" hoặc mở mục "Phân công chấm duyệt".',
        hotspotLabel: 'Menu Cơ cấu tổ chức',
        href: '/dashboard/departments/faculties',
        selector:
          'a[href="/dashboard/departments/faculties"], a[href="/dashboard/reviewer-assignments"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở Cơ cấu tổ chức / Phân công',
      },
      {
        description:
          'Xem danh sách Khoa/Ngành, điều phối viên phụ trách hoặc điều chỉnh phân công cán bộ thẩm định hồ sơ.',
        hotspotLabel: 'Quản lý đơn vị & phân công',
        href: '/dashboard/reviewer-assignments',
        stepNumber: 2,
        targetArea: 'main',
        title: 'Kiểm tra & cập nhật phân công',
      },
    ],
    summary: 'Cơ cấu tổ chức -> Quản lý khoa/ngành hoặc Phân công chấm duyệt.',
    title: 'Quản lý Khoa, Ngành & Phân công cán bộ',
    topic: 'departments_staff',
  },
  staff_system_config: {
    diagramId: 'staff_system_config',
    steps: [
      {
        description:
          'Ở menu bên trái nhóm CẤU HÌNH HỆ THỐNG, chọn "Thông tin hệ thống" hoặc "Cấu hình trợ lý ảo".',
        hotspotLabel: 'Menu Cấu hình hệ thống',
        href: '/dashboard/system-config',
        selector: 'a[href="/dashboard/system-config"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở Cấu hình hệ thống',
      },
      {
        description:
          'Chuyển giữa các tab "Đơn vị & Nhận diện", "Quy định & Vận hành", "Máy chủ Email (SMTP)" hoặc "Tài liệu hướng dẫn" rồi bấm Lưu.',
        hotspotLabel: 'Các tab cấu hình',
        href: '/dashboard/system-config',
        stepNumber: 2,
        targetArea: 'main',
        textMatch: 'Tài liệu hướng dẫn',
        title: 'Chỉnh thông số / Cẩm nang & Lưu',
      },
    ],
    summary: 'Thông tin hệ thống -> Chọn tab cần sửa -> Lưu cấu hình.',
    title: 'Cấu hình hệ thống & Cẩm nang hướng dẫn',
    topic: 'system_config',
  },
  shared_calendar: {
    diagramId: 'shared_notifications',
    steps: [
      {
        description:
          'Nhấn biểu tượng "Lịch" trên thanh tiện ích bên phải (hoặc vào trang Lịch đầy đủ) để xem gộp các mốc đợt xét tuyển và sự kiện cá nhân.',
        hotspotLabel: 'Biểu tượng Lịch',
        href: '/dashboard/calendar',
        selector: 'button[aria-label="Lịch"], a[href="/dashboard/calendar"]',
        stepNumber: 1,
        targetArea: 'companion',
        title: 'Mở Lịch trên thanh tiện ích',
      },
      {
        description:
          'Xem các hạn nộp hồ sơ, hạn chấm duyệt và thêm sự kiện hoặc nhiệm vụ cá nhân để không bỏ lỡ mốc quan trọng.',
        hotspotLabel: 'Lịch mốc & Sự kiện',
        href: '/dashboard/calendar',
        stepNumber: 2,
        targetArea: 'main',
        title: 'Theo dõi mốc thời gian & hạn chót',
      },
    ],
    summary: 'Thanh tiện ích bên phải -> Lịch -> Theo dõi mốc đợt xét tuyển & sự kiện cá nhân.',
    title: 'Xem Lịch & Mốc thời gian KSTN',
    topic: 'calendar',
  },
  shared_profile: {
    diagramId: 'shared_profile',
    steps: [
      {
        description: 'Nhấn ảnh đại diện góc trên phải để mở bảng tài khoản.',
        hotspotLabel: 'Ảnh đại diện góc phải trên',
        href: '/dashboard',
        selector: 'button[aria-label^="Tài khoản "]',
        stepNumber: 1,
        targetArea: 'header',
        title: 'Mở tài khoản ở góc phải',
      },
      {
        description: 'Chọn "Trang cá nhân" để xem thông tin, đổi ảnh đại diện hoặc đổi mật khẩu.',
        hotspotLabel: 'Trang cá nhân',
        href: '/dashboard/profile',
        stepNumber: 2,
        targetArea: 'main',
        title: 'Cập nhật hồ sơ & mật khẩu',
      },
    ],
    summary: 'Ảnh đại diện góc phải trên -> Trang cá nhân.',
    title: 'Truy cập Trang cá nhân & Đổi mật khẩu',
    topic: 'profile',
  },
  shared_appearance: {
    diagramId: 'shared_appearance',
    steps: [
      {
        description: 'Nhấn nút Sáng/Tối góc phải trên hoặc vào "Tùy chỉnh giao diện" ở menu trái.',
        hotspotLabel: 'Menu Tùy chỉnh giao diện',
        href: '/dashboard/system-config/appearance',
        selector: 'a[href="/dashboard/system-config/appearance"]',
        stepNumber: 1,
        targetArea: 'sidebar',
        title: 'Mở Tùy chỉnh giao diện',
      },
      {
        description: 'Chọn bảng màu, chế độ Sáng/Tối hoặc cỡ chữ để áp dụng ngay.',
        hotspotLabel: 'Bảng màu & Chế độ hiển thị',
        href: '/dashboard/system-config/appearance',
        stepNumber: 2,
        targetArea: 'main',
        title: 'Chọn màu sắc & lưu giao diện',
      },
    ],
    summary: 'Tùy chỉnh giao diện -> Chọn màu sắc & kiểu hiển thị.',
    title: 'Tùy chỉnh giao diện Sáng / Tối & Màu sắc',
    topic: 'appearance',
  },
  shared_notifications: {
    diagramId: 'shared_notifications',
    steps: [
      {
        description: 'Nhấn chuông "Thông báo" góc trên phải để xem nhanh các cập nhật mới nhất.',
        hotspotLabel: 'Chuông Thông báo',
        href: '/dashboard/notifications',
        selector: 'button[aria-label="Thông báo"]',
        stepNumber: 1,
        targetArea: 'header',
        title: 'Mở chuông Thông báo trên thanh tiêu đề',
      },
      {
        description: 'Nhấn từng thông báo để đi thẳng tới hồ sơ/đợt liên quan.',
        hotspotLabel: 'Danh sách thông báo',
        href: '/dashboard/notifications',
        stepNumber: 2,
        targetArea: 'main',
        title: 'Xem chi tiết & đi tới mục liên quan',
      },
    ],
    summary: 'Chuông Thông báo -> Nhấn vào thông báo để đi thẳng đến màn hình xử lý.',
    title: 'Xem & xử lý Thông báo hệ thống',
    topic: 'notifications',
  },
};

const VISUAL_GUIDE_TOPIC_MAP: Record<string, string> = {
  achievement: 'student_achievement',
  appearance: 'shared_appearance',
  apply: 'student_apply',
  calendar: 'shared_calendar',
  class: 'student_class',
  contact_staff: 'student_contact_staff',
  departments_staff: 'staff_departments_staff',
  manage_cycle: 'staff_manage_cycle',
  manage_program: 'staff_manage_program',
  notifications: 'shared_notifications',
  profile: 'shared_profile',
  review_application: 'staff_review_application',
  scoring_criteria: 'staff_scoring_criteria',
  supplement: 'student_supplement',
  system_config: 'staff_system_config',
};

export function resolveVisualGuideForEntry(
  topic: string,
  _audience: 'STUDENT' | 'STAFF' | 'BOTH',
): AiVisualGuide | null {
  const key = VISUAL_GUIDE_TOPIC_MAP[topic];
  return key ? (VISUAL_GUIDES_BY_KEY[key] ?? null) : null;
}

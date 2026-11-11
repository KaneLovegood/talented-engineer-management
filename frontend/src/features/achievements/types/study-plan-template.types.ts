export interface StudyPlanTemplateConfig {
  academicYearLabel: string;
  commitment: string;
  cohortLabel: string;
  dateColumnLabel: string;
  documentSubtitle: string;
  documentTitle: string;
  goalsHeading: string;
  outcomeColumnLabel: string;
  planColumnLabel: string;
  planHeading: string;
  programLabel: string;
  signerHint: string;
  signerLabel: string;
  studentCodeLabel: string;
  studentNameLabel: string;
}

export const DEFAULT_STUDY_PLAN_TEMPLATE: StudyPlanTemplateConfig = {
  academicYearLabel: 'Năm học:',
  commitment:
    'Tôi xin cam kết sẽ chủ động thực hiện đúng kế hoạch học tập đã đăng ký nếu được trúng tuyển vào chương trình Kỹ sư Tài năng.',
  cohortLabel: 'Khóa học / Niên khóa:',
  dateColumnLabel: 'Thời gian thực hiện',
  documentSubtitle: '(Đính kèm Đơn xin xét tuyển chương trình Kỹ sư Tài năng)',
  documentTitle: 'BẢN KẾ HOẠCH HỌC TẬP',
  goalsHeading: '1. Mục tiêu học thuật & định hướng phát triển (tùy chọn):',
  outcomeColumnLabel: 'Kết quả dự kiến',
  planColumnLabel: 'Kế hoạch / Nội dung học tập',
  planHeading: '2. Kế hoạch học tập chi tiết theo từng giai đoạn / học kỳ:',
  programLabel: 'Chương trình đào tạo:',
  signerHint: '(Ký và ghi rõ họ tên)',
  signerLabel: 'Người lập kế hoạch',
  studentCodeLabel: 'MSSV:',
  studentNameLabel: 'Sinh viên lập kế hoạch:',
};

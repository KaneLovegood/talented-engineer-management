export interface FormVariableItem {
  key: string;
  label: string;
  category: 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM';
  description?: string;
  sample?: string;
}

export const AVAILABLE_FORM_VARIABLES: FormVariableItem[] = [
  // 1. Hồ sơ sinh viên
  {
    key: '{{fullName}}',
    label: 'Họ và tên',
    category: 'STUDENT',
    description: 'Họ tên đầy đủ của sinh viên',
    sample: 'Nguyễn Văn A',
  },
  {
    key: '{{studentCode}}',
    label: 'MSSV',
    category: 'STUDENT',
    description: 'Mã số sinh viên (8 chữ số)',
    sample: '21000123',
  },
  {
    key: '{{className}}',
    label: 'Lớp sinh hoạt',
    category: 'STUDENT',
    description: 'Lớp chuyên ngành của sinh viên',
    sample: 'DHKTPM17A',
  },
  {
    key: '{{cohortCode}}',
    label: 'Khóa học',
    category: 'STUDENT',
    description: 'Khóa đào tạo (K17, K18...)',
    sample: 'K17',
  },
  {
    key: '{{majorName}}',
    label: 'Ngành học',
    category: 'STUDENT',
    description: 'Ngành đào tạo chính',
    sample: 'Công nghệ thông tin',
  },
  {
    key: '{{specialization}}',
    label: 'Chuyên ngành',
    category: 'STUDENT',
    description: 'Chuyên ngành đăng ký/học',
    sample: 'Kỹ thuật phần mềm',
  },
  {
    key: '{{facultyName}}',
    label: 'Khoa / Viện',
    category: 'STUDENT',
    description: 'Đơn vị quản lý đào tạo',
    sample: 'Khoa Công nghệ thông tin',
  },
  {
    key: '{{dateOfBirth}}',
    label: 'Ngày sinh',
    category: 'STUDENT',
    description: 'Định dạng dd/mm/yyyy',
    sample: '15/05/2005',
  },
  {
    key: '{{placeOfBirth}}',
    label: 'Nơi sinh',
    category: 'STUDENT',
    description: 'Tỉnh/Thành phố nơi sinh',
    sample: 'Thành phố Hồ Chí Minh',
  },
  {
    key: '{{phone}}',
    label: 'Số điện thoại',
    category: 'STUDENT',
    description: 'Số điện thoại liên lạc',
    sample: '0901 234 567',
  },

  // 2. Kết quả học tập & Thành tích
  {
    key: '{{academicResult}}',
    label: 'Điểm học tập (GPA)',
    category: 'ACHIEVEMENT',
    description: 'Điểm trung bình tích lũy thang 4.0',
    sample: '3.6',
  },
  {
    key: '{{languageResult}}',
    label: 'Chứng chỉ ngoại ngữ',
    category: 'ACHIEVEMENT',
    description: 'Chứng chỉ kèm điểm số (IELTS, TOEIC...)',
    sample: '(Tiếng Anh) IELTS 6.0',
  },
  {
    key: '{{trainingResult}}',
    label: 'Điểm rèn luyện',
    category: 'ACHIEVEMENT',
    description: 'Điểm rèn luyện thang 100',
    sample: '79',
  },
  {
    key: '{{researchResult}}',
    label: 'Thành tích NCKH / Cuộc thi',
    category: 'ACHIEVEMENT',
    description: 'Giải thưởng cuộc thi hoặc bài báo khoa học',
    sample:
      'Giải Nhất - Cuộc thi demo (Cấp Trường)<br />&nbsp;&nbsp;&ndash;&nbsp;Bài báo: hội nghị demo (Trong nước)',
  },

  // 3. Thông tin đợt tuyển & Ngày nộp
  {
    key: '{{cycleName}}',
    label: 'Tên đợt tuyển',
    category: 'SYSTEM',
    description: 'Tên đợt xét tuyển KSTN',
    sample: 'Xét tuyển KSTN Năm học 2026 - 2027 (Đợt 1)',
  },
  {
    key: '{{day}}',
    label: 'Ngày nộp (01-31)',
    category: 'SYSTEM',
    description: 'Ngày tự động điền khi nộp đơn',
    sample: '05',
  },
  {
    key: '{{month}}',
    label: 'Tháng nộp (01-12)',
    category: 'SYSTEM',
    description: 'Tháng tự động điền khi nộp đơn',
    sample: '09',
  },
  {
    key: '{{year}}',
    label: 'Năm nộp',
    category: 'SYSTEM',
    description: 'Năm tự động điền khi nộp đơn',
    sample: '2026',
  },
];

export const SAMPLE_STUDENT_DATA: Record<string, string> = {
  fullName: 'Nguyễn Văn A',
  dateOfBirth: '15/05/2005',
  placeOfBirth: 'Thành phố Hồ Chí Minh',
  studentCode: '21000123',
  className: 'DHKTPM17A',
  cohortCode: 'K17',
  majorName: 'Công nghệ thông tin',
  specialization: 'Kỹ thuật phần mềm',
  facultyName: 'Khoa Công nghệ thông tin',
  phone: '0901 234 567',
  academicResult: '3.6',
  languageResult: '(Tiếng Anh) IELTS 6.0',
  trainingResult: '79',
  researchResult:
    'Giải Nhất - Cuộc thi demo (Cấp Trường)<br />&nbsp;&nbsp;&ndash;&nbsp;Bài báo: hội nghị demo (Trong nước)',
  cycleName: 'Xét tuyển KSTN Năm học 2026 - 2027 (Đợt 1)',
  day: '05',
  month: '09',
  year: '2026',
};

export const VARIABLE_FRIENDLY_NAMES: Record<string, string> = {
  fullName: 'Họ và tên thí sinh',
  dateOfBirth: 'Ngày sinh',
  placeOfBirth: 'Nơi sinh',
  studentCode: 'Mã số sinh viên',
  className: 'Lớp sinh hoạt',
  cohortCode: 'Khóa học',
  majorName: 'Ngành học',
  specialization: 'Chuyên ngành',
  facultyName: 'Khoa / Viện',
  phone: 'Điện thoại',
  academicResult: 'Kết quả học tập',
  languageResult: 'Chứng chỉ ngoại ngữ',
  trainingResult: 'Điểm rèn luyện',
  researchResult: 'Thành tích NCKH',
  cycleName: 'Đợt tuyển',
  day: 'Ngày',
  month: 'Tháng',
  year: 'Năm',
};

export interface IuhStatItem {
  label: string;
  sublabel: string;
  value: string;
}

export interface IuhCareTrait {
  detail: string;
  english: string;
  letter: string;
  title: string;
}

export interface IuhCampusPhoto {
  alt: string;
  caption: string;
  height: number;
  location: string;
  objectPosition?: string;
  src: string;
  width: number;
}

export const IUH_OFFICIAL_WEBSITE_URL = 'https://iuh.edu.vn';
export const IUH_OFFICIAL_FANPAGE_URL = 'https://www.facebook.com/sviuh?locale=vi_VN';
export const TECHNICAL_SUPPORT_PHONE = '0765917057';

export const IUH_CREDENTIAL_STATS: IuhStatItem[] = [
  {
    value: '1956',
    label: 'Hành trình 70 năm phát triển',
    sublabel: 'Thành lập 11/11/1956 · Nâng cấp ĐH ngày 24/12/2004',
  },
  {
    value: '1401+',
    label: 'QS World Rankings 2027',
    sublabel: 'Xếp hạng 355 Châu Á tại QS Asia 2026',
  },
  {
    value: '46',
    label: 'Chương trình đạt chuẩn kiểm định',
    sublabel: '24 chuẩn khu vực AUN-QA · 6 chuẩn Hoa Kỳ ABET',
  },
  {
    value: '4 Sao',
    label: 'Chứng nhận quốc tế QS Stars',
    sublabel: 'Đạt chuẩn kiểm định cơ sở giáo dục AUN-QA 3.0',
  },
];

export const IUH_CARE_TRAITS: IuhCareTrait[] = [
  {
    letter: 'C',
    english: 'Compassionate Leader',
    title: 'Lãnh đạo nhân ái',
    detail: 'Đạo đức nghề nghiệp, biết sẻ chia và dẫn dắt tập thể hiệu quả.',
  },
  {
    letter: 'A',
    english: 'Avid Lifelong Learner',
    title: 'Học tập suốt đời',
    detail: 'Tinh thần cầu thị, chủ động cập nhật tri thức và công nghệ mới.',
  },
  {
    letter: 'R',
    english: 'Rational Thinker',
    title: 'Tư duy phản biện',
    detail: 'Phân tích thấu đáo, giải quyết bài toán thực tiễn một cách hệ thống.',
  },
  {
    letter: 'E',
    english: 'Enterprising Innovator',
    title: 'Đổi mới sáng tạo',
    detail: 'Tư duy cải cách năng động, sẵn sàng thử nghiệm và khởi nghiệp.',
  },
];

export const IUH_CAMPUS_GALLERY: IuhCampusPhoto[] = [
  {
    src: '/landing/iuh-facade-building.webp',
    width: 1000,
    height: 998,
    objectPosition: '50% 56%',
    caption: 'Khu giảng đường hiện đại',
    location: 'Kiến trúc mở xanh mát tại cơ sở chính',
    alt: 'Mặt tiền tòa nhà hiện đại mang biểu trưng Đại học Công nghiệp TP.HCM (IUH) dưới tán cây xanh',
  },
  {
    src: '/landing/iuh-building-x.webp',
    width: 342,
    height: 212,
    caption: 'Tòa nhà X & cầu nối khuôn viên',
    location: 'Không gian học tập, phòng thí nghiệm và nghiên cứu',
    alt: 'Tòa nhà X và hệ thống cầu nối trên cao trong khuôn viên Trường Đại học Công nghiệp TP.HCM',
  },
  {
    src: '/landing/iuh-rooftop-sign.webp',
    width: 342,
    height: 212,
    caption: 'Biểu tượng #IUH năng động',
    location: 'Điểm hẹn quen thuộc của các thế hệ sinh viên',
    alt: 'Biểu tượng chữ #IUH ngoài trời nhìn ra các tòa nhà khuôn viên Trường Đại học Công nghiệp TP.HCM',
  },
  {
    src: '/landing/iuh-campus-sunset.webp',
    width: 342,
    height: 212,
    caption: 'Toàn cảnh cơ sở Gò Vấp',
    location: 'Số 12 Nguyễn Văn Bảo, TP. Hồ Chí Minh',
    alt: 'Toàn cảnh khuôn viên Trường Đại học Công nghiệp TP.HCM lúc hoàng hôn nhìn từ trên cao',
  },
];

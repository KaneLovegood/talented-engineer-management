import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { DEFAULT_APPEARANCE_THEME } from '../appearance-theme.defaults';
import { type AssistantConfigData, DEFAULT_ASSISTANT_CONFIG } from '../assistant-config.defaults';

export const DEFAULT_STUDENT_GUIDE = `# Hướng dẫn dành cho Sinh viên tham gia Chương trình Kỹ sư Tài năng (KSTN)

## 1. Giới thiệu chương trình
Chương trình Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP. Hồ Chí Minh (IUH) nhằm phát hiện, đào tạo và phát triển sinh viên có năng lực học tập và nghiên cứu xuất sắc.

## 2. Quy trình nộp hồ sơ xét tuyển
1. **Theo dõi thông báo**: Xem các đợt xét tuyển đang mở trên cổng thông tin KSTN.
2. **Chuẩn bị minh chứng**: Chuẩn bị bảng điểm, chứng chỉ ngoại ngữ và các thành tích học thuật, nghiên cứu khoa học.
3. **Khai báo và tải minh chứng**: Khai báo đầy đủ thông tin theo từng tiêu chí trong đợt xét tuyển.
4. **Nộp hồ sơ**: Kiểm tra lại toàn bộ thông tin trước khi nhấn nút nộp hồ sơ.
5. **Theo dõi phản hồi**: Nếu hồ sơ được yêu cầu bổ sung minh chứng, cập nhật và nộp lại trước thời hạn quy định.

## 3. Liên hệ hỗ trợ
Mọi thắc mắc vui lòng liên hệ Văn phòng Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP.HCM.`;

export const DEFAULT_STAFF_GUIDE = `# Hướng dẫn dành cho Cán bộ & Giảng viên (Hội đồng KSTN)

## 1. Trách nhiệm của các vai trò
- **Người phụ trách chương trình (KSTN Program Coordinator)**: Thiết lập tiêu chí đợt xét tuyển, tiếp nhận và thẩm định hồ sơ, ghi nhận điểm và đề xuất danh sách trúng tuyển.
- **Trưởng ngành / Lãnh đạo Khoa**: Quản lý chương trình đào tạo, phân công người phụ trách và giám sát tiến độ đợt xét tuyển.
- **Phòng Đào tạo & Ban Giám hiệu**: Thẩm định hồ sơ đợt và ban hành quyết định công nhận trúng tuyển.

## 2. Quy trình thẩm định hồ sơ
1. **Kiểm tra danh sách hồ sơ**: Mở danh sách hồ sơ theo từng đợt xét tuyển.
2. **Thẩm định minh chứng**: Đối soát minh chứng sinh viên tải lên với các tiêu chí xét tuyển.
3. **Chấm điểm hoặc Yêu cầu bổ sung**: Ghi điểm theo thang điểm tiêu chí hoặc gửi yêu cầu bổ sung minh chứng nếu chưa đủ điều kiện.
4. **Lập dự thảo & Trình phê duyệt**: Hoàn tất xét tuyển, tạo dự thảo danh sách trúng tuyển và gửi trình phê duyệt theo quy trình.`;

@Schema({ collection: 'system_configs', timestamps: true, versionKey: false })
export class SystemConfigEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ default: 'Hệ thống Quản lý Kỹ sư tài năng - IUH', trim: true, type: String })
  systemName!: string;

  @Prop({
    default: 'Trường Đại học Công nghiệp TP. Hồ Chí Minh',
    trim: true,
    type: String,
  })
  institutionName!: string;

  @Prop({
    default: 'Khoa Công nghệ Thông tin',
    trim: true,
    type: String,
  })
  facultyName!: string;

  @Prop({ default: 'IUH KSTN', trim: true, type: String })
  shortName!: string;

  @Prop({
    default:
      'Hệ thống Quản lý và Xét tuyển Chương trình Đào tạo Kỹ sư tài năng - Trường Đại học Công nghiệp TP. Hồ Chí Minh',
    trim: true,
    type: String,
  })
  description!: string;

  @Prop({ default: '', trim: true, type: String })
  logoUrl!: string;

  @Prop({ default: '', trim: true, type: String })
  logoStorageKey?: string;

  @Prop({ default: '', trim: true, type: String })
  faviconUrl!: string;

  @Prop({ default: '', trim: true, type: String })
  faviconStorageKey?: string;

  @Prop({ default: 'fit@iuh.edu.vn', trim: true, type: String })
  contactEmail!: string;

  @Prop({ default: '(028) 38940390', trim: true, type: String })
  contactPhone!: string;

  @Prop({
    default: '12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh',
    trim: true,
    type: String,
  })
  address!: string;

  @Prop({
    default: '© 2026 Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP.HCM',
    trim: true,
    type: String,
  })
  copyrightText!: string;

  @Prop({ default: 'Hệ thống Quản lý Kỹ sư tài năng - IUH', trim: true, type: String })
  metaTitle!: string;

  @Prop({
    default: 'Hệ thống quản lý, đăng ký và xét tuyển chương trình đào tạo Kỹ sư tài năng IUH.',
    trim: true,
    type: String,
  })
  metaDescription!: string;

  @Prop({ default: 'KSTN, Kỹ sư tài năng, IUH, CNTT, FIT IUH', trim: true, type: String })
  metaKeywords!: string;

  @Prop({ default: 'https://kstn.fit.iuh.edu.vn', trim: true, type: String })
  canonicalUrl!: string;

  @Prop({ default: 'Chương trình Kỹ sư tài năng - IUH', trim: true, type: String })
  ogTitle!: string;

  @Prop({
    default: 'Cổng thông tin và nộp hồ sơ xét tuyển Chương trình Kỹ sư tài năng IUH',
    trim: true,
    type: String,
  })
  ogDescription!: string;

  @Prop({ default: '', trim: true, type: String })
  ogImageUrl!: string;

  @Prop({ default: '', trim: true, type: String })
  ogImageStorageKey!: string;

  @Prop({ default: '', trim: true, type: String })
  admissionZaloGroupUrl!: string;

  @Prop({ default: 'https://www.facebook.com/sviuh?locale=vi_VN', trim: true, type: String })
  admissionFanpageUrl!: string;

  @Prop({ default: '', trim: true, type: String })
  admissionHandbookUrl!: string;

  @Prop({ default: 10, type: Number })
  maxEvidenceFileSizeMb!: number;

  @Prop({ default: 'pdf,png,jpg,jpeg', trim: true, type: String })
  allowedEvidenceExtensions!: string;

  @Prop({ default: '', trim: true, type: String })
  announcementBanner!: string;

  @Prop({ default: false, type: Boolean })
  announcementEnabled!: boolean;

  @Prop({ default: false, type: Boolean })
  maintenanceMode!: boolean;

  @Prop({ default: 'INDEX_FOLLOW', trim: true, type: String })
  robotsIndexing!: string;

  @Prop({ default: true, type: Boolean })
  sitemapEnabled!: boolean;

  @Prop({ default: 'weekly', trim: true, type: String })
  sitemapChangeFreq!: string;

  @Prop({ default: 0.8, type: Number })
  sitemapPriority!: number;

  @Prop({ default: '', trim: true, type: String })
  sitemapCustomUrls!: string;

  @Prop({ default: '', trim: true, type: String })
  googleAnalyticsId!: string;

  @Prop({ default: DEFAULT_STUDENT_GUIDE, type: String })
  studentGuide!: string;

  @Prop({ default: DEFAULT_STAFF_GUIDE, type: String })
  staffGuide!: string;

  @Prop({ default: DEFAULT_APPEARANCE_THEME, type: Object })
  appearance!: Record<string, string | number>;

  @Prop({ default: () => DEFAULT_ASSISTANT_CONFIG, type: Object })
  assistantConfig!: AssistantConfigData;

  @Prop({ default: '', trim: true, type: String })
  smtpHost!: string;

  @Prop({ default: 587, type: Number })
  smtpPort!: number;

  @Prop({ default: false, type: Boolean })
  smtpSecure!: boolean;

  @Prop({ default: '', trim: true, type: String })
  smtpUser!: string;

  @Prop({ default: '', trim: true, type: String })
  smtpPassword!: string;

  @Prop({ default: '', trim: true, type: String })
  smtpFromEmail!: string;

  @Prop({ default: '', trim: true, type: String })
  smtpFromName!: string;
}

export type SystemConfigDocument = HydratedDocument<SystemConfigEntity>;
export const SystemConfigSchema = SchemaFactory.createForClass(SystemConfigEntity);

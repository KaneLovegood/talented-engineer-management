import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { UpdateSystemConfigDto } from '../../../../src/system-config/dto/update-system-config.dto';

describe('UpdateSystemConfigDto Validation', () => {
  it('should validate full default payload successfully', async () => {
    const payload = {
      address: '12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh',
      admissionFanpageUrl: 'https://www.facebook.com/sviuh?locale=vi_VN',
      admissionHandbookUrl: '',
      admissionZaloGroupUrl: 'https://zalo.me/g/kstniuh',
      allowedEvidenceExtensions: 'pdf,png,jpg,jpeg',
      announcementBanner: '',
      announcementEnabled: false,
      canonicalUrl: 'https://kstn.fit.iuh.edu.vn',
      contactEmail: 'kstn@fit.iuh.edu.vn',
      contactPhone: '028 38940 390',
      copyrightText: '© 2026 Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP.HCM (IUH)',
      facultyName: 'Khoa Công nghệ Thông tin - Bộ phận KSTN',
      faviconUrl: '/favicon.ico',
      institutionName: 'Trường Đại học Công nghiệp TP. Hồ Chí Minh (IUH)',
      logoUrl: '/login/logo.webp',
      maintenanceMode: false,
      maxEvidenceFileSizeMb: 10,
      metaDescription: 'Cổng thông tin tuyển sinh...',
      metaKeywords: 'KSTN, Kỹ sư tài năng',
      metaTitle: 'KSTN - Chương trình Kỹ sư Tài năng | Đại học Công nghiệp TP.HCM',
      ogDescription: 'Cổng tiếp nhận...',
      ogImageUrl: '/login/logo.webp',
      ogTitle: 'KSTN - Chương trình Kỹ sư Tài năng IUH',
      robotsIndexing: 'INDEX_FOLLOW',
      sitemapChangeFreq: 'weekly',
      sitemapCustomUrls: '',
      sitemapEnabled: true,
      sitemapPriority: 0.8,
      smtpFromEmail: '',
      smtpFromName: '',
      smtpHost: '',
      smtpPassword: '',
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: '',
      staffGuide: 'guide',
      studentGuide: 'guide',
      shortName: 'KSTN - IUH',
      systemName: 'Hệ thống Quản lý Kỹ sư Tài năng - KSTN IUH',
    };

    const instance = plainToInstance(UpdateSystemConfigDto, payload);
    const errors = await validate(instance, { forbidNonWhitelisted: true, whitelist: true });
    expect(errors).toHaveLength(0);
  });

  it('should handle boolean robotsIndexing transformation', async () => {
    const payload = {
      robotsIndexing: true,
    };
    const instance = plainToInstance(UpdateSystemConfigDto, payload);
    const errors = await validate(instance, { forbidNonWhitelisted: true, whitelist: true });
    expect(errors).toHaveLength(0);
    expect(instance.robotsIndexing).toBe('INDEX_FOLLOW');
  });

  it('should handle empty or null values gracefully', async () => {
    const payload = {
      admissionHandbookUrl: null,
      announcementBanner: null,
      maxEvidenceFileSizeMb: '',
      sitemapCustomUrls: null,
      sitemapPriority: '',
      smtpPort: '',
    };
    const instance = plainToInstance(UpdateSystemConfigDto, payload);
    const errors = await validate(instance, { forbidNonWhitelisted: true, whitelist: true });
    expect(errors).toHaveLength(0);
    expect(instance.smtpPort).toBeUndefined();
    expect(instance.maxEvidenceFileSizeMb).toBeUndefined();
    expect(instance.sitemapPriority).toBeUndefined();
  });
});

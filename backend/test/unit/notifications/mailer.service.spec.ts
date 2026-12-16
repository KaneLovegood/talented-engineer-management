import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

import { MailerService } from '../../../src/notifications/mailer.service';
import type { SystemConfigService } from '../../../src/system-config/system-config.service';

jest.mock('nodemailer');

describe('MailerService', () => {
  let service: MailerService;
  let mockConfigService: {
    get: jest.Mock;
  };
  let mockSystemConfigService: {
    getConfig: jest.Mock;
  };
  let mockTransporter: {
    close: jest.Mock;
    sendMail: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockTransporter = {
      close: jest.fn(),
      sendMail: jest.fn().mockResolvedValue({ messageId: 'msg-1' }),
    };

    (nodemailer.createTransport as jest.Mock).mockReturnValue(mockTransporter);

    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'SMTP_URL') {
          return 'smtp://envuser:envpass@smtp.env.com:587';
        }
        if (key === 'SMTP_FROM') {
          return 'ENV Sender <env@iuh.edu.vn>';
        }
        return undefined;
      }),
    };

    mockSystemConfigService = {
      getConfig: jest.fn().mockResolvedValue({
        smtpFromEmail: '',
        smtpFromName: '',
        smtpHost: '',
        smtpPassword: '',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: '',
      }),
    };

    service = new MailerService(
      mockConfigService as unknown as ConfigService,
      mockSystemConfigService as unknown as SystemConfigService,
    );
  });

  describe('Dynamic DB SMTP Configuration', () => {
    it('uses dynamic DB SMTP config when smtpHost is configured', async () => {
      mockSystemConfigService.getConfig.mockResolvedValue({
        smtpFromEmail: 'kstn.dynamic@iuh.edu.vn',
        smtpFromName: 'Hội đồng Tuyển sinh KSTN',
        smtpHost: 'smtp.gmail.com',
        smtpPassword: 'secretpassword',
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: 'dynamic-user@iuh.edu.vn',
      });

      await service.sendMail({
        html: '<p>Test</p>',
        subject: 'Thông báo',
        text: 'Test',
        to: 'student@iuh.edu.vn',
      });
      expect(mockTransporter.sendMail.mock.calls[0][0].html).toContain('cid:iuh-footer');

      expect(nodemailer.createTransport).toHaveBeenCalledWith({
        auth: {
          pass: 'secretpassword',
          user: 'dynamic-user@iuh.edu.vn',
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        host: 'smtp.gmail.com',
        maxConnections: 2,
        maxMessages: 100,
        pool: true,
        port: 465,
        rateDelta: 2000,
        rateLimit: 1,
        secure: true,
        socketTimeout: 30000,
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith({
        from: '"Hội đồng Tuyển sinh KSTN" <kstn.dynamic@iuh.edu.vn>',
        attachments: expect.arrayContaining([expect.objectContaining({ cid: 'iuh-logo' })]),
        html: expect.stringContaining('<p>Test</p>'),
        subject: 'Thông báo',
        text: 'Test',
        to: 'student@iuh.edu.vn',
      });
    });

    it('recreates transporter when dynamic configuration changes', async () => {
      mockSystemConfigService.getConfig.mockResolvedValueOnce({
        smtpFromEmail: 'v1@iuh.edu.vn',
        smtpHost: 'smtp.host1.com',
        smtpPassword: 'pass1',
        smtpPort: 587,
        smtpSecure: false,
        smtpUser: 'user1',
      });

      await service.sendMail({
        html: '<p>1</p>',
        subject: '1',
        text: '1',
        to: 'test1@iuh.edu.vn',
      });

      expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);

      // Now configuration is updated in DB
      mockSystemConfigService.getConfig.mockResolvedValueOnce({
        smtpFromEmail: 'v2@iuh.edu.vn',
        smtpHost: 'smtp.host2.com',
        smtpPassword: 'pass2',
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: 'user2',
      });

      await service.sendMail({
        html: '<p>2</p>',
        subject: '2',
        text: '2',
        to: 'test2@iuh.edu.vn',
      });

      expect(mockTransporter.close).toHaveBeenCalledTimes(1);
      expect(nodemailer.createTransport).toHaveBeenCalledTimes(2);
      expect(nodemailer.createTransport).toHaveBeenLastCalledWith({
        auth: {
          pass: 'pass2',
          user: 'user2',
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        host: 'smtp.host2.com',
        maxConnections: 2,
        maxMessages: 100,
        pool: true,
        port: 465,
        rateDelta: 2000,
        rateLimit: 1,
        secure: true,
        socketTimeout: 30000,
      });
    });

    it('heals missing DB smtpPassword from matching SMTP_URL when admin saved form without re-entering password', async () => {
      mockSystemConfigService.getConfig.mockResolvedValue({
        smtpFromEmail: 'envuser',
        smtpFromName: 'KSTN IUH',
        smtpHost: 'smtp.env.com',
        smtpPassword: '',
        smtpPort: 587,
        smtpSecure: true,
        smtpUser: 'envuser',
      });

      await service.sendMail({
        html: '<p>Healed</p>',
        subject: 'Healed Subj',
        text: 'Healed',
        to: 'student@iuh.edu.vn',
      });

      expect(nodemailer.createTransport).toHaveBeenCalledWith({
        auth: {
          pass: 'envpass',
          user: 'envuser',
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        host: 'smtp.env.com',
        maxConnections: 2,
        maxMessages: 100,
        pool: true,
        port: 587,
        rateDelta: 2000,
        rateLimit: 1,
        secure: false,
        socketTimeout: 30000,
      });
    });
  });

  describe('Fallback to Environment Variables', () => {
    it('falls back to parsed pooled SMTP_URL and SMTP_FROM when DB smtpHost is empty', async () => {
      mockSystemConfigService.getConfig.mockResolvedValue({
        smtpHost: '',
      });

      await service.sendMail({
        html: '<p>Fallback</p>',
        subject: 'Fallback Subj',
        text: 'Fallback',
        to: 'student@iuh.edu.vn',
      });

      expect(nodemailer.createTransport).toHaveBeenCalledWith({
        auth: {
          pass: 'envpass',
          user: 'envuser',
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        host: 'smtp.env.com',
        maxConnections: 2,
        maxMessages: 100,
        pool: true,
        port: 587,
        rateDelta: 2000,
        rateLimit: 1,
        secure: false,
        socketTimeout: 30000,
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith({
        from: 'ENV Sender <env@iuh.edu.vn>',
        attachments: expect.arrayContaining([expect.objectContaining({ cid: 'iuh-logo' })]),
        html: expect.stringContaining('<p>Fallback</p>'),
        subject: 'Fallback Subj',
        text: 'Fallback',
        to: 'student@iuh.edu.vn',
      });
    });

    it('throws ServiceUnavailableException when neither DB nor env SMTP is configured', async () => {
      mockSystemConfigService.getConfig.mockResolvedValue({
        smtpHost: '',
      });
      mockConfigService.get.mockReturnValue(undefined);

      const unconfiguredService = new MailerService(
        mockConfigService as unknown as ConfigService,
        mockSystemConfigService as unknown as SystemConfigService,
      );

      await expect(
        unconfiguredService.sendMail({
          html: '<p>Test</p>',
          subject: 'Subj',
          text: 'Test',
          to: 'student@iuh.edu.vn',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe('Error handling', () => {
    it('rethrows error when transporter.sendMail fails', async () => {
      mockTransporter.sendMail.mockRejectedValueOnce(new Error('Connection timeout'));

      await expect(
        service.sendMail({
          html: '<p>Test</p>',
          subject: 'Subj',
          text: 'Test',
          to: 'student@iuh.edu.vn',
        }),
      ).rejects.toThrow('Connection timeout');
    });
  });
});

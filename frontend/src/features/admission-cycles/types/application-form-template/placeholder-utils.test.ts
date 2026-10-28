import { JSDOM } from 'jsdom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  escapeHtml,
  fillCriterionPlaceholders,
  fillFormPlaceholders,
  sanitizeHtml,
} from './placeholder-utils';

describe('placeholder-utils security tests', () => {
  describe('escapeHtml', () => {
    it('escapes dangerous HTML characters', () => {
      const malicious = '<script>alert("XSS & pwned")</script>\'<img src=x onerror=1>';
      const escaped = escapeHtml(malicious);
      expect(escaped).not.toContain('<');
      expect(escaped).not.toContain('>');
      expect(escaped).not.toContain('"');
      expect(escaped).not.toContain("'");
      expect(escaped).toContain('&lt;script&gt;');
      expect(escaped).toContain('&amp;');
      expect(escaped).toContain('&#39;');
      expect(escaped).toContain('&quot;');
    });

    it('preserves Vietnamese accented characters safely', () => {
      const normal = 'Đồng Tháp, TP. Hồ Chí Minh, Kỹ thuật Phần mềm';
      expect(escapeHtml(normal)).toBe(normal);
    });
  });

  describe('fillFormPlaceholders with XSS payloads', () => {
    it('escapes student variables such as placeOfBirth with script or event handlers', () => {
      const template = '<p>Quê quán: {{placeOfBirth}}</p>';
      const variables = {
        placeOfBirth: '<img src=x onerror=alert(1)>',
      };
      const result = fillFormPlaceholders(template, variables);
      expect(result).toBe('<p>Quê quán: &lt;img src=x onerror=alert(1)&gt;</p>');
      expect(result).not.toContain('<img');
    });

    it('leaves missing variables as placeholders without breaking', () => {
      const template = '<p>Lớp: {{className}}</p>';
      const result = fillFormPlaceholders(template, {});
      expect(result).toBe('<p>Lớp: {{className}}</p>');
    });
  });

  describe('fillCriterionPlaceholders with XSS payloads', () => {
    it('escapes criterion values containing HTML injection', () => {
      const template = '<p>Điểm: {{criterion:GPA}}</p>';
      const values = {
        GPA: '<svg onload=alert(document.cookie)>',
      };
      const result = fillCriterionPlaceholders(template, values);
      expect(result).toBe('<p>Điểm: &lt;svg onload=alert(document.cookie)&gt;</p>');
      expect(result).not.toContain('<svg');
    });
  });

  describe('sanitizeHtml', () => {
    it('strips script tags and inline event handlers from template HTML on server', () => {
      const maliciousTemplate =
        '<div><strong>Đơn xin học</strong><script>alert(1)</script><p onclick="steal()">Nội dung</p></div>';
      const clean = sanitizeHtml(maliciousTemplate);
      expect(clean).not.toContain('<script');
      expect(clean).not.toContain('onclick');
      expect(clean).toContain('<strong>Đơn xin học</strong>');
      expect(clean).toContain('Nội dung');
    });

    it('blocks dangerous iframe srcdoc and embed tags on server', () => {
      const malicious =
        '<iframe srcdoc="<svg onload=alert(1)>"></iframe><object data="test.swf"></object>';
      const clean = sanitizeHtml(malicious);
      expect(clean).not.toContain('<iframe');
      expect(clean).not.toContain('srcdoc');
      expect(clean).not.toContain('<object');
      expect(clean).not.toContain('onload');
    });

    it('sanitizes with a real window-bound DOMPurify when a window exists (browser branch)', () => {
      const originalWindow = (global as any).window;
      try {
        (global as any).window = new JSDOM('<!DOCTYPE html>').window;
        const malicious =
          '<p>Test</p><iframe srcdoc="<script>alert(1)</script>"></iframe><img src=x onerror=alert(1)>';
        const clean = sanitizeHtml(malicious);
        expect(clean).not.toContain('<iframe');
        expect(clean).not.toContain('<script');
        expect(clean).not.toContain('onerror');
        expect(clean).toContain('<p>Test</p>');
      } finally {
        if (originalWindow === undefined) {
          delete (global as any).window;
        } else {
          (global as any).window = originalWindow;
        }
      }
    });

    it('fails closed when no purifier can bind to the window', () => {
      try {
        // Không phải Window thật: DOMPurify không tạo được trình làm sạch và
        // cũng không được lén dùng trình làm sạch phía máy chủ.
        (global as any).window = new EventTarget();
        expect(sanitizeHtml('<p>Test</p>')).toBe('');
      } finally {
        delete (global as any).window;
      }
    });
  });

  describe('sanitizeHtml purifier selection', () => {
    afterEach(() => {
      vi.doUnmock('dompurify');
      vi.doUnmock('isomorphic-dompurify');
      vi.resetModules();
      delete (global as any).window;
    });

    // Gắn thẻ hai trình làm sạch để chứng minh đúng nhánh được chọn: stub
    // trình duyệt chỉ tạo khi có `window`, stub máy chủ trả về chuỗi đánh dấu.
    async function importWithStubbedPurifiers() {
      vi.resetModules();
      vi.doMock('dompurify', () => ({
        default: (boundWindow: unknown) => ({
          boundWindow,
          sanitize: (html: string) => `browser:${html}`,
        }),
      }));
      vi.doMock('isomorphic-dompurify', () => ({
        default: { sanitize: (html: string) => `server:${html}` },
      }));
      return import('./placeholder-utils');
    }

    it('uses the window-bound DOMPurify when a window exists (browser branch)', async () => {
      const { sanitizeHtml: sanitize } = await importWithStubbedPurifiers();
      const boundWindow = new JSDOM('<!DOCTYPE html>').window;
      (global as any).window = boundWindow;

      expect(sanitize('<p>x</p>')).toBe('browser:<p>x</p>');
    });

    it('uses the jsdom-backed purifier only when there is no window (server branch)', async () => {
      const { sanitizeHtml: sanitize } = await importWithStubbedPurifiers();
      delete (global as any).window;

      expect(sanitize('<p>x</p>')).toBe('server:<p>x</p>');
    });
  });
});

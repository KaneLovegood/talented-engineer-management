import { describe, expect, it } from 'vitest';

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
    it('strips script tags and inline event handlers from template HTML', () => {
      const maliciousTemplate =
        '<div><strong>Đơn xin học</strong><script>alert(1)</script><p onclick="steal()">Nội dung</p></div>';
      const clean = sanitizeHtml(maliciousTemplate);
      expect(clean).not.toContain('<script');
      expect(clean).not.toContain('onclick');
      expect(clean).toContain('<strong>Đơn xin học</strong>');
      expect(clean).toContain('Nội dung');
    });
  });
});

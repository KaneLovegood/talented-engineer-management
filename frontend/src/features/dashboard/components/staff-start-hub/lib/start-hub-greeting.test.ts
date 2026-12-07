import { describe, expect, it } from 'vitest';

import { formatGreetingName } from './start-hub-greeting';

describe('formatGreetingName (QA-017)', () => {
  it('preserves full role/title display names without truncating to last 2 words', () => {
    expect(formatGreetingName('Chủ nhiệm ngành')).toBe('Chủ nhiệm ngành');
    expect(formatGreetingName('Đại diện phòng đào tạo')).toBe('Đại diện phòng đào tạo');
    expect(formatGreetingName('Ban lãnh đạo nhà trường')).toBe('Ban lãnh đạo nhà trường');
    expect(formatGreetingName('Người phụ trách KSTN 1')).toBe('Người phụ trách KSTN 1');
    expect(formatGreetingName('Đại diện ban lãnh đạo khoa')).toBe('Đại diện ban lãnh đạo khoa');
    expect(formatGreetingName('Quản trị khoa')).toBe('Quản trị khoa');
    expect(formatGreetingName('Quản trị hệ thống')).toBe('Quản trị viên');
  });

  it('shortens real Vietnamese personal names to their last two words', () => {
    expect(formatGreetingName('Nguyễn Văn An')).toBe('Văn An');
    expect(formatGreetingName('Trần Thị Minh Châu')).toBe('Minh Châu');
  });
});

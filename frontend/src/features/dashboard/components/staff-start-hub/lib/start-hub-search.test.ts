import { describe, expect, it } from 'vitest';

import {
  buildVietnameseAcronym,
  normalizeForSearch,
  rankSearchCandidates,
  type SearchCandidate,
} from './start-hub-search';

const SAMPLE_CANDIDATES: SearchCandidate[] = [
  {
    id: 'create:create-program',
    kind: 'create',
    title: 'Tạo chương trình',
    subtitle: 'Mở chương trình đào tạo KSTN mới',
    tag: 'Tạo mới',
    tagTone: 'accent',
    href: '/dashboard/programs/new',
    keywords: 'tao chuong trinh moi mo khoa lop kstn them chuong trinh',
  },
  {
    id: 'mod:scoring',
    kind: 'module',
    title: 'Tiêu chí đánh giá',
    subtitle: 'Thang điểm chấm hồ sơ và điều kiện xét duyệt',
    tag: 'Mục quản lý',
    tagTone: 'neutral',
    href: '/dashboard/scoring',
    keywords: 'tieu chi danh gia cham diem thang diem rubric',
  },
  {
    id: 'mod:reviewer-assignments',
    kind: 'module',
    title: 'Phân công chấm duyệt',
    subtitle: 'Sắp xếp giảng viên tham gia chấm và thẩm định hồ sơ',
    tag: 'Mục quản lý',
    tagTone: 'neutral',
    href: '/dashboard/reviewer-assignments',
    keywords: 'phan cong cham duyet giang vien can bo giam khao review',
  },
  {
    id: 'mod:final-results',
    kind: 'module',
    title: 'Kết quả xét tuyển',
    subtitle: 'Danh sách trúng tuyển, phê duyệt tờ trình và công bố kết quả',
    tag: 'Mục quản lý',
    tagTone: 'neutral',
    href: '/dashboard/final-results',
    keywords: 'ket qua xet tuyen trung tuyen dau to trinh phe duyet cong bo',
  },
  {
    id: 'mod:appearance',
    kind: 'module',
    title: 'Giao diện & màu sắc',
    subtitle: 'Đổi màu chủ đạo, phông chữ và chế độ sáng tối',
    tag: 'Mục quản lý',
    tagTone: 'neutral',
    href: '/dashboard/system-config/appearance',
    keywords: 'giao dien mau sac phong chu che do sang toi dark light theme',
  },
  {
    id: 'util:profile-settings',
    kind: 'utility',
    title: 'Hồ sơ cá nhân & mật khẩu',
    subtitle: 'Xem thông tin tài khoản, ảnh đại diện và đổi mật khẩu',
    tag: 'Cài đặt',
    tagTone: 'neutral',
    href: '/dashboard/profile',
    keywords:
      'ho so ca nhan trang ca nhan tai khoan cua toi doi mat khau mat khau password mk anh dai dien avatar',
  },
  {
    id: 'cycle:c1',
    kind: 'cycle',
    title: 'Tuyển đầu vào KSTN CNTT K21 — Đợt 1',
    subtitle: 'Tuyển đầu vào · Năm học 2026-2027',
    tag: 'Đang diễn ra',
    tagTone: 'ok',
    href: '/dashboard/admission-cycles/c1',
    keywords: 'dot xet tuyen cong nghe thong tin k21',
  },
  {
    id: 'create:create-study-plan-template',
    kind: 'create',
    title: 'Tạo mẫu kế hoạch học tập',
    subtitle: 'Soạn biểu mẫu kế hoạch học tập cho sinh viên',
    tag: 'Tạo mới',
    tagTone: 'accent',
    href: '/dashboard/templates/new?type=STUDENT_DECLARATION',
    keywords: 'tao mau ke hoach hoc tap khht khai bao sinh vien',
  },
  {
    id: 'mod:templates',
    kind: 'module',
    title: 'Thư viện mẫu',
    subtitle: 'Mẫu đơn đăng ký, kế hoạch học tập và tiêu chí mẫu',
    tag: 'Mục quản lý',
    tagTone: 'neutral',
    href: '/dashboard/templates',
    keywords: 'thu vien mau bieu don ke hoach hoc tap khht form template',
  },
  {
    id: 'tab:t1',
    kind: 'tab',
    title: 'Thư viện mẫu',
    subtitle: 'Quay lại trang đang mở',
    tag: 'Đang mở',
    tagTone: 'accent',
    href: '/dashboard/templates',
    tabId: 't1',
    keywords: 'thu vien mau tab dang mo',
  },
  {
    id: 'recent:r1',
    kind: 'recent',
    title: 'Thư viện mẫu',
    subtitle: '5 phút trước',
    tag: 'Vừa mở',
    tagTone: 'neutral',
    href: '/dashboard/templates',
  },
];

describe('start-hub-search', () => {
  it('normalizes Vietnamese diacritics and đ/Đ consistently', () => {
    expect(normalizeForSearch('Đợt xét tuyển KSTN — Đợt 1')).toBe('dot xet tuyen kstn dot 1');
    const results = rankSearchCandidates(SAMPLE_CANDIDATES, 'đợt 1');
    expect(results[0]?.id).toBe('cycle:c1');
  });

  it('matches multi-word reordered queries regardless of word order', () => {
    const results = rankSearchCandidates(SAMPLE_CANDIDATES, 'chương trình tạo');
    expect(results[0]?.id).toBe('create:create-program');

    const cycleResults = rankSearchCandidates(SAMPLE_CANDIDATES, 'dot 1 cntt');
    expect(cycleResults[0]?.id).toBe('cycle:c1');
  });

  it('builds and matches Vietnamese acronyms', () => {
    expect(buildVietnameseAcronym('Công nghệ thông tin')).toBe('cntt');
    const khhtResults = rankSearchCandidates(SAMPLE_CANDIDATES, 'khht');
    expect(khhtResults.some((item) => item.id === 'create:create-study-plan-template')).toBe(true);
  });

  it('expands colloquial Vietnamese abbreviations and synonyms', () => {
    expect(rankSearchCandidates(SAMPLE_CANDIDATES, 'đổi mk')[0]?.id).toBe('util:profile-settings');
    expect(rankSearchCandidates(SAMPLE_CANDIDATES, 'dark mode')[0]?.id).toBe('mod:appearance');
    expect(rankSearchCandidates(SAMPLE_CANDIDATES, 'trúng tuyển')[0]?.id).toBe('mod:final-results');
    expect(rankSearchCandidates(SAMPLE_CANDIDATES, 'giám khảo')[0]?.id).toBe(
      'mod:reviewer-assignments',
    );
  });

  it('tolerates single-character typos on tokens >= 4 characters', () => {
    const typoScoring = rankSearchCandidates(SAMPLE_CANDIDATES, 'tieu chii');
    expect(typoScoring.some((item) => item.id === 'mod:scoring')).toBe(true);

    const typoCycle = rankSearchCandidates(SAMPLE_CANDIDATES, 'tuyern');
    expect(typoCycle.length).toBeGreaterThan(0);
  });

  it('deduplicates entries sharing the same href and prioritizes open tabs', () => {
    const results = rankSearchCandidates(SAMPLE_CANDIDATES, 'thư viện mẫu');
    const templateMatches = results.filter((item) => item.href === '/dashboard/templates');
    expect(templateMatches).toHaveLength(1);
    expect(templateMatches[0]?.id).toBe('tab:t1');
  });
});

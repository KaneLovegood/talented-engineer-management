import { describe, expect, it } from 'vitest';

import type { WorkspaceTab } from '../types';
import {
  getWorkspaceIcon,
  hasActiveDraftForTab,
  resolveFormKeyFromHref,
  resolveWorkspaceRouteMeta,
} from './route-meta';

describe('route-meta', () => {
  it('resolves static and dynamic dashboard routes to Vietnamese titles and iconKeys', () => {
    expect(resolveWorkspaceRouteMeta('/dashboard')).toEqual({
      title: 'Trang chủ',
      iconKey: 'house',
      formKey: null,
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/admission-cycles')).toEqual({
      title: 'Đợt xét duyệt',
      iconKey: 'calendar-days',
      formKey: null,
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/admission-cycles/new')).toEqual({
      title: 'Tạo đợt xét tuyển',
      iconKey: 'calendar-plus',
      formKey: 'admission-cycle-create',
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/programs/new')).toEqual({
      title: 'Tạo chương trình',
      iconKey: 'graduation-cap',
      formKey: 'program-create',
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/programs/p1/classes/c1')).toEqual({
      title: 'Chi tiết lớp học',
      iconKey: 'users-round',
      formKey: null,
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/admission-cycles/c1/applications/a1')).toEqual({
      title: 'Chi tiết hồ sơ xét tuyển',
      iconKey: 'file-user',
      formKey: null,
    });
  });

  it('resolves query-based create routes to their specific formKey', () => {
    expect(
      resolveWorkspaceRouteMeta('/dashboard/scoring?action=create&templateKind=ADMISSION'),
    ).toEqual({
      title: 'Tạo bộ tiêu chí',
      iconKey: 'clipboard-list',
      formKey: 'scoring-ruleset-create',
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/scoring')).toEqual({
      title: 'Tiêu chí đánh giá',
      iconKey: 'clipboard-list',
      formKey: null,
    });
    expect(resolveWorkspaceRouteMeta('/dashboard/templates/new?type=ADMISSION_FORM')).toEqual({
      title: 'Tạo mẫu đơn xét tuyển',
      iconKey: 'file-text',
      formKey: 'template-create',
    });
    expect(resolveFormKeyFromHref('/dashboard/templates/new?type=STUDENT_DECLARATION')).toBe(
      'template-create',
    );
  });

  it('hasActiveDraftForTab returns true only when tab href matches the saved draft formKey', () => {
    const drafts = {
      'tab-1': {
        'admission-cycle-create': { name: 'Đợt 1' },
      },
    };
    const createTab: WorkspaceTab = {
      id: 'tab-1',
      href: '/dashboard/admission-cycles/new',
      title: 'Tạo đợt xét tuyển',
      iconKey: 'calendar-plus',
      openerTabId: null,
    };
    const listTab: WorkspaceTab = {
      ...createTab,
      href: '/dashboard/admission-cycles',
      title: 'Đợt xét duyệt',
      iconKey: 'calendar-days',
    };

    expect(hasActiveDraftForTab(createTab, drafts)).toBe(true);
    expect(hasActiveDraftForTab(listTab, drafts)).toBe(false);
    expect(getWorkspaceIcon('unknown-key')).toBeDefined();
  });
});

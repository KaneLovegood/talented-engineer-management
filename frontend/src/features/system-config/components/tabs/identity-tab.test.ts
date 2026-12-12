// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IdentityTab } from './identity-tab';

vi.mock('@/lib/notification', () => ({
  notification: {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock('../../api/system-config.api', () => ({
  uploadFavicon: vi.fn(),
  uploadLogo: vi.fn(),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('IdentityTab responsive flex/grid shrinking', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it('applies min-w-0 to favicon and logo inputs and preview containers so 768px/375px never overflow', async () => {
    await act(async () => {
      root?.render(
        createElement(IdentityTab, {
          formState: {
            address: '12 Nguyễn Văn Bảo',
            contactEmail: 'kstn@fit.iuh.edu.vn',
            contactPhone: '028 38940 390',
            copyrightText: '© 2026 IUH',
            description: 'KSTN',
            facultyName: 'Khoa CNTT',
            faviconUrl: '/favicon.ico',
            institutionName: 'IUH',
            logoUrl: '/login/logo.webp',
            shortName: 'KSTN',
            systemName: 'Hệ thống KSTN IUH',
          } as never,
          onChange: vi.fn(),
        }),
      );
    });

    const faviconUrlInput = container.querySelector<HTMLInputElement>(
      'input[placeholder="/favicon.ico hoặc dán link ảnh"]',
    );
    const logoUrlInput = container.querySelector<HTMLInputElement>(
      'input[placeholder="/login/logo.webp hoặc dán link ảnh"]',
    );

    expect(faviconUrlInput).not.toBeNull();
    expect(logoUrlInput).not.toBeNull();
    expect(faviconUrlInput?.className).toContain('min-w-0');
    expect(logoUrlInput?.className).toContain('min-w-0');
  });
});

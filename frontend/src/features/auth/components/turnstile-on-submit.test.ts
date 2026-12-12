// @vitest-environment jsdom
import { act, type ComponentType, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ForgotPasswordFlow } from './forgot-password-flow';
import { LoginForm } from './login-form';
import { StudentRegistrationForm } from './student-registration-form';

const routerMocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
}));

const authMocks = vi.hoisted(() => ({
  getStudentMajors: vi.fn(),
  login: vi.fn(),
  registerStudent: vi.fn(),
  resendForgotPasswordOtp: vi.fn(),
  resetForgotPassword: vi.fn(),
  verifyForgotPasswordOtp: vi.fn(),
  verifyStudentForgotPassword: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => routerMocks,
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: { children: ReactNode; href: string } & Record<string, unknown>) =>
    createElement('a', { href, ...props }, children),
}));

vi.mock('@/lib/notification', () => ({
  notification: {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/features/auth/api/auth.api', () => ({
  getStudentMajors: authMocks.getStudentMajors,
  login: authMocks.login,
  registerStudent: authMocks.registerStudent,
  resendForgotPasswordOtp: authMocks.resendForgotPasswordOtp,
  resetForgotPassword: authMocks.resetForgotPassword,
  verifyForgotPasswordOtp: authMocks.verifyForgotPasswordOtp,
  verifyStudentForgotPassword: authMocks.verifyStudentForgotPassword,
}));

const LoginFormComponent = LoginForm as ComponentType<{ turnstileSiteKey?: string }>;
const StudentRegistrationFormComponent = StudentRegistrationForm as ComponentType<{
  turnstileSiteKey?: string;
}>;
const ForgotPasswordFlowComponent = ForgotPasswordFlow as ComponentType<{
  turnstileSiteKey?: string;
}>;

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

interface CapturedRenderOptions {
  action?: string;
  'after-interactive-callback'?: () => void;
  appearance?: 'always' | 'execute' | 'interaction-only';
  'before-interactive-callback'?: () => void;
  callback?: (token: string) => void;
  'error-callback'?: (error: unknown) => void;
  execution?: 'render' | 'execute';
  'expired-callback'?: () => void;
  sitekey: string;
  size?: string;
  theme?: string;
  'timeout-callback'?: () => void;
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
    });
  }
}

function setInputValue(container: HTMLElement, selector: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(selector);
  expect(input).not.toBeNull();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(input, value);
    input?.dispatchEvent(new Event('input', { bubbles: true }));
    input?.dispatchEvent(new Event('change', { bubbles: true }));
    input?.dispatchEvent(new Event('blur', { bubbles: true }));
  });
}

function setSelectValue(container: HTMLElement, selector: string, value: string) {
  const select = container.querySelector<HTMLSelectElement>(selector);
  expect(select).not.toBeNull();
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(select, value);
    select?.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('On-submit Cloudflare Turnstile across auth forms', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let capturedOptions: CapturedRenderOptions | null = null;
  let onExecute: ((opts: CapturedRenderOptions) => void) | null = null;
  let renderMock: ReturnType<typeof vi.fn>;
  let executeMock: ReturnType<typeof vi.fn>;
  let resetMock: ReturnType<typeof vi.fn>;
  let removeMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    document.getElementById('cf-turnstile-script')?.remove();
    window.sessionStorage.clear();
    capturedOptions = null;
    onExecute = null;

    renderMock = vi.fn((_el: HTMLElement | string, options: CapturedRenderOptions) => {
      capturedOptions = options;
      return 'widget-1';
    });
    executeMock = vi.fn(() => {
      if (capturedOptions && onExecute) {
        onExecute(capturedOptions);
      }
    });
    resetMock = vi.fn();
    removeMock = vi.fn();

    (window as unknown as { turnstile?: unknown }).turnstile = {
      execute: executeMock,
      remove: removeMock,
      render: renderMock,
      reset: resetMock,
    };

    authMocks.getStudentMajors.mockResolvedValue([
      {
        code: 'SE',
        facultyCode: 'FIT',
        facultyName: 'Khoa Công nghệ Thông tin',
        id: 'major-1',
        name: 'Kỹ thuật Phần mềm',
      },
    ]);
    authMocks.login.mockResolvedValue({
      id: 'user-1',
      institutionalCode: '22684551',
      permissions: [],
      roleCodes: ['STUDENT'],
    });
    authMocks.registerStudent.mockResolvedValue({ studentCode: '22684551' });
    authMocks.verifyStudentForgotPassword.mockResolvedValue({
      email: '22684551.a@student.iuh.edu.vn',
      message: 'OTP sent',
      resetToken: 'reset-1',
    });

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
    document.getElementById('cf-turnstile-script')?.remove();
    delete (window as { turnstile?: unknown }).turnstile;
  });

  it('does not render or execute Turnstile on LoginForm mount and keeps submit button enabled', async () => {
    await act(async () => {
      root?.render(createElement(LoginFormComponent, { turnstileSiteKey: 'test-site-key' }));
    });
    await flushUi(2);

    expect(renderMock).not.toHaveBeenCalled();
    expect(executeMock).not.toHaveBeenCalled();
    expect(document.getElementById('cf-turnstile-script')).toBeNull();

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(submitBtn).not.toBeNull();
    expect(submitBtn?.disabled).toBe(false);
    expect(submitBtn?.textContent).toContain('Đăng nhập');
    expect(submitBtn?.textContent).not.toContain('CAPTCHA');
  });

  it('does not trigger Turnstile when LoginForm fails client validation', async () => {
    await act(async () => {
      root?.render(createElement(LoginFormComponent, { turnstileSiteKey: 'test-site-key' }));
    });
    await flushUi(2);

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitBtn?.click();
    });
    await flushUi();

    const identifierLabel = container.querySelector('label[for="identifier"]');
    expect(identifierLabel?.textContent).toContain('Mã số sinh viên / Email');
    expect(container.textContent).toContain('Vui lòng nhập mã số sinh viên hoặc email.');
    expect(renderMock).not.toHaveBeenCalled();
    expect(executeMock).not.toHaveBeenCalled();
    expect(authMocks.login).not.toHaveBeenCalled();
  });

  it('verifies login in the background, sends captchaToken, and resets on API error', async () => {
    onExecute = (opts) => {
      setTimeout(() => opts.callback?.('cf-token-1'), 0);
    };

    await act(async () => {
      root?.render(createElement(LoginFormComponent, { turnstileSiteKey: 'test-site-key' }));
    });

    const widgetWrapper = container.querySelector('.cf-turnstile-container')?.parentElement;
    expect(widgetWrapper).not.toBeNull();
    expect(widgetWrapper?.className).not.toContain('min-h-[65px]');

    setInputValue(container, '#identifier', '22684551');
    setInputValue(container, '#password', 'Secret@123');
    await flushUi(2);

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitBtn?.click();
    });
    await flushUi();

    expect(renderMock).toHaveBeenCalledTimes(1);
    expect(capturedOptions?.execution).toBe('execute');
    expect(capturedOptions?.appearance).toBe('interaction-only');
    expect(widgetWrapper?.className).not.toContain('min-h-[65px]');
    expect(executeMock).toHaveBeenCalledWith('widget-1');
    expect(authMocks.login).toHaveBeenCalledWith({
      captchaToken: 'cf-token-1',
      identifier: '22684551',
      password: 'Secret@123',
    });

    authMocks.login.mockRejectedValueOnce(new Error('Sai mật khẩu'));
    onExecute = (opts) => {
      setTimeout(() => opts.callback?.('cf-token-2'), 0);
    };

    await act(async () => {
      submitBtn?.click();
    });
    await flushUi();

    expect(executeMock).toHaveBeenCalledTimes(2);
    expect(authMocks.login).toHaveBeenCalledTimes(2);
    expect(resetMock).toHaveBeenCalledWith('widget-1');
    expect(widgetWrapper?.className).not.toContain('min-h-[65px]');
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('expands only when Turnstile requests interaction and collapses on error', async () => {
    onExecute = () => {};

    await act(async () => {
      root?.render(createElement(LoginFormComponent, { turnstileSiteKey: 'test-site-key' }));
    });

    const widgetWrapper = container.querySelector('.cf-turnstile-container')?.parentElement;
    expect(widgetWrapper).not.toBeNull();
    expect(widgetWrapper?.className).not.toContain('min-h-[65px]');

    setInputValue(container, '#identifier', '22684551');
    setInputValue(container, '#password', 'Secret@123');

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitBtn?.click();
    });
    await flushUi();

    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(widgetWrapper?.className).not.toContain('min-h-[65px]');
    expect(authMocks.login).not.toHaveBeenCalled();

    await act(async () => {
      capturedOptions?.['before-interactive-callback']?.();
    });
    expect(widgetWrapper?.className).toContain('min-h-[65px]');

    await act(async () => {
      capturedOptions?.['error-callback']?.(new Error('turnstile failed'));
    });
    await flushUi();

    expect(widgetWrapper?.className).not.toContain('min-h-[65px]');
    expect(authMocks.login).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('triggers Turnstile only on valid StudentRegistrationForm submit', async () => {
    onExecute = (opts) => {
      setTimeout(() => opts.callback?.('cf-reg-token'), 0);
    };

    await act(async () => {
      root?.render(
        createElement(StudentRegistrationFormComponent, { turnstileSiteKey: 'test-site-key' }),
      );
    });
    await flushUi();

    expect(renderMock).not.toHaveBeenCalled();
    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(submitBtn?.disabled).toBe(false);
    expect(submitBtn?.textContent).toContain('Đăng ký');
    expect(submitBtn?.textContent).not.toContain('CAPTCHA');

    setInputValue(container, '#fullName', 'Nguyễn Văn A');
    setInputValue(container, '#studentCode', '22684551');
    setInputValue(container, '#cohort', 'K22');
    setSelectValue(container, '#majorId', 'major-1');
    setInputValue(container, '#password', 'Secret@123');
    setInputValue(container, '#confirmPassword', 'Secret@123');
    await flushUi();

    await act(async () => {
      submitBtn?.click();
    });
    await flushUi();

    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(capturedOptions?.appearance).toBe('interaction-only');
    expect(authMocks.registerStudent).toHaveBeenCalledWith(
      expect.objectContaining({
        captchaToken: 'cf-reg-token',
        cohort: 'K22',
        majorId: 'major-1',
        studentCode: '22684551',
      }),
    );
  });

  it('triggers Turnstile only on valid ForgotPasswordFlow step 1 submit', async () => {
    onExecute = (opts) => {
      setTimeout(() => opts.callback?.('cf-forgot-token'), 0);
    };

    await act(async () => {
      root?.render(
        createElement(ForgotPasswordFlowComponent, { turnstileSiteKey: 'test-site-key' }),
      );
    });
    await flushUi(2);

    expect(renderMock).not.toHaveBeenCalled();
    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(submitBtn?.disabled).toBe(false);
    expect(submitBtn?.textContent).toContain('Kiểm tra');
    expect(submitBtn?.textContent).not.toContain('CAPTCHA');

    setInputValue(container, '#studentCode', '22684551');
    setInputValue(container, '#fullName', 'Nguyễn Văn A');
    setInputValue(container, '#email', '22684551.a@student.iuh.edu.vn');
    await flushUi(2);

    await act(async () => {
      submitBtn?.click();
    });
    await flushUi();

    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(capturedOptions?.appearance).toBe('interaction-only');
    expect(authMocks.verifyStudentForgotPassword).toHaveBeenCalledWith({
      captchaToken: 'cf-forgot-token',
      email: '22684551.a@student.iuh.edu.vn',
      fullName: 'Nguyễn Văn A',
      studentCode: '22684551',
    });
  });
});

'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

type TurnstileAppearance = 'always' | 'execute' | 'interaction-only';
type TurnstileTheme = 'light' | 'dark' | 'auto';

interface TurnstileRenderOptions {
  sitekey: string;
  action?: string;
  appearance?: TurnstileAppearance;
  execution?: 'render' | 'execute';
  callback?: (token: string) => void;
  'error-callback'?: (error: unknown) => void;
  'expired-callback'?: () => void;
  'timeout-callback'?: () => void;
  'before-interactive-callback'?: () => void;
  'after-interactive-callback'?: () => void;
  theme?: TurnstileTheme;
  size?: 'normal' | 'compact' | 'flexible';
}

interface TurnstileApi {
  render: (container: HTMLElement | string, options: TurnstileRenderOptions) => string;
  execute: (container: HTMLElement | string) => void;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    onloadTurnstileCallback?: () => void;
  }
}

export interface TurnstileCaptchaRef {
  execute: () => Promise<string>;
  reset: () => void;
}

export interface TurnstileCaptchaProps {
  onVerify?: (token: string) => void;
  onExpire?: () => void;
  onError?: (error: unknown) => void;
  onInteractiveChange?: (isInteractive: boolean) => void;
  action?: string;
  appearance?: TurnstileAppearance;
  siteKey?: string;
  theme?: TurnstileTheme;
  className?: string;
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const LOAD_FAILED_MESSAGE =
  'Không thể tải xác thực bảo mật Cloudflare Turnstile. Vui lòng thử lại.';
const IS_TURNSTILE_ENABLED = process.env.NEXT_PUBLIC_TURNSTILE_ENABLED !== 'false';

function ensureTurnstileLoaded(timeoutMs = 15000): Promise<TurnstileApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error(LOAD_FAILED_MESSAGE));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  return new Promise<TurnstileApi>((resolve, reject) => {
    let settled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;

    const cleanup = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      script?.removeEventListener('error', handleScriptError);
    };

    const fail = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      reject(new Error(LOAD_FAILED_MESSAGE));
    };

    const handleScriptError = () => {
      fail();
    };

    if (!script) {
      script = document.createElement('script');
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('error', handleScriptError);

    intervalId = setInterval(() => {
      if (window.turnstile && !settled) {
        settled = true;
        cleanup();
        resolve(window.turnstile);
      }
    }, 50);

    timeoutId = setTimeout(fail, timeoutMs);
  });
}

export const TurnstileCaptcha = forwardRef<TurnstileCaptchaRef, TurnstileCaptchaProps>(
  function TurnstileCaptcha(
    {
      onVerify,
      onExpire,
      onError,
      onInteractiveChange,
      action,
      appearance = 'interaction-only',
      siteKey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY || '0x4AAAAAAGKch0HFuc0GTc7p',
      theme = 'auto',
      className = '',
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const needsResetRef = useRef(false);
    const isMountedRef = useRef(true);
    const pendingRef = useRef<{
      resolve: (token: string) => void;
      reject: (error: Error) => void;
    } | null>(null);

    const [isInteractive, setIsInteractive] = useState(false);
    const [hasTriggered, setHasTriggered] = useState(false);

    const onVerifyRef = useRef(onVerify);
    const onExpireRef = useRef(onExpire);
    const onErrorRef = useRef(onError);
    const onInteractiveChangeRef = useRef(onInteractiveChange);

    useEffect(() => {
      onVerifyRef.current = onVerify;
      onExpireRef.current = onExpire;
      onErrorRef.current = onError;
      onInteractiveChangeRef.current = onInteractiveChange;
    });

    useEffect(() => {
      isMountedRef.current = true;
      return () => {
        isMountedRef.current = false;
        if (pendingRef.current) {
          pendingRef.current.reject(new Error('Phiên xác thực đã bị hủy.'));
          pendingRef.current = null;
        }
      };
    }, []);

    useEffect(() => {
      return () => {
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore removal error
          }
          widgetIdRef.current = null;
        }
        needsResetRef.current = false;
      };
    }, [siteKey, theme, appearance, action]);

    useImperativeHandle(ref, () => ({
      execute: async () => {
        if (!IS_TURNSTILE_ENABLED) {
          return '';
        }

        if (pendingRef.current) {
          pendingRef.current.reject(new Error('Yêu cầu xác thực đã được thay thế.'));
          pendingRef.current = null;
        }

        const turnstile = await ensureTurnstileLoaded();
        if (!isMountedRef.current || !containerRef.current) {
          throw new Error('Phiên xác thực đã bị hủy.');
        }

        const container = containerRef.current;

        const settlePending = (
          handler: (pending: {
            resolve: (token: string) => void;
            reject: (error: Error) => void;
          }) => void,
        ) => {
          const pending = pendingRef.current;
          if (!pending) {
            return;
          }
          pendingRef.current = null;
          handler(pending);
        };

        const setInteractiveState = (interactive: boolean) => {
          if (isMountedRef.current) {
            setIsInteractive(interactive);
          }
          onInteractiveChangeRef.current?.(interactive);
        };

        return new Promise<string>((resolve, reject) => {
          pendingRef.current = { resolve, reject };
          if (isMountedRef.current) {
            setHasTriggered(true);
          }

          try {
            if (!widgetIdRef.current) {
              widgetIdRef.current = turnstile.render(container, {
                sitekey: siteKey,
                action,
                appearance,
                execution: 'execute',
                theme,
                size: 'normal',
                callback: (token: string) => {
                  needsResetRef.current = true;
                  setInteractiveState(false);
                  onVerifyRef.current?.(token);
                  settlePending((pending) => pending.resolve(token));
                },
                'expired-callback': () => {
                  needsResetRef.current = true;
                  setInteractiveState(false);
                  if (isMountedRef.current) {
                    setHasTriggered(false);
                  }
                  onExpireRef.current?.();
                  settlePending((pending) =>
                    pending.reject(new Error('Mã xác thực bảo mật đã hết hạn. Vui lòng thử lại.')),
                  );
                },
                'timeout-callback': () => {
                  needsResetRef.current = true;
                  setInteractiveState(false);
                  if (isMountedRef.current) {
                    setHasTriggered(false);
                  }
                  onExpireRef.current?.();
                  settlePending((pending) =>
                    pending.reject(new Error('Hết thời gian xác thực bảo mật. Vui lòng thử lại.')),
                  );
                },
                'error-callback': (err: unknown) => {
                  needsResetRef.current = true;
                  setInteractiveState(false);
                  if (isMountedRef.current) {
                    setHasTriggered(false);
                  }
                  onErrorRef.current?.(err);
                  settlePending((pending) =>
                    pending.reject(
                      new Error(
                        'Không thể xác thực bảo mật Cloudflare Turnstile. Vui lòng thử lại.',
                      ),
                    ),
                  );
                },
                'before-interactive-callback': () => {
                  setInteractiveState(true);
                },
                'after-interactive-callback': () => {
                  setInteractiveState(false);
                },
              });
            } else if (needsResetRef.current) {
              turnstile.reset(widgetIdRef.current);
              needsResetRef.current = false;
            }

            turnstile.execute(widgetIdRef.current);
          } catch (error) {
            needsResetRef.current = true;
            setInteractiveState(false);
            if (isMountedRef.current) {
              setHasTriggered(false);
            }
            onErrorRef.current?.(error);
            settlePending((pending) =>
              pending.reject(
                new Error(
                  'Không thể khởi tạo xác thực bảo mật Cloudflare Turnstile. Vui lòng thử lại.',
                ),
              ),
            );
          }
        });
      },
      reset: () => {
        if (!IS_TURNSTILE_ENABLED) {
          return;
        }
        needsResetRef.current = false;
        if (isMountedRef.current) {
          setIsInteractive(false);
          setHasTriggered(false);
        }
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch {
            // Ignore reset error
          }
        }
      },
    }));

    if (!IS_TURNSTILE_ENABLED) {
      return null;
    }

    const isExpanded = isInteractive || (hasTriggered && appearance !== 'interaction-only');

    return (
      <div
        className={
          isExpanded
            ? `my-2 flex min-h-[65px] items-center justify-center ${className}`
            : `!mt-0 flex items-center justify-center ${className}`
        }
      >
        <div ref={containerRef} className="cf-turnstile-container" />
      </div>
    );
  },
);

TurnstileCaptcha.displayName = 'TurnstileCaptcha';

'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement | string,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          'error-callback'?: (error: unknown) => void;
          'expired-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
        },
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
    onloadTurnstileCallback?: () => void;
  }
}

export interface TurnstileCaptchaRef {
  reset: () => void;
}

export interface TurnstileCaptchaProps {
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: (error: unknown) => void;
  siteKey?: string;
  theme?: 'light' | 'dark' | 'auto';
  className?: string;
}

export const TurnstileCaptcha = forwardRef<TurnstileCaptchaRef, TurnstileCaptchaProps>(
  function TurnstileCaptcha(
    {
      onVerify,
      onExpire,
      onError,
      siteKey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY || '0x4AAAAAAGKch0HFuc0GTc7p',
      theme = 'auto',
      className = '',
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);

    // Keep stable callback refs to avoid re-triggering render effect on every parent render
    const onVerifyRef = useRef(onVerify);
    const onExpireRef = useRef(onExpire);
    const onErrorRef = useRef(onError);

    useEffect(() => {
      onVerifyRef.current = onVerify;
      onExpireRef.current = onExpire;
      onErrorRef.current = onError;
    });

    useImperativeHandle(ref, () => ({
      reset: () => {
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch {
            // Ignore reset error
          }
        }
      },
    }));

    useEffect(() => {
      // 1. Check if script is already present
      const SCRIPT_ID = 'cf-turnstile-script';
      let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

      if (!script) {
        script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }

      // 2. Poll until window.turnstile is ready
      let intervalId: NodeJS.Timeout | null = null;
      const checkTurnstile = () => {
        if (typeof window !== 'undefined' && window.turnstile) {
          setIsLoaded(true);
          if (intervalId) {
            clearInterval(intervalId);
          }
        }
      };

      if (typeof window !== 'undefined' && window.turnstile) {
        setIsLoaded(true);
      } else {
        intervalId = setInterval(checkTurnstile, 50);
      }

      return () => {
        if (intervalId) {
          clearInterval(intervalId);
        }
      };
    }, []);

    useEffect(() => {
      if (!isLoaded || !containerRef.current || !window.turnstile) {
        return;
      }

      // If already rendered with this container, do not re-render
      if (widgetIdRef.current) {
        return;
      }

      try {
        const widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          size: 'normal',
          callback: (token: string) => {
            onVerifyRef.current?.(token);
          },
          'expired-callback': () => {
            onExpireRef.current?.();
          },
          'error-callback': (err: unknown) => {
            onErrorRef.current?.(err);
          },
        });

        widgetIdRef.current = widgetId;
      } catch (error) {
        onErrorRef.current?.(error);
      }

      return () => {
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore removal error
          }
          widgetIdRef.current = null;
        }
      };
    }, [isLoaded, siteKey, theme]);

    return (
      <div className={`my-2 flex min-h-[65px] items-center justify-center ${className}`}>
        <div ref={containerRef} className="cf-turnstile-container" />
      </div>
    );
  },
);

TurnstileCaptcha.displayName = 'TurnstileCaptcha';

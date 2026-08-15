'use client';

import { useEffect, useRef, useState } from 'react';

export function useViewportActivation<T extends HTMLElement>(rootMargin = '320px 0px') {
  const targetRef = useRef<T>(null);
  const [isActivated, setIsActivated] = useState(false);

  useEffect(() => {
    const target = targetRef.current;

    if (!target || isActivated) {
      return;
    }

    if (!('IntersectionObserver' in window)) {
      setIsActivated(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return;
        }
        setIsActivated(true);
        observer.disconnect();
      },
      { rootMargin },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [isActivated, rootMargin]);

  return { isActivated, targetRef };
}

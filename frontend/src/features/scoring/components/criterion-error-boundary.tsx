'use client';

import { AlertTriangle } from 'lucide-react';
import { Component, type ReactNode } from 'react';

export class CriterionErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error('Criterion form failed', error);
  }
  render() {
    if (this.state.failed) {
      return (
        <div
          role="alert"
          className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-6 text-[#93000a]"
        >
          <AlertTriangle aria-hidden="true" className="size-6" />
          <p className="mt-3 font-semibold">Biểu mẫu tiêu chí đang được bảo trì.</p>
          <p className="mt-1 text-sm">Vui lòng tải lại trang hoặc thử lại sau.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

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
          className="border-danger-soft bg-danger-soft text-danger rounded-xl border p-6"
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

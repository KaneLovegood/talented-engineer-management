"use client";

import { AlertTriangle } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

export class AchievementErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Achievement form rendering failed", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-6 text-[#93000a]"
        >
          <AlertTriangle aria-hidden="true" className="mb-3 size-6" />
          <h2 className="font-semibold">Không thể mở biểu mẫu</h2>
          <p className="mt-1 text-sm">
            Biểu mẫu khai báo đang được bảo trì. Vui lòng thử lại sau.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

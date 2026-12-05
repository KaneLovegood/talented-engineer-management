import { Check } from 'lucide-react';
import type { ComponentType } from 'react';

import type { RbacAction, RbacResource, RbacScope } from '../types/roles.types';

export interface DynamicResourceItem {
  actions: RbacAction[];
  description: string;
  label: string;
  resource: RbacResource;
}

export interface MatrixGroupItem {
  icon: ComponentType<{ className?: string }>;
  id: string;
  label: string;
  resources: DynamicResourceItem[];
}

export const RESOURCE_INFO: Record<string, { label: string; description: string }> = {
  PROGRAM: {
    label: 'Chương trình đào tạo',
    description: 'Chương trình KSTN, khung chương trình và các học phần',
  },
  PROGRAM_CYCLE: {
    label: 'Đợt xét tuyển',
    description: 'Thiết lập đợt xét tuyển, chỉ tiêu, biểu mẫu và thẩm định hồ sơ',
  },
  PROPOSAL: {
    label: 'Phê duyệt',
    description: 'Danh sách tờ trình, lập/gửi trình duyệt và phê duyệt danh sách trúng tuyển',
  },
  CRITERIA: {
    label: 'Tiêu chí đánh giá',
    description: 'Bộ tiêu chí, quy tắc tính điểm và phiên bản tiêu chí',
  },
  COORDINATOR: {
    label: 'Quản lý Người phụ trách',
    description: 'Phân công và quản lý giảng viên phụ trách chương trình KSTN',
  },
  FACULTY: {
    label: 'Quản lý khoa',
    description: 'Danh sách khoa đào tạo và cán bộ giảng viên',
  },
  MAJOR: {
    label: 'Quản lý ngành',
    description: 'Danh sách ngành đào tạo và quản lý chuyên ngành theo khoa',
  },
  STUDENT: {
    label: 'Quản lý sinh viên',
    description: 'Danh sách sinh viên theo khoa/ngành, thêm/sửa/xóa và nhập xuất Excel',
  },
  SYSTEM_CONFIG: {
    label: 'Cấu hình hệ thống',
    description: 'Cấu hình thông tin trường, hệ thống, giao diện và trang hướng dẫn',
  },
  SEO_CONFIG: {
    label: 'Quản lý SEO',
    description: 'Cấu hình SEO metadata, thẻ meta mạng xã hội và công cụ phân tích',
  },
  USER: {
    label: 'Quản lý tài khoản',
    description: 'Thông tin tài khoản, phân quyền phụ trách và trạng thái',
  },
  ROLE: {
    label: 'Vai trò & quyền hạn',
    description: 'Cấu hình vai trò và ma trận quyền hạn hệ thống',
  },
};

export const RESOURCE_MENU_ORDER: Record<string, number> = {
  PROGRAM: 1,
  PROGRAM_CYCLE: 2,
  PROPOSAL: 3,
  CRITERIA: 4,
  COORDINATOR: 5,
  FACULTY: 6,
  MAJOR: 7,
  STUDENT: 8,
  SYSTEM_CONFIG: 9,
  SEO_CONFIG: 10,
  USER: 11,
  ROLE: 12,
};

export const SCOPE_LABELS: Record<RbacScope, { label: string; desc: string }> = {
  ALL: { label: 'Toàn trường', desc: 'Áp dụng trên toàn bộ dữ liệu hệ thống' },
  FACULTY: { label: 'Theo Khoa', desc: 'Chỉ áp dụng trong Khoa của người dùng' },
  MAJOR: { label: 'Theo Ngành', desc: 'Chỉ áp dụng trong Ngành của người dùng' },
  OWN: { label: 'Cá nhân', desc: 'Chỉ áp dụng trên bản ghi do chính người dùng tạo' },
};

export function getRoleScopeBadge(scopeType?: string) {
  if (!scopeType) {
    return null;
  }
  if (scopeType === 'ALL') {
    return {
      label: 'Toàn trường',
      className: 'bg-slate-100 text-slate-800 border-slate-200 font-medium',
    };
  }
  if (scopeType === 'FACULTY') {
    return {
      label: 'Theo Khoa',
      className: 'bg-blue-50 text-blue-900 border-blue-200 font-medium',
    };
  }
  if (scopeType === 'MAJOR' || scopeType === 'PROGRAM') {
    return {
      label: 'Theo Ngành',
      className: 'bg-emerald-50 text-emerald-900 border-emerald-200 font-medium',
    };
  }
  return {
    label: 'Cá nhân',
    className: 'bg-amber-50 text-amber-900 border-amber-200 font-medium',
  };
}

interface MatrixCellProps {
  ariaLabel: string;
  checked: boolean;
  editable: boolean;
  hasAction: boolean;
  onToggle: () => void;
}

export function MatrixCell({ hasAction, checked, editable, onToggle, ariaLabel }: MatrixCellProps) {
  if (!hasAction) {
    return <span className="text-fg-subtle/40 text-xs font-semibold select-none">—</span>;
  }

  if (!editable) {
    return checked ? (
      <span
        title="Có quyền (Chỉ xem)"
        aria-label={`${ariaLabel}: Có quyền`}
        className="bg-accent text-accent-on shadow-3xs inline-flex size-5 items-center justify-center rounded-md"
      >
        <Check className="size-3.5 stroke-[3]" />
      </span>
    ) : (
      <span
        title="Không có quyền (Chỉ xem)"
        aria-label={`${ariaLabel}: Không có quyền`}
        className="border-line bg-surface-2 inline-flex size-5 items-center justify-center rounded-md border opacity-60"
      />
    );
  }

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      aria-label={ariaLabel}
      title={
        checked ? `${ariaLabel}: Đang chọn (nhấp để bỏ)` : `${ariaLabel}: Chưa chọn (nhấp để chọn)`
      }
      className={`shadow-3xs focus-visible:ring-accent inline-flex size-5 cursor-pointer items-center justify-center rounded-md transition-[background-color,border-color,color,box-shadow] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
        checked
          ? 'bg-accent text-accent-on hover:bg-accent-strong'
          : 'border-line bg-surface hover:border-accent hover:bg-accent-soft/20 border-2'
      }`}
    >
      {checked && <Check className="size-3.5 stroke-[3]" />}
    </button>
  );
}

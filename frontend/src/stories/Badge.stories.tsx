import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AlertCircle, CheckCircle2, ShieldCheck, User } from 'lucide-react';

import { Badge } from '@/components/ui/badge';

const meta = {
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    children: {
      control: 'text',
      description: 'Nội dung hiển thị bên trong Badge',
    },
    variant: {
      control: 'select',
      options: ['default', 'secondary', 'destructive', 'outline'],
      description: 'Kiểu biến thể màu sắc',
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Hệ thống',
    variant: 'default',
  },
};

export const SystemRoleBadge: Story = {
  render: (args) => (
    <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
      <ShieldCheck className="size-3" />
      {args.children ?? 'Vai trò hệ thống'}
    </span>
  ),
  args: {
    children: 'Vai trò hệ thống',
  },
};

export const CustomRoleBadge: Story = {
  render: (args) => (
    <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
      <User className="size-3" />
      {args.children ?? 'Vai trò tùy chỉnh'}
    </span>
  ),
  args: {
    children: 'Vai trò tùy chỉnh',
  },
};

export const ActiveStatusBadge: Story = {
  render: (args) => (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="size-3" />
      {args.children ?? 'Đang hoạt động'}
    </span>
  ),
  args: {
    children: 'Đang hoạt động',
  },
};

export const InactiveStatusBadge: Story = {
  render: (args) => (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
      <AlertCircle className="size-3" />
      {args.children ?? 'Vô hiệu hóa'}
    </span>
  ),
  args: {
    children: 'Vô hiệu hóa',
  },
};

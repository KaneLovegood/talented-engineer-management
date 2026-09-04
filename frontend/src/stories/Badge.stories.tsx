import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, User, CheckCircle2, AlertCircle } from 'lucide-react';

const meta = {
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'secondary', 'destructive', 'outline'],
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
  render: () => (
    <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
      <ShieldCheck className="size-3" />
      Vai trò hệ thống
    </span>
  ),
};

export const CustomRoleBadge: Story = {
  render: () => (
    <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
      <User className="size-3" />
      Vai trò tùy chỉnh
    </span>
  ),
};

export const ActiveStatusBadge: Story = {
  render: () => (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="size-3" />
      Đang hoạt động
    </span>
  ),
};

export const InactiveStatusBadge: Story = {
  render: () => (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
      <AlertCircle className="size-3" />
      Vô hiệu hóa
    </span>
  ),
};

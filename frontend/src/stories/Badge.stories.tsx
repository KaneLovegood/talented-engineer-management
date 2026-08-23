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
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
      <ShieldCheck className="size-3" />
      Vai trò hệ thống
    </span>
  ),
};

export const CustomRoleBadge: Story = {
  render: () => (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
      <User className="size-3" />
      Vai trò tùy chỉnh
    </span>
  ),
};

export const ActiveStatusBadge: Story = {
  render: () => (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
      <CheckCircle2 className="size-3" />
      Đang hoạt động
    </span>
  ),
};

export const InactiveStatusBadge: Story = {
  render: () => (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
      <AlertCircle className="size-3" />
      Vô hiệu hóa
    </span>
  ),
};

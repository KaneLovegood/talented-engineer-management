import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Plus, Save, Trash2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

const meta = {
  title: 'UI/Button',
  component: Button,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'],
    },
    size: {
      control: 'select',
      options: ['default', 'sm', 'lg', 'icon'],
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Lưu thay đổi',
    variant: 'default',
  },
};

export const PrimaryAction: Story = {
  render: () => (
    <Button className="gap-2 rounded-xl bg-[#002b6b] text-white shadow-md hover:bg-[#1a428a]">
      <Save className="size-4" />
      <span>Lưu ma trận quyền</span>
    </Button>
  ),
};

export const CreateAction: Story = {
  render: () => (
    <Button className="gap-2 rounded-xl bg-[#0077ff] font-semibold text-white shadow-sm hover:bg-[#0062d2]">
      <Plus className="size-4" />
      <span>Tạo vai trò</span>
    </Button>
  ),
};

export const OutlineWithIcon: Story = {
  render: () => (
    <Button variant="outline" className="gap-2 rounded-xl border-slate-300">
      <ArrowLeft className="size-4" />
      <span>Quay lại</span>
    </Button>
  ),
};

export const Destructive: Story = {
  render: () => (
    <Button variant="destructive" className="gap-2 rounded-xl">
      <Trash2 className="size-4" />
      <span>Xóa dữ liệu</span>
    </Button>
  ),
};

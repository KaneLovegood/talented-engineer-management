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
    <Button className="bg-[#002b6b] hover:bg-[#1a428a] text-white shadow-md gap-2 rounded-xl">
      <Save className="size-4" />
      <span>Lưu ma trận quyền</span>
    </Button>
  ),
};

export const CreateAction: Story = {
  render: () => (
    <Button className="bg-[#0077ff] hover:bg-[#0062d2] text-white shadow-sm font-semibold rounded-xl gap-2">
      <Plus className="size-4" />
      <span>Tạo vai trò</span>
    </Button>
  ),
};

export const OutlineWithIcon: Story = {
  render: () => (
    <Button variant="outline" className="border-slate-300 gap-2 rounded-xl">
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

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

const meta = {
  title: 'UI/Button',
  component: Button,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    children: {
      control: 'text',
      description: 'Nội dung chữ của nút',
    },
    variant: {
      control: 'select',
      options: ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'],
      description: 'Kiểu giao diện / màu sắc của nút',
    },
    size: {
      control: 'select',
      options: ['default', 'sm', 'lg', 'icon'],
      description: 'Kích thước nút',
    },
    disabled: {
      control: 'boolean',
      description: 'Trạng thái vô hiệu hóa',
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Lưu thay đổi',
    variant: 'default',
    size: 'default',
    disabled: false,
  },
};

export const PrimaryKSTN: Story = {
  render: (args) => (
    <Button
      {...args}
      className="gap-2 rounded-xl bg-[#002b6b] text-white shadow-md hover:bg-[#1a428a]"
    >
      <Save className="size-4" />
      <span>{args.children ?? 'Lưu dữ liệu'}</span>
    </Button>
  ),
  args: {
    children: 'Lưu ma trận quyền',
    disabled: false,
  },
};

export const CreateAction: Story = {
  render: (args) => (
    <Button
      {...args}
      className="gap-2 rounded-xl bg-[#0077ff] font-semibold text-white shadow-sm hover:bg-[#0062d2]"
    >
      <Plus className="size-4" />
      <span>{args.children ?? 'Tạo mới'}</span>
    </Button>
  ),
  args: {
    children: 'Tạo vai trò',
    disabled: false,
  },
};

export const OutlineWithIcon: Story = {
  render: (args) => (
    <Button {...args} variant="outline" className="gap-2 rounded-xl border-slate-300">
      <ArrowLeft className="size-4" />
      <span>{args.children ?? 'Quay lại'}</span>
    </Button>
  ),
  args: {
    children: 'Quay lại trang trước',
    disabled: false,
  },
};

export const Destructive: Story = {
  render: (args) => (
    <Button {...args} variant="destructive" className="gap-2 rounded-xl">
      <Trash2 className="size-4" />
      <span>{args.children ?? 'Xóa dữ liệu'}</span>
    </Button>
  ),
  args: {
    children: 'Xóa vĩnh viễn',
    disabled: false,
  },
};

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { FileSearch, Plus, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

const meta = {
  title: 'UI/EmptyState',
  component: EmptyState,
  tags: ['autodocs'],
  argTypes: {
    title: {
      control: 'text',
      description: 'Tiêu đề chính của trạng thái rỗng',
    },
    description: {
      control: 'text',
      description: 'Mô tả chi tiết giải thích cho người dùng',
    },
    variant: {
      control: 'select',
      options: ['default', 'card', 'dashed'],
      description: 'Kiểu hiển thị của container',
    },
    size: {
      control: 'select',
      options: ['sm', 'default', 'lg'],
      description: 'Kích thước của EmptyState',
    },
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: 'Chưa có dữ liệu',
    description: 'Hiện chưa có mục nào được tìm thấy trong hệ thống.',
    variant: 'default',
    size: 'default',
  },
};

export const CardVariant: Story = {
  args: {
    title: 'Không tìm thấy người dùng',
    description: 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc vai trò.',
    variant: 'card',
    size: 'default',
    icon: <Users />,
    action: (
      <Button size="sm" className="gap-1.5 bg-[#002b6b] text-white">
        <Plus className="size-4" />
        <span>Thêm người dùng mới</span>
      </Button>
    ),
  },
};

export const DashedVariant: Story = {
  args: {
    title: 'Chưa có hồ sơ minh chứng',
    description: 'Hồ sơ xét chọn của bạn chưa có tài liệu minh chứng nào đính kèm.',
    variant: 'dashed',
    size: 'lg',
    icon: <FileSearch />,
    action: (
      <Button variant="outline" size="sm">
        <span>Tải lên tài liệu</span>
      </Button>
    ),
  },
};

export const SmallSize: Story = {
  args: {
    title: 'Không có thông báo mới',
    variant: 'default',
    size: 'sm',
  },
};

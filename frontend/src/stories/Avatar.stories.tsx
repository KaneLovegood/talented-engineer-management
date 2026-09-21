import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { UserAvatar } from '@/components/ui/avatar';

const meta = {
  title: 'UI/Avatar',
  component: UserAvatar,
  tags: ['autodocs'],
  argTypes: {
    name: {
      control: 'text',
      description: 'Tên người dùng để hiển thị chữ cái đại diện (initials)',
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Kích thước avatar',
    },
    status: {
      control: 'select',
      options: ['ACTIVE', 'BUSY', 'DISABLED'],
      description: 'Trạng thái hoạt động của người dùng',
    },
    showStatus: {
      control: 'boolean',
      description: 'Bật/tắt chấm hiển thị trạng thái',
    },
    imageUrl: {
      control: 'text',
      description: 'Đường dẫn ảnh đại diện',
    },
  },
} satisfies Meta<typeof UserAvatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    name: 'Nguyễn Văn An',
    size: 'md',
    status: 'ACTIVE',
    showStatus: true,
  },
};

export const Small: Story = {
  args: {
    name: 'Trần Thị Bình',
    size: 'sm',
    status: 'ACTIVE',
    showStatus: true,
  },
};

export const Large: Story = {
  args: {
    name: 'Lê Hoàng Cường',
    size: 'lg',
    status: 'BUSY',
    showStatus: true,
  },
};

export const DisabledUser: Story = {
  args: {
    name: 'Phạm Minh Đức',
    size: 'md',
    status: 'DISABLED',
    showStatus: true,
  },
};

export const WithImage: Story = {
  args: {
    name: 'IUH Admin',
    imageUrl: '/default-avatar.svg',
    size: 'lg',
    status: 'ACTIVE',
    showStatus: true,
  },
};

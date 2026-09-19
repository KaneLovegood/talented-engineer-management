import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Input } from '@/components/ui/input';

const meta = {
  title: 'UI/Input',
  component: Input,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    placeholder: {
      control: 'text',
      description: 'Văn bản gợi ý khi ô nhập trống',
    },
    type: {
      control: 'select',
      options: ['text', 'email', 'password', 'number'],
      description: 'Kiểu dữ liệu nhập',
    },
    disabled: {
      control: 'boolean',
      description: 'Vô hiệu hóa ô nhập',
    },
    error: {
      control: 'boolean',
      description: 'Trạng thái hiển thị lỗi với viền đỏ',
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <Input {...args} />
    </div>
  ),
  args: {
    placeholder: 'Nhập họ và tên...',
    type: 'text',
    disabled: false,
    error: false,
  },
};

export const WithError: Story = {
  render: (args) => (
    <div className="w-80">
      <Input {...args} />
    </div>
  ),
  args: {
    placeholder: 'Nhập địa chỉ email...',
    type: 'email',
    disabled: false,
    error: true,
  },
};

export const Disabled: Story = {
  render: (args) => (
    <div className="w-80">
      <Input {...args} />
    </div>
  ),
  args: {
    placeholder: 'Trường này không được chỉnh sửa',
    type: 'text',
    disabled: true,
    error: false,
  },
};

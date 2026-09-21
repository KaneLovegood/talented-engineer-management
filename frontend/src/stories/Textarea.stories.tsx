import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Textarea } from '@/components/ui/textarea';

const meta = {
  title: 'UI/Textarea',
  component: Textarea,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    placeholder: {
      control: 'text',
      description: 'Văn bản gợi ý trong vùng nhập',
    },
    rows: {
      control: 'number',
      description: 'Số dòng hiển thị mặc định',
    },
    disabled: {
      control: 'boolean',
      description: 'Vô hiệu hóa vùng nhập',
    },
    error: {
      control: 'boolean',
      description: 'Hiển thị viền đỏ báo lỗi',
    },
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-96">
      <Textarea {...args} />
    </div>
  ),
  args: {
    placeholder: 'Nhập mô tả chi tiết hoặc lý do ứng tuyển KSTN...',
    rows: 4,
    disabled: false,
    error: false,
  },
};

export const WithError: Story = {
  render: (args) => (
    <div className="w-96">
      <Textarea {...args} />
    </div>
  ),
  args: {
    placeholder: 'Lý do từ chối hồ sơ...',
    rows: 3,
    disabled: false,
    error: true,
  },
};

export const Disabled: Story = {
  render: (args) => (
    <div className="w-96">
      <Textarea {...args} />
    </div>
  ),
  args: {
    value: 'Nội dung này đã được phê duyệt và khóa chỉnh sửa.',
    rows: 3,
    disabled: true,
    error: false,
  },
};

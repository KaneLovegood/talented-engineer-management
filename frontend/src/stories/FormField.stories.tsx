import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';

const meta = {
  title: 'UI/FormField',
  component: FormField,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    label: {
      control: 'text',
      description: 'Nhãn của trường biểu mẫu',
    },
    required: {
      control: 'boolean',
      description: 'Đánh dấu trường bắt buộc có dấu hoa thị đỏ',
    },
    explanation: {
      control: 'text',
      description: 'Đoạn giải thích hiển thị trong tooltip',
    },
    helper: {
      control: 'text',
      description: 'Dòng mô tả hướng dẫn phía dưới trường nhập',
    },
    error: {
      control: 'text',
      description: 'Thông báo lỗi phía dưới trường nhập',
    },
  },
  args: {
    children: null,
  },
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <FormField {...args}>
        <Input placeholder="Ví dụ: Công nghệ thông tin" error={Boolean(args.error)} />
      </FormField>
    </div>
  ),
  args: {
    label: 'Tên chuyên ngành',
    required: true,
    explanation: 'Tên chuyên ngành thuộc khoa quản lý trực tiếp theo chương trình KSTN',
    helper: 'Nhập đầy đủ tên tiếng Việt có dấu',
    error: '',
  },
};

export const WithError: Story = {
  render: (args) => (
    <div className="w-80">
      <FormField {...args}>
        <Input placeholder="email@iuh.edu.vn" error={Boolean(args.error)} />
      </FormField>
    </div>
  ),
  args: {
    label: 'Email trường IUH',
    required: true,
    explanation: 'Sử dụng email định danh do nhà trường cấp (@iuh.edu.vn)',
    helper: '',
    error: 'Địa chỉ email không đúng định dạng IUH',
  },
};

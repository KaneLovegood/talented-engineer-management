import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Search } from 'lucide-react';

import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';

const meta = {
  title: 'UI/InputGroup',
  component: InputGroup,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    error: {
      control: 'boolean',
      description: 'Trạng thái lỗi với viền đỏ',
    },
    disabled: {
      control: 'boolean',
      description: 'Khóa không cho nhập',
    },
  },
} satisfies Meta<typeof InputGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithPrefix: Story = {
  render: (args) => (
    <div className="w-80">
      <InputGroup {...args}>
        <InputAddon position="prefix">KSTN-</InputAddon>
        <InputGroupInput placeholder="Mã chương trình (vd: 2026-CNTT)" />
      </InputGroup>
    </div>
  ),
  args: {
    error: false,
    disabled: false,
  },
};

export const WithSuffix: Story = {
  render: (args) => (
    <div className="w-80">
      <InputGroup {...args}>
        <InputGroupInput placeholder="Mã sinh viên" />
        <InputAddon position="suffix">@iuh.edu.vn</InputAddon>
      </InputGroup>
    </div>
  ),
  args: {
    error: false,
    disabled: false,
  },
};

export const WithSearchIcon: Story = {
  render: (args) => (
    <div className="w-80">
      <InputGroup {...args}>
        <span className="grid size-10 place-items-center text-slate-400">
          <Search className="size-4" />
        </span>
        <InputGroupInput placeholder="Tìm kiếm theo họ tên hoặc MSSV..." className="pl-0" />
      </InputGroup>
    </div>
  ),
  args: {
    error: false,
    disabled: false,
  },
};

export const WithError: Story = {
  render: (args) => (
    <div className="w-80">
      <InputGroup {...args}>
        <InputAddon position="prefix">https://</InputAddon>
        <InputGroupInput placeholder="Liên kết hồ sơ minh chứng" />
      </InputGroup>
    </div>
  ),
  args: {
    error: true,
    disabled: false,
  },
};

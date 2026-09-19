import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Select } from '@/components/ui/select';

const meta = {
  title: 'UI/Select',
  component: Select,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    disabled: {
      control: 'boolean',
      description: 'Khóa chọn',
    },
    error: {
      control: 'boolean',
      description: 'Hiển thị viền đỏ báo lỗi',
    },
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <Select {...args} defaultValue="2026">
        <option value="2026">Năm học 2025 - 2026</option>
        <option value="2025">Năm học 2024 - 2025</option>
        <option value="2024">Năm học 2023 - 2024</option>
      </Select>
    </div>
  ),
  args: {
    disabled: false,
    error: false,
  },
};

export const WithError: Story = {
  render: (args) => (
    <div className="w-80">
      <Select {...args} defaultValue="">
        <option value="" disabled>
          -- Chọn đợt tuyển sinh --
        </option>
        <option value="round-1">Đợt 1 - Học kỳ 1</option>
        <option value="round-2">Đợt 2 - Học kỳ 2</option>
      </Select>
    </div>
  ),
  args: {
    disabled: false,
    error: true,
  },
};

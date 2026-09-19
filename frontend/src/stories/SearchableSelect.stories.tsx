import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';

import {
  SearchableSelect,
  type SearchableSelectOption,
  type SearchableSelectProps,
} from '@/components/ui/searchable-select';

const SAMPLE_FACULTIES: SearchableSelectOption[] = [
  { value: 'CNTT', label: 'Khoa Công nghệ Thông tin', sublabel: 'Mã: FIT' },
  { value: 'DTVT', label: 'Khoa Điện tử - Viễn thông', sublabel: 'Mã: FET' },
  { value: 'CK', label: 'Khoa Cơ khí', sublabel: 'Mã: FME' },
  { value: 'QTKD', label: 'Khoa Quản trị Kinh doanh', sublabel: 'Mã: FBA' },
  { value: 'NN', label: 'Khoa Ngoại ngữ', sublabel: 'Mã: SFL' },
];

function SearchableSelectInteractive(props: SearchableSelectProps) {
  const [value, setValue] = useState(props.value);

  return (
    <div className="w-80">
      <SearchableSelect
        {...props}
        value={value}
        onChange={(val) => {
          setValue(val);
          props.onChange?.(val);
        }}
      />
      <div className="mt-2 text-xs text-slate-500">
        Đã chọn:{' '}
        <code className="font-mono font-bold text-[#002b6b]">{value || '(chưa chọn)'}</code>
      </div>
    </div>
  );
}

const meta = {
  title: 'UI/SearchableSelect',
  component: SearchableSelect,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    placeholder: {
      control: 'text',
      description: 'Placeholder hiển thị khi chưa chọn mục nào',
    },
    searchPlaceholder: {
      control: 'text',
      description: 'Placeholder trong ô tìm kiếm lọc danh sách',
    },
    disabled: {
      control: 'boolean',
      description: 'Vô hiệu hóa bộ chọn',
    },
    error: {
      control: 'boolean',
      description: 'Hiển thị viền đỏ báo lỗi',
    },
  },
} satisfies Meta<typeof SearchableSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <SearchableSelectInteractive {...args} />,
  args: {
    options: SAMPLE_FACULTIES,
    value: '',
    placeholder: 'Chọn khoa trực thuộc...',
    searchPlaceholder: 'Tìm kiếm khoa...',
    disabled: false,
    error: false,
    onChange: () => {},
  },
};

export const Preselected: Story = {
  render: (args) => <SearchableSelectInteractive {...args} />,
  args: {
    options: SAMPLE_FACULTIES,
    value: 'CNTT',
    placeholder: 'Chọn khoa trực thuộc...',
    searchPlaceholder: 'Tìm kiếm khoa...',
    disabled: false,
    error: false,
    onChange: () => {},
  },
};

export const WithError: Story = {
  render: (args) => <SearchableSelectInteractive {...args} />,
  args: {
    options: SAMPLE_FACULTIES,
    value: '',
    placeholder: 'Vui lòng chọn khoa...',
    searchPlaceholder: 'Tìm kiếm...',
    disabled: false,
    error: true,
    onChange: () => {},
  },
};

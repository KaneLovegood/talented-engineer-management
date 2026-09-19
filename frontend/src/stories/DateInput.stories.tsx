import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';

import { DateInput, type DateInputProps } from '@/components/ui/date-input';

function DateInputInteractive(props: DateInputProps) {
  const [value, setValue] = useState(props.value ?? '');
  return (
    <div className="w-72">
      <DateInput
        {...props}
        value={value}
        onChange={(val) => {
          setValue(val);
          props.onChange?.(val);
        }}
      />
      <p className="mt-2 text-xs text-slate-500">
        Giá trị ISO hiện tại:{' '}
        <code className="font-mono font-bold text-[#002b6b]">{value || '(trống)'}</code>
      </p>
    </div>
  );
}

const meta = {
  title: 'UI/DateInput',
  component: DateInput,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    value: {
      control: 'text',
      description: 'Giá trị ngày tháng dạng ISO (YYYY-MM-DD) hoặc DD/MM/YYYY',
    },
    placeholder: {
      control: 'text',
      description: 'Placeholder hiển thị khi chưa có giá trị',
    },
    disabled: {
      control: 'boolean',
      description: 'Khóa trường nhập',
    },
    error: {
      control: 'boolean',
      description: 'Hiển thị viền đỏ báo lỗi',
    },
  },
} satisfies Meta<typeof DateInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <DateInputInteractive {...args} />,
  args: {
    value: '2004-05-15',
    placeholder: 'dd/mm/yyyy',
    disabled: false,
    error: false,
  },
};

export const Empty: Story = {
  render: (args) => <DateInputInteractive {...args} />,
  args: {
    value: '',
    placeholder: 'dd/mm/yyyy',
    disabled: false,
    error: false,
  },
};

export const WithError: Story = {
  render: (args) => <DateInputInteractive {...args} />,
  args: {
    value: '2004-05-15',
    placeholder: 'dd/mm/yyyy',
    disabled: false,
    error: true,
  },
};

export const Disabled: Story = {
  render: (args) => <DateInputInteractive {...args} />,
  args: {
    value: '2004-05-15',
    placeholder: 'dd/mm/yyyy',
    disabled: true,
    error: false,
  },
};

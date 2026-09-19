import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';

import { SelectionCard, type SelectionCardProps } from '@/components/ui/selection-card';

function SelectionCardInteractive(props: SelectionCardProps) {
  const [checked, setChecked] = useState(Boolean(props.checked));

  return (
    <div className="w-96">
      <SelectionCard
        {...props}
        checked={checked}
        onCheckedChange={(val) => {
          setChecked(val);
          props.onCheckedChange?.(val);
        }}
      />
    </div>
  );
}

const meta = {
  title: 'UI/SelectionCard',
  component: SelectionCard,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    type: {
      control: 'select',
      options: ['checkbox', 'radio'],
      description: 'Kiểu chọn lựa chọn (checkbox nhiều mục hoặc radio đơn mục)',
    },
    checked: {
      control: 'boolean',
      description: 'Trạng thái được chọn',
    },
    disabled: {
      control: 'boolean',
      description: 'Vô hiệu hóa card lựa chọn',
    },
  },
} satisfies Meta<typeof SelectionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CheckboxCard: Story = {
  render: (args) => <SelectionCardInteractive {...args} />,
  args: {
    type: 'checkbox',
    checked: true,
    title: 'Học bổng khuyến khích tài năng',
    description: 'Ứng viên được xem xét cấp học bổng tài năng toàn phần cho kỳ học đầu tiên.',
    badge: (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
        Khả dụng
      </span>
    ),
    disabled: false,
  },
};

export const RadioCard: Story = {
  render: (args) => <SelectionCardInteractive {...args} />,
  args: {
    type: 'radio',
    checked: false,
    title: 'Phương thức 1: Xét tuyển theo điểm thi ĐGNL ĐHQG',
    description: 'Áp dụng cho thí sinh đạt từ 850 điểm trở lên trong kỳ thi đánh giá năng lực.',
    badge: (
      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
        Phương thức chính
      </span>
    ),
    disabled: false,
  },
};

export const DisabledCard: Story = {
  render: (args) => <SelectionCardInteractive {...args} />,
  args: {
    type: 'checkbox',
    checked: false,
    title: 'Chương trình hợp tác trao đổi quốc tế',
    description: 'Hiện chưa mở cổng tiếp nhận cho đợt tuyển sinh này.',
    badge: (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
        Đã đóng
      </span>
    ),
    disabled: true,
  },
};

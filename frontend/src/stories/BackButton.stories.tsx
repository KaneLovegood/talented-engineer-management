import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { BackButton } from '@/components/ui/back-button';

const meta = {
  title: 'UI/BackButton',
  component: BackButton,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    title: {
      control: 'text',
      description: 'Tooltip và nhãn aria của nút quay lại',
    },
    fallbackUrl: {
      control: 'text',
      description: 'Đường dẫn fallback khi không có lịch sử trình duyệt',
    },
  },
} satisfies Meta<typeof BackButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: 'Quay lại',
    fallbackUrl: '/dashboard',
    onClick: () => {
      alert('Nút quay lại được nhấn');
    },
  },
};

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AccessDeniedView } from '@/components/layout/access-denied';

const meta = {
  title: 'Layout/AccessDeniedView',
  component: AccessDeniedView,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof AccessDeniedView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: 'Bạn không có quyền truy cập',
    backHref: '/dashboard',
    backLabel: 'Quay lại trang chủ',
  },
};

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { notification } from '@/lib/notification';

function NotificationDemo() {
  return (
    <div className="flex flex-wrap gap-3 p-8">
      <Toaster position="top-right" />
      <Button
        className="bg-emerald-600 text-white hover:bg-emerald-700"
        onClick={() =>
          notification.success('Thành công', { description: 'Dữ liệu đã được lưu trữ an toàn.' })
        }
      >
        Thông báo Thành công
      </Button>

      <Button
        className="bg-rose-600 text-white hover:bg-rose-700"
        onClick={() =>
          notification.error('Lỗi hệ thống', { description: 'Không thể kết nối đến máy chủ IUH.' })
        }
      >
        Thông báo Thất bại
      </Button>

      <Button
        className="bg-amber-600 text-white hover:bg-amber-700"
        onClick={() =>
          notification.warning('Cảnh báo', { description: 'Thời hạn nộp hồ sơ sắp kết thúc.' })
        }
      >
        Thông báo Cảnh báo
      </Button>

      <Button
        className="bg-accent hover:bg-accent-strong text-white"
        onClick={() =>
          notification.info('Thông tin', {
            description: 'Đang đồng bộ hóa dữ liệu từ phòng Đào tạo.',
          })
        }
      >
        Thông báo Thông tin
      </Button>
    </div>
  );
}

const meta = {
  title: 'UI/SonnerToast',
  component: Toaster,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InteractiveToasts: Story = {
  render: () => <NotificationDemo />,
};

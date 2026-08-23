import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';

const meta: Meta<typeof ConfirmationModal> = {
  title: 'UI/ConfirmationModal',
  component: ConfirmationModal,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ConfirmationModal>;

export const Danger: Story = {
  args: {
    isOpen: true,
    variant: 'danger',
    title: 'Xác nhận xóa bản ghi',
    description: 'Bạn có chắc chắn muốn xóa mục này? Thao tác này không thể hoàn tác.',
    confirmText: 'Xóa vĩnh viễn',
    cancelText: 'Hủy bỏ',
    onClose: () => {},
    onConfirm: () => {},
  },
};

export const Info: Story = {
  args: {
    isOpen: true,
    variant: 'info',
    title: 'Cập nhật phiên bản tiêu chí',
    description: 'Phiên bản mới sẽ được lưu dưới dạng bản nháp trước khi ban hành.',
    confirmText: 'Tiếp tục',
    cancelText: 'Đóng',
    onClose: () => {},
    onConfirm: () => {},
  },
};

export const Warning: Story = {
  args: {
    isOpen: true,
    variant: 'warning',
    title: 'Cảnh báo hiệu lực',
    description: 'Việc thay đổi trạng thái sẽ ảnh hưởng đến các hồ sơ đang trong đợt xét chọn.',
    confirmText: 'Đồng ý',
    cancelText: 'Hủy',
    onClose: () => {},
    onConfirm: () => {},
  },
};

export const Success: Story = {
  args: {
    isOpen: true,
    variant: 'success',
    title: 'Ban hành thành công',
    description: 'Bộ tiêu chí đánh giá KSTN đã được ban hành chính thức cho toàn ngành.',
    confirmText: 'Hoàn tất',
    showCancel: false,
    onClose: () => {},
    onConfirm: () => {},
  },
};

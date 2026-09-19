import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';

import { Pagination, type PaginationProps } from '@/components/ui/pagination';

function PaginationInteractive(props: PaginationProps) {
  const [page, setPage] = useState(props.page);

  return (
    <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <Pagination
        {...props}
        page={page}
        onPageChange={(newPage) => {
          setPage(newPage);
          props.onPageChange?.(newPage);
        }}
      />
      <div className="mt-3 border-t border-slate-100 pt-2 text-center text-xs text-slate-400">
        Trang hiện tại trong component: <strong className="text-slate-800">{page}</strong> /{' '}
        {props.totalPages}
      </div>
    </div>
  );
}

const meta = {
  title: 'UI/Pagination',
  component: Pagination,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    page: {
      control: 'number',
      description: 'Số trang hiện tại (1-based)',
    },
    totalPages: {
      control: 'number',
      description: 'Tổng số trang',
    },
    totalItems: {
      control: 'number',
      description: 'Tổng số mục (bản ghi)',
    },
    itemLabel: {
      control: 'text',
      description: 'Nhãn loại bản ghi (ví dụ: người dùng, sinh viên, tiêu chí)',
    },
    variant: {
      control: 'select',
      options: ['default', 'compact', 'bordered'],
      description: 'Kiểu hiển thị của thanh phân trang',
    },
    size: {
      control: 'select',
      options: ['sm', 'default', 'lg'],
      description: 'Kích thước các nút chuyển trang',
    },
    showFirstLast: {
      control: 'boolean',
      description: 'Hiển thị nút nhảy về trang đầu / trang cuối',
    },
    disabled: {
      control: 'boolean',
      description: 'Vô hiệu hóa toàn bộ điều hướng',
    },
  },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <PaginationInteractive {...args} />,
  args: {
    page: 1,
    totalPages: 8,
    totalItems: 154,
    itemLabel: 'người dùng',
    variant: 'default',
    size: 'default',
    showFirstLast: false,
    disabled: false,
    onPageChange: () => {},
  },
};

export const WithFirstLastButtons: Story = {
  render: (args) => <PaginationInteractive {...args} />,
  args: {
    page: 4,
    totalPages: 12,
    totalItems: 235,
    itemLabel: 'hồ sơ ứng tuyển',
    variant: 'bordered',
    size: 'default',
    showFirstLast: true,
    disabled: false,
    onPageChange: () => {},
  },
};

export const Compact: Story = {
  render: (args) => <PaginationInteractive {...args} />,
  args: {
    page: 2,
    totalPages: 5,
    variant: 'compact',
    size: 'sm',
    showFirstLast: false,
    disabled: false,
    onPageChange: () => {},
  },
};

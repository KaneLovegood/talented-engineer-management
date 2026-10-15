import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import {
  CardGridSkeleton,
  CycleApplicationsSkeleton,
  DetailSkeleton,
  DocumentSkeleton,
  FormSkeleton,
  ListSkeleton,
  Skeleton,
  TableSkeleton,
} from '@/components/ui/skeleton';

const meta = {
  title: 'UI/Skeleton',
  component: Skeleton,
  tags: ['autodocs'],
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div className="flex w-80 flex-col gap-3">
      <Skeleton className="h-6 w-3/4 rounded-lg" />
      <Skeleton className="h-4 w-full rounded-md" />
      <Skeleton className="h-4 w-5/6 rounded-md" />
    </div>
  ),
};

export const CardGrid: Story = {
  render: () => <CardGridSkeleton count={3} label="Đang tải danh sách chương trình..." />,
};

export const Table: Story = {
  render: () => <TableSkeleton rows={4} label="Đang tải danh sách người dùng..." />,
};

export const List: Story = {
  render: () => <ListSkeleton count={4} label="Đang tải danh sách thành viên..." />,
};

export const Document: Story = {
  render: () => <DocumentSkeleton label="Đang tải đơn đăng ký..." />,
};

export const Form: Story = {
  render: () => <FormSkeleton label="Đang tải biểu mẫu..." />,
};

export const Detail: Story = {
  render: () => <DetailSkeleton label="Đang tải chi tiết..." />,
};

export const CycleApplications: Story = {
  render: () => <CycleApplicationsSkeleton label="Đang tải danh sách hồ sơ ứng tuyển..." />,
};

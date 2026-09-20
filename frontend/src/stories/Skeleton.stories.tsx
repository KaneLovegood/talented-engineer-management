import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { CardGridSkeleton, Skeleton, TableSkeleton } from '@/components/ui/skeleton';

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

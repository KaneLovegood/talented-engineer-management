import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { DashboardHeader } from '@/components/layout/header';
import { SidebarProvider } from '@/components/layout/sidebar-context';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const meta = {
  title: 'Layout/DashboardHeader',
  component: DashboardHeader,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story: () => ReactNode) => (
      <QueryClientProvider client={queryClient}>
        <SidebarProvider>
          <div className="bg-bg relative min-h-[160px]">
            <Story />
          </div>
        </SidebarProvider>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof DashboardHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Administrator: Story = {
  args: {
    userName: 'Quản trị hệ thống',
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
    avatarUrl: '/dashboard/admin-avatar.png',
  },
};

export const MajorHead: Story = {
  args: {
    userName: 'TS. Nguyễn Văn A',
    roleCodes: ['MAJOR_HEAD'],
    avatarUrl: null,
  },
};

export const Student: Story = {
  args: {
    userName: 'Lê Thị Thu Thảo',
    roleCodes: ['STUDENT'],
    avatarUrl: null,
  },
};

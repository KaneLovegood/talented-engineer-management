import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import type { ReactNode } from 'react';

import { DashboardSidebar } from '@/components/layout/sidebar';
import { SidebarProvider } from '@/components/layout/sidebar-context';

const meta = {
  title: 'Layout/DashboardSidebar',
  component: DashboardSidebar,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story: () => ReactNode) => (
      <SidebarProvider>
        <div className="relative min-h-[700px] bg-[#f7f9fc]">
          <Story />
        </div>
      </SidebarProvider>
    ),
  ],
} satisfies Meta<typeof DashboardSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AdministratorExpanded: Story = {
  args: {
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
    permissions: [
      'PROGRAM_READ',
      'CRITERIA_READ',
      'COORDINATOR_READ',
      'APPLICATION_READ',
      'ACHIEVEMENT_READ',
      'USER_READ',
      'ROLE_READ',
    ],
    isLoggingOut: false,
  },
};

export const MajorHeadRole: Story = {
  args: {
    roleCodes: ['MAJOR_HEAD'],
    permissions: [
      'PROGRAM_READ',
      'CRITERIA_READ',
      'COORDINATOR_READ',
      'APPLICATION_READ',
    ],
    isLoggingOut: false,
  },
};

export const StudentRole: Story = {
  args: {
    roleCodes: ['STUDENT'],
    permissions: ['ACHIEVEMENT_READ', 'APPLICATION_READ', 'PROGRAM_READ', 'CRITERIA_READ'],
    isLoggingOut: false,
  },
};

export const AcademicAffairsRole: Story = {
  args: {
    roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
    permissions: ['PROGRAM_READ', 'CRITERIA_READ', 'APPLICATION_READ'],
    isLoggingOut: false,
  },
};

export const ProgramCoordinatorRole: Story = {
  args: {
    roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    permissions: ['PROGRAM_READ', 'CRITERIA_READ', 'APPLICATION_READ'],
    isLoggingOut: false,
  },
};

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { GraduationCap, Megaphone, UsersRound, ClipboardClock } from 'lucide-react';

interface MetricCardProps {
  icon: typeof GraduationCap;
  iconClassName: string;
  label: string;
  value: string;
  valueClassName: string;
}

function MetricCard({
  icon: Icon,
  iconClassName,
  label,
  value,
  valueClassName,
}: MetricCardProps) {
  return (
    <article className="rounded-xl border border-[#c4c6d2]/30 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] flex min-h-[116px] items-center justify-between max-w-sm">
      <div className="min-w-0">
        <p className="max-w-[185px] text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#434651] uppercase">
          {label}
        </p>
        <p
          className={`mt-1 font-[family-name:var(--font-hanken)] text-[32px] leading-10 font-bold tracking-[-0.02em] ${valueClassName}`}
        >
          {value}
        </p>
      </div>
      <span className={`grid size-12 shrink-0 place-items-center rounded-full ${iconClassName}`}>
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.2} />
      </span>
    </article>
  );
}

const meta = {
  title: 'Dashboard/MetricCard',
  component: MetricCard,
  tags: ['autodocs'],
} satisfies Meta<typeof MetricCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ActivePrograms: Story = {
  args: {
    label: 'Chương trình đang hoạt động',
    value: '4',
    icon: GraduationCap,
    iconClassName: 'bg-[#d9e2ff] text-[#002b6b]',
    valueClassName: 'text-[#002b6b]',
  },
};

export const OpenAdmissions: Story = {
  args: {
    label: 'Đợt tuyển sinh đang mở',
    value: '2',
    icon: Megaphone,
    iconClassName: 'bg-[#edf7f8] text-[#4d6265]',
    valueClassName: 'text-[#4d6265]',
  },
};

export const ReceivedApplications: Story = {
  args: {
    label: 'Tổng hồ sơ đã nhận',
    value: '185',
    icon: UsersRound,
    iconClassName: 'bg-[#ffdad6] text-[#93000a]',
    valueClassName: 'text-[#93000a]',
  },
};

export const PendingApprovals: Story = {
  args: {
    label: 'Hồ sơ chờ phê duyệt',
    value: '12',
    icon: ClipboardClock,
    iconClassName: 'bg-[#fff0cb] text-[#7a5900]',
    valueClassName: 'text-[#7a5900]',
  },
};

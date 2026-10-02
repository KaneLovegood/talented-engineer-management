import type { Metadata } from 'next';

import { StudentMyClassMembersView } from '@/features/programs/components/student-my-class-members-view';

export const metadata: Metadata = {
  description: 'Xem danh sách bạn cùng lớp KSTN của bạn.',
  title: 'Bạn cùng lớp | IUH KSTN',
};

export default function StudentMyClassMembersPage() {
  return <StudentMyClassMembersView />;
}

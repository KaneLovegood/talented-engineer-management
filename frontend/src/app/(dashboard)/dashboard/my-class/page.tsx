import type { Metadata } from 'next';

import { StudentMyClassView } from '@/features/programs/components/student-my-class-view';

export const metadata: Metadata = {
  description: 'Xem thông tin lớp học và hồ sơ sinh viên KSTN.',
  title: 'Lớp của tôi | IUH KSTN',
};

export default function StudentMyClassPage() {
  return <StudentMyClassView />;
}


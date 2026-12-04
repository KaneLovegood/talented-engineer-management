import type { Metadata } from 'next';

import { ClassStudentProfileView } from '@/features/programs/components/student-profile/class-student-profile-view';

export const metadata: Metadata = {
  description: 'Thông tin sinh viên, tiêu chí và đơn xét tuyển trong lớp Kỹ sư tài năng.',
  title: 'Hồ sơ sinh viên | IUH KSTN',
};

export default function ClassStudentProfilePage() {
  return <ClassStudentProfileView />;
}

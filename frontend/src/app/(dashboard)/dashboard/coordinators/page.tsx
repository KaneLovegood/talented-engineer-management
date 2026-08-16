import type { Metadata } from 'next';

import { CoordinatorDelegationView } from '@/features/users/components/coordinator-delegation-view';

export const metadata: Metadata = {
  title: 'Người phụ trách ngành | KSTN IUH',
  description: 'Quản lý và phân quyền chương trình, tiêu chí cho Người phụ trách KSTN',
};

export default function CoordinatorsPage() {
  return <CoordinatorDelegationView />;
}

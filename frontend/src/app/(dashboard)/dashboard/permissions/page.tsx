import type { Metadata } from 'next';

import { PermissionMatrixView } from '@/features/roles/components/permission-matrix-view';

export const metadata: Metadata = {
  description: 'Cấu hình vai trò và ma trận quyền hạn cho các nhóm người dùng trong hệ thống KSTN',
  title: 'Cấu hình vai trò | KSTN IUH',
};

export default function PermissionsPage() {
  return <PermissionMatrixView />;
}

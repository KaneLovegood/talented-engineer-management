'use client';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';

import type { User } from '../types/users.types';
import { UserPermissionOverridesDialog } from './user-permission-overrides-dialog';

interface EditUserConfirmModalsProps {
  isPermissionEditorOpen: boolean;
  isResetLoading: boolean;
  isUpdateLoading: boolean;
  onCloseDisableConfirm: () => void;
  onCloseEnableConfirm: () => void;
  onClosePermissionEditor: () => void;
  onCloseResetPasswordConfirm: () => void;
  onConfirmDisable: () => void;
  onConfirmEnable: () => void;
  onConfirmResetPassword: () => void;
  showDisableConfirm: boolean;
  showEnableConfirm: boolean;
  showResetPasswordConfirm: boolean;
  user: User;
}

export function EditUserConfirmModals({
  isPermissionEditorOpen,
  isResetLoading,
  isUpdateLoading,
  onCloseDisableConfirm,
  onCloseEnableConfirm,
  onClosePermissionEditor,
  onCloseResetPasswordConfirm,
  onConfirmDisable,
  onConfirmEnable,
  onConfirmResetPassword,
  showDisableConfirm,
  showEnableConfirm,
  showResetPasswordConfirm,
  user,
}: EditUserConfirmModalsProps) {
  return (
    <>
      <ConfirmationModal
        isOpen={showResetPasswordConfirm}
        onClose={onCloseResetPasswordConfirm}
        onConfirm={onConfirmResetPassword}
        isLoading={isResetLoading}
        title="Xác nhận cấp lại mật khẩu"
        description="Bạn muốn cấp lại mật khẩu cho tài khoản này?"
        confirmText="Xác nhận"
        cancelText="Hủy"
        variant="warning"
      />

      <ConfirmationModal
        isOpen={showDisableConfirm}
        onClose={onCloseDisableConfirm}
        onConfirm={onConfirmDisable}
        isLoading={isUpdateLoading}
        title="Khóa tài khoản người dùng"
        description="Bạn có chắc chắn muốn khóa tài khoản này?"
        confirmText="Xác nhận khóa"
        cancelText="Hủy"
        variant="danger"
      />

      <ConfirmationModal
        isOpen={showEnableConfirm}
        onClose={onCloseEnableConfirm}
        onConfirm={onConfirmEnable}
        isLoading={isUpdateLoading}
        title="Mở khóa tài khoản người dùng"
        description={`Bạn có chắc chắn muốn mở khóa tài khoản "${user.name}" (${user.institutionalCode})?`}
        note="Người dùng sẽ có thể đăng nhập lại vào hệ thống và email thông báo sẽ được gửi cho người dùng."
        confirmText="Xác nhận mở khóa"
        cancelText="Hủy"
        variant="success"
      />

      {isPermissionEditorOpen ? (
        <UserPermissionOverridesDialog user={user} onClose={onClosePermissionEditor} />
      ) : null}
    </>
  );
}

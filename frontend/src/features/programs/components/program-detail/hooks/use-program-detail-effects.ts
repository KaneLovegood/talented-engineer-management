'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

// Deep-link (?edit=1 / ?delete=1) + khởi tạo form, tách từ program-detail-view.tsx.
export function useProgramDetailEffects({
  canDeleteProgram,
  canEditProgram,
  initFormStates,
  isDeleteModalOpen,
  isEditing,
  program,
  setDeleteAdminReason,
  setDeleteError,
  setDeletePassword,
  setIsDeleteModalOpen,
  setIsEditing,
}: {
  canDeleteProgram: boolean;
  canEditProgram: boolean;
  initFormStates: () => void;
  isDeleteModalOpen: boolean;
  isEditing: boolean;
  program: any;
  setDeleteAdminReason: (value: string) => void;
  setDeleteError: (value: string | null) => void;
  setDeletePassword: (value: string) => void;
  setIsDeleteModalOpen: (value: boolean) => void;
  setIsEditing: (value: boolean) => void;
}) {
  const router = useRouter();

  useEffect(() => {
    if (program && !isEditing) {
      initFormStates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, isEditing]);

  // Deep-link intents from the programs list row menu (?edit=1 / ?delete=1).
  const searchParams = useSearchParams();
  useEffect(() => {
    if (program && searchParams.get('edit') === '1' && canEditProgram && !isEditing) {
      initFormStates();
      setIsEditing(true);
      router.replace(`/dashboard/programs/${program.id}?mode=edit`, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, canEditProgram, searchParams]);
  useEffect(() => {
    if (
      program &&
      searchParams.get('delete') === '1' &&
      canDeleteProgram &&
      program.status !== 'ACTIVE' &&
      !isDeleteModalOpen
    ) {
      setDeletePassword('');
      setDeleteAdminReason('');
      setDeleteError(null);
      setIsDeleteModalOpen(true);
      router.replace(`/dashboard/programs/${program.id}`, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, canDeleteProgram, searchParams]);
}

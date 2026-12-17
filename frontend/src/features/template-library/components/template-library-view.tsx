'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { cn } from '@/lib/utils';

import { TemplateBuilderView } from './template-builder-view';
import { TemplateDialog } from './template-dialog';
import {
  TemplateLibraryDetailModal,
  TemplateLibraryFilterCard,
  TemplateLibraryPageHeader,
  TemplateLibraryTable,
  useTemplateLibraryView,
} from './template-library-view/index';
import { TemplateTypePicker } from './template-type-picker';

export function TemplateLibraryView() {
  const router = useRouter();
  const vm = useTemplateLibraryView();

  useEffect(() => {
    if (vm.editId) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [vm.editId]);

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (vm.editId) {
    return <TemplateBuilderView />;
  }

  const showPagination =
    !(vm.isLoading && vm.templates.length === 0) && vm.templates.length > 0 && vm.totalCount > 0;

  return (
    <main
      className={cn(
        'bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)',
        showPagination ? 'pb-0' : 'pb-4 sm:pb-6 lg:pb-6',
      )}
    >
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <div className="shrink-0">
          <TemplateLibraryFilterCard
            vm={vm}
            actions={
              <TemplateLibraryPageHeader
                canCreateTemplate={vm.canManageLibrary}
                onCreate={vm.openCreate}
                onViewModeChange={vm.setViewMode}
                viewMode={vm.viewMode}
              />
            }
          />
        </div>

        {vm.error && (
          <DismissibleNotice
            role="alert"
            className="border-danger/30 bg-danger/10 text-danger flex shrink-0 items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
          >
            <span>{vm.error}</span>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={() => void vm.templatesQuery.refetch()}
            >
              Thử lại
            </Button>
          </DismissibleNotice>
        )}

        <TemplateLibraryTable vm={vm} />
      </div>

      {showPagination && (
        <PinnedPaginationFooter
          page={vm.page}
          totalPages={vm.totalPages}
          totalItems={vm.totalCount}
          onPageChange={vm.setPage}
          pageSize={vm.visiblePageSize}
          pageSizeOptions={vm.totalCount > 5 ? [5, 10] : [5]}
          onPageSizeChange={vm.handlePageSizeChange}
          disabled={vm.isFetching}
          itemLabel="mẫu"
        />
      )}

      {vm.showCreate && (
        <TemplateTypePicker
          selected={vm.selectedType}
          onSelect={vm.setSelectedType}
          onClose={() => vm.setShowCreate(false)}
          onContinue={() => {
            vm.setShowCreate(false);
            router.push(`/dashboard/templates/new?type=${vm.selectedType}`);
          }}
        />
      )}

      {vm.detailing && (
        <TemplateLibraryDetailModal
          template={vm.detailing}
          canDelete={vm.canDeleteTemplate}
          canManage={vm.canManageTemplate(vm.detailing)}
          canCopy={vm.canCopyTemplate(vm.detailing)}
          onClose={() => vm.setDetailing(null)}
          onCopy={vm.openCopy}
          onEdit={vm.openEdit}
          onArchive={vm.setArchiving}
          onRestore={vm.setRestoring}
          onDelete={vm.setDeleting}
        />
      )}

      {vm.copying && (
        <TemplateDialog
          title="Sao chép mẫu"
          name={vm.copyName}
          description={vm.copying.description}
          selectedType={vm.copying.templateType}
          selectedScope={vm.copyScope}
          scopes={vm.scopes}
          busy={vm.copyMutation.isPending}
          onNameChange={vm.setCopyName}
          onDescriptionChange={() => undefined}
          onTypeChange={() => undefined}
          onContentChange={() => undefined}
          onScopeChange={vm.setCopyScope}
          onClose={() => vm.setCopying(null)}
          onSubmit={vm.submitCopy}
          copyOnly
        />
      )}

      <ConfirmationModal
        isOpen={Boolean(vm.archiving)}
        onClose={() => vm.setArchiving(null)}
        onConfirm={() => {
          if (vm.archiving) {
            vm.archiveMutation.mutate(vm.archiving.id);
          }
        }}
        title="Ẩn mẫu khỏi thư viện?"
        description={`Mẫu “${vm.archiving?.name ?? ''}” sẽ không còn xuất hiện trong danh sách sử dụng. Bạn có thể khôi phục sau.`}
        confirmText="Ẩn mẫu"
        isLoading={vm.archiveMutation.isPending}
      />

      <ConfirmationModal
        isOpen={Boolean(vm.restoring)}
        onClose={() => vm.setRestoring(null)}
        onConfirm={() => {
          if (vm.restoring) {
            vm.restoreMutation.mutate(vm.restoring.id);
          }
        }}
        title="Khôi phục mẫu?"
        description={`Mẫu “${vm.restoring?.name ?? ''}” sẽ xuất hiện trở lại trong thư viện ở phạm vi của nó.`}
        confirmText="Khôi phục"
        isLoading={vm.restoreMutation.isPending}
      />

      <ConfirmationModal
        isOpen={Boolean(vm.deleting)}
        onClose={() => vm.setDeleting(null)}
        onConfirm={() => {
          if (vm.deleting) {
            vm.deleteMutation.mutate(vm.deleting.id);
          }
        }}
        variant="destructive"
        title="Xóa mẫu khỏi thư viện?"
        description={`Xóa vĩnh viễn mẫu “${vm.deleting?.name ?? ''}” khỏi thư viện? Các chương trình, đợt xét tuyển hoặc bộ tiêu chí đã sao chép từ mẫu này trước đó sẽ không bị ảnh hưởng, nhưng thao tác này không thể hoàn tác.`}
        confirmText="Xóa mẫu"
        isLoading={vm.deleteMutation.isPending}
      />
    </main>
  );
}

'use client';

import { BookOpen, Edit2, Eye, Maximize2, Plus, X } from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { useDefinitionsLibrary } from './hooks/use-definitions-library';
import { DefinitionsEditForm } from './ui/definitions-edit-form';
import { DefinitionsPreviewPanel } from './ui/definitions-preview-panel';
import {
  DefinitionsFilterBar,
  DefinitionsTemplatesGrid,
  DefinitionsTemplatesList,
} from './ui/definitions-template-cards';

export function ScoringDefinitionsLibraryView() {
  const { isSystemAdmin, canCreate } = useRbac();
  const lib = useDefinitionsLibrary();
  const {
    detailLayout,
    setDetailLayout,
    hasActiveDetail,
    isEditingOrCreating,
    editingTemplate,
    previewTemplate,
    filteredTemplates,
    deletingTemplate,
    setDeletingTemplate,
    deleteMutation,
  } = lib;

  const renderList = (isSplit: boolean) => (
    <DefinitionsTemplatesList
      isSplit={isSplit}
      filterBar={
        <DefinitionsFilterBar
          isSplit={isSplit}
          search={lib.search}
          setSearch={lib.setSearch}
          categoryFilter={lib.categoryFilter}
          setCategoryFilter={lib.setCategoryFilter}
          scopeFilter={lib.scopeFilter}
          setScopeFilter={lib.setScopeFilter}
          hasActiveFilters={lib.hasActiveFilters}
          onResetFilters={lib.resetFilters}
        />
      }
      grid={
        <DefinitionsTemplatesGrid
          isSplit={isSplit}
          isLoading={lib.isLoading}
          error={lib.error}
          filteredTemplates={lib.filteredTemplates}
          activePanelTemplateId={lib.activePanelTemplate?.id}
          hasActiveFilters={lib.hasActiveFilters}
          isSystemAdmin={isSystemAdmin}
          onSelect={lib.handleSelectTemplate}
          onEdit={lib.handleOpenEdit}
          onDuplicate={lib.handleDuplicate}
          onDelete={(t) => setDeletingTemplate(t)}
          onResetFilters={lib.resetFilters}
        />
      }
    />
  );

  const renderDetailPanel = () => {
    if (isEditingOrCreating) {
      return (
        <DefinitionsEditForm
          editingTemplate={editingTemplate}
          name={lib.name}
          setName={lib.setName}
          description={lib.description}
          setDescription={lib.setDescription}
          category={lib.category}
          setCategory={lib.setCategory}
          publicationScope={lib.publicationScope}
          setPublicationScope={lib.setPublicationScope}
          maxScore={lib.maxScore}
          setMaxScore={lib.setMaxScore}
          weight={lib.weight}
          setWeight={lib.setWeight}
          fields={lib.fields}
          setFields={lib.setFields}
          scoringGroups={lib.scoringGroups}
          onScoringGroupChange={lib.handleScoringGroupChange}
          onScoringGroupRemove={lib.handleScoringGroupRemove}
          detailLayout={detailLayout}
          onToggleLayout={() => setDetailLayout((prev) => (prev === 'side' ? 'full' : 'side'))}
          onCancel={lib.handleCancelEdit}
          onSave={lib.handleSaveForm}
          isSaving={lib.updateMutation.isPending || lib.createMutation.isPending}
        />
      );
    }
    if (previewTemplate) {
      const canEdit = !previewTemplate.isSystem || isSystemAdmin;
      return (
        <DefinitionsPreviewPanel
          template={previewTemplate}
          copiedCode={lib.copiedCode}
          canEdit={canEdit}
          detailLayout={detailLayout}
          onToggleLayout={() => setDetailLayout((prev) => (prev === 'side' ? 'full' : 'side'))}
          onClose={lib.handleCloseDetail}
          onCopyCode={lib.handleCopyCode}
          onEdit={lib.handleOpenEdit}
          onDuplicate={lib.handleDuplicate}
        />
      );
    }
    return null;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <BookOpen className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
              Thư viện mẫu
            </h1>
          </div>
        </div>

        {canCreate('CRITERIA') && (
          <Button
            type="button"
            onClick={lib.handleOpenCreate}
            title="Thêm tiêu chí mẫu"
            aria-label="Thêm tiêu chí mẫu"
            className="bg-accent hover:bg-accent-strong grid size-10 place-items-center rounded-xl p-0 font-semibold text-white shadow-xs transition-all"
          >
            <Plus className="size-5" />
          </Button>
        )}
      </div>

      {hasActiveDetail && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-2xs">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                if (detailLayout === 'full') {
                  setDetailLayout('side');
                }
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                detailLayout === 'side'
                  ? 'bg-slate-100 text-slate-800'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              <BookOpen className="size-3.5" />
              Danh sách ({filteredTemplates.length})
            </button>

            <div className="border-accent-line bg-accent-soft text-accent flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold">
              {lib.isCreatingNew ? (
                <>
                  <Plus className="size-3.5" />
                  <span>Tạo mẫu mới</span>
                </>
              ) : editingTemplate ? (
                <>
                  <Edit2 className="size-3.5" />
                  <span className="max-w-[220px] truncate">Sửa: {editingTemplate.name}</span>
                </>
              ) : (
                <>
                  <Eye className="size-3.5" />
                  <span className="max-w-[220px] truncate">Chi tiết: {previewTemplate?.name}</span>
                </>
              )}
              <button
                type="button"
                onClick={lib.handleCloseDetail}
                className="ml-1 rounded-md p-0.5 text-slate-400 hover:bg-blue-200/60 hover:text-slate-700"
                title="Đóng tab này"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailLayout('side')}
              className={`h-7.5 gap-1.5 px-2.5 text-xs font-semibold ${
                detailLayout === 'side'
                  ? 'bg-slate-200/80 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Xem dạng 2 cột kế bên nhau"
            >
              <span className="hidden sm:inline">2 cột kế bên</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailLayout('full')}
              className={`h-7.5 gap-1.5 px-2.5 text-xs font-semibold ${
                detailLayout === 'full'
                  ? 'bg-slate-200/80 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Mở rộng thành tab riêng toàn màn hình"
            >
              <Maximize2 className="size-3.5" />
              <span className="hidden sm:inline">Toàn màn hình</span>
            </Button>
          </div>
        </div>
      )}

      {hasActiveDetail && detailLayout === 'full' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <BackButton onClick={lib.handleCloseDetail} title="Quay lại danh sách mẫu" />
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {renderDetailPanel()}
          </div>
        </div>
      ) : hasActiveDetail && detailLayout === 'side' ? (
        <div className="flex flex-col items-start gap-5 lg:flex-row">
          <div className="w-full shrink-0 space-y-4 lg:w-[400px] xl:w-[440px]">
            {renderList(true)}
          </div>

          <div className="sticky top-20 flex w-full flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md lg:max-h-[calc(100vh-6.5rem)]">
            {renderDetailPanel()}
          </div>
        </div>
      ) : (
        renderList(false)
      )}

      {deletingTemplate && (
        <ConfirmationModal
          isOpen={Boolean(deletingTemplate)}
          onClose={() => setDeletingTemplate(null)}
          variant="danger"
          title="Xác nhận xóa mẫu tiêu chí"
          description={`Bạn có chắc chắn muốn xóa vĩnh viễn mẫu tiêu chí "${deletingTemplate.name}"? Hành động này không thể hoàn tác.`}
          confirmText="Xóa mẫu tiêu chí"
          isLoading={deleteMutation.isPending}
          onConfirm={async () => {
            await deleteMutation.mutateAsync(deletingTemplate.id);
          }}
        />
      )}
    </div>
  );
}

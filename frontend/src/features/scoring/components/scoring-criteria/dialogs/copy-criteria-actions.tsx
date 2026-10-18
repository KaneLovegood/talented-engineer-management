import { Copy, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function CopyCriteriaActions({
  copyFormTemplate,
  isCopying,
  sourceReady,
  selectedCount,
  totalCount,
  onCopyFormTemplateChange,
  onClose,
  onSubmit,
}: {
  copyFormTemplate: boolean;
  isCopying: boolean;
  sourceReady: boolean;
  selectedCount: number;
  totalCount: number;
  onCopyFormTemplateChange: (checked: boolean) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <footer className="border-line bg-bg space-y-3 border-t px-6 py-4">
      <label className="text-fg flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={copyFormTemplate}
          disabled={isCopying || !sourceReady}
          onChange={(event) => onCopyFormTemplateChange(event.target.checked)}
          className="accent-accent mt-1 size-4 shrink-0"
        />
        <span>
          <span className="font-semibold">Sao chép cả mẫu đơn</span>
          <span className="text-fg-subtle mt-1 block text-xs">
            Khi bật, áp dụng toàn bộ tiêu chí của phiên bản nguồn và thay mẫu đơn hiện tại bằng bản
            sao của mẫu nguồn. Nếu chỉ lấy một số tiêu chí, hãy tắt tùy chọn này và tự thiết kế mẫu
            đơn.
          </span>
        </span>
      </label>
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={isCopying}
          onClick={onClose}
          className="border-line-strong h-10 px-5 text-sm"
        >
          Hủy
        </Button>
        <Button
          type="button"
          disabled={
            isCopying || (copyFormTemplate ? !sourceReady || totalCount === 0 : selectedCount === 0)
          }
          onClick={onSubmit}
          className="bg-accent hover:bg-accent-strong h-10 px-5 text-sm font-medium text-white shadow-xs disabled:opacity-50"
        >
          {isCopying ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Copy aria-hidden="true" className="size-4" />
          )}
          Sao chép
        </Button>
      </div>
    </footer>
  );
}

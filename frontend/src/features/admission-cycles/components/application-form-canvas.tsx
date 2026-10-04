'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Award,
  Bold,
  CalendarDays,
  CaseSensitive,
  Columns2,
  Copy,
  FilePlus2,
  FileText,
  GripVertical,
  HelpCircle,
  Italic,
  Layers,
  Minus,
  PenTool,
  RemoveFormatting,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Underline,
  User,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { updateCycleFormTemplate } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import {
  type ApplicationFormTemplateConfig,
  AVAILABLE_FORM_VARIABLES,
  type CanvasBlockStyle,
  type CanvasBlockType,
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
  type FormVariableItem,
  SAMPLE_STUDENT_DATA,
} from '@/features/admission-cycles/types/application-form-template.types';
import { notification } from '@/lib/notification';

interface ApplicationFormCanvasProps {
  cycle: AdmissionCycle;
}

/**
 * Component RichEditableBlock: Hỗ trợ gõ trực tiếp và bôi đen từng chữ để định dạng (B, I, U, Size).
 * Tắt hoàn toàn kiểm tra chính tả để mặt giấy luôn sạch bong, không có vệt đỏ ziczac.
 */
interface RichEditableBlockProps {
  html: string;
  onChange: (newHtml: string) => void;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  as?: 'div' | 'p' | 'span' | 'h1' | 'h2';
}

function RichEditableBlock({
  html,
  onChange,
  className = '',
  style,
  placeholder,
  as: Component = 'div',
}: RichEditableBlockProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (ref.current && !isFocusedRef.current) {
      const currentInner = ref.current.innerHTML;
      const targetHtml = html ?? '';
      if (currentInner !== targetHtml) {
        ref.current.innerHTML = targetHtml;
      }
    }
  }, [html]);

  const handleInput = () => {
    if (ref.current) {
      onChange(ref.current.innerHTML);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  };

  return (
    <Component
      ref={ref as any}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      onFocus={() => {
        isFocusedRef.current = true;
      }}
      onBlur={() => {
        isFocusedRef.current = false;
        if (ref.current) {
          onChange(ref.current.innerHTML);
        }
      }}
      onInput={handleInput}
      onPaste={handlePaste}
      data-placeholder={placeholder}
      className={`focus:ring-accent/40 -mx-1 min-h-[1.25em] rounded px-1 transition-all outline-none focus:bg-blue-50/30 focus:ring-1 ${className}`}
      style={style}
    />
  );
}

export function ApplicationFormCanvas({ cycle }: ApplicationFormCanvasProps) {
  const queryClient = useQueryClient();
  const isDraft = cycle.status === 'DRAFT';

  // Khởi tạo danh sách blocks từ template hiện tại hoặc template mặc định đã chuẩn hóa
  const [blocks, setBlocks] = useState<CanvasDocumentBlock[]>(() => {
    if (cycle.applicationFormTemplate?.blocks && cycle.applicationFormTemplate.blocks.length > 0) {
      const hasOldGroupedBlock = cycle.applicationFormTemplate.blocks.some(
        (b) => b.type === 'STUDENT_INFO' || b.type === 'ACHIEVEMENT_LIST',
      );
      if (hasOldGroupedBlock) {
        return DEFAULT_CANVAS_BLOCKS;
      }
      return cycle.applicationFormTemplate.blocks;
    }
    return DEFAULT_CANVAS_BLOCKS;
  });

  const [activeBlockId, setActiveBlockId] = useState<string | null>(() => {
    return DEFAULT_CANVAS_BLOCKS[0]?.id || null;
  });

  // State chế độ xem trước với dữ liệu mẫu (Live Preview Mode)
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(false);

  // Tab chức năng thanh công cụ bên phải ('BLOCKS' | 'VARIABLES' | 'STYLE')
  const [activeSidebarTab, setActiveSidebarTab] = useState<'BLOCKS' | 'VARIABLES' | 'STYLE'>(
    'BLOCKS',
  );

  // Bộ lọc danh mục biến
  const [activeVariableCategory, setActiveVariableCategory] = useState<
    'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM'
  >('ALL');

  // State hỗ trợ Drag & Drop Native
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const activeBlock = blocks.find((b) => b.id === activeBlockId);
  const activeBlockIndex = blocks.findIndex((b) => b.id === activeBlockId);

  // Mutation lưu mẫu đơn
  const saveMutation = useMutation({
    mutationFn: (newBlocks: CanvasDocumentBlock[]) => {
      const payload: ApplicationFormTemplateConfig = {
        ...(cycle.applicationFormTemplate || DEFAULT_KSTN_TEMPLATE_CONFIG),
        blocks: newBlocks,
      };
      return updateCycleFormTemplate(cycle.id, payload);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Không thể lưu mẫu đơn xét tuyển.';
      notification.error(Array.isArray(msg) ? msg.join(' ') : msg);
    },
    onSuccess: (updatedCycle) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycle.id), updatedCycle);
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: ['student', 'admission-cycles'],
      });
      notification.success('Đã lưu bố cục Mẫu đơn xét tuyển Canvas thành công!');
    },
  });

  // Cập nhật style cho block đang chọn
  const updateActiveBlockStyle = (partialStyle: Partial<CanvasBlockStyle>) => {
    if (!activeBlockId) {
      return;
    }
    setBlocks((prev) =>
      prev.map((blk) =>
        blk.id === activeBlockId
          ? {
              ...blk,
              style: {
                ...blk.style,
                ...partialStyle,
              },
            }
          : blk,
      ),
    );
  };

  // Cập nhật nội dung cho block
  const updateBlockContent = (id: string, partial: Partial<CanvasDocumentBlock>) => {
    setBlocks((prev) => prev.map((blk) => (blk.id === id ? { ...blk, ...partial } : blk)));
  };

  // Thực thi lệnh Rich Text (in đậm, in nghiêng, gạch chân, xóa định dạng) cho vùng chọn bôi đen
  const executeRichCommand = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.isContentEditable) {
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  // Thay đổi cỡ chữ
  const handleFontSizeChange = (sizePt: number) => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const span = document.createElement('span');
      span.style.fontSize = `${sizePt}pt`;
      try {
        span.appendChild(range.extractContents());
        range.insertNode(span);
        selection.removeAllRanges();
        const newRange = document.createRange();
        newRange.selectNodeContents(span);
        selection.addRange(newRange);
      } catch (e) {
        console.error('Error applying font size:', e);
      }
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl.isContentEditable) {
        activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else {
      updateActiveBlockStyle({ fontSize: sizePt });
    }
  };

  // Chèn mã biến động vào vị trí con trỏ hoặc nối vào khối đang chọn
  const insertVariableToCanvas = (variable: FormVariableItem) => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.isContentEditable) {
      document.execCommand('insertText', false, ` ${variable.key} `);
      notification.success(`Đã chèn biến "${variable.label}" vào vị trí con trỏ!`);
      return;
    }

    if (activeBlockId) {
      setBlocks((prev) =>
        prev.map((blk) => {
          if (blk.id !== activeBlockId) {
            return blk;
          }
          return {
            ...blk,
            content: blk.content ? `${blk.content} ${variable.key}` : variable.key,
          };
        }),
      );
      void navigator.clipboard.writeText(variable.key);
      notification.success(
        `Đã chèn và sao chép mã biến "${variable.key}". Bạn có thể dán (Ctrl+V) vào bất kỳ vị trí nào!`,
      );
      return;
    }

    void navigator.clipboard.writeText(variable.key);
    notification.success(
      `Đã sao chép mã biến "${variable.key}". Bạn có thể dán (Ctrl+V) vào khối mong muốn!`,
    );
  };

  // Di chuyển khối Lên / Xuống
  const moveBlock = (index: number, direction: 'UP' | 'DOWN') => {
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) {
      return;
    }

    const newBlocks = [...blocks];
    const [moved] = newBlocks.splice(index, 1);
    newBlocks.splice(targetIndex, 0, moved);
    setBlocks(newBlocks);
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const newBlocks = [...blocks];
    const [draggedItem] = newBlocks.splice(draggedIndex, 1);
    newBlocks.splice(index, 0, draggedItem);

    setBlocks(newBlocks);
    setDraggedIndex(null);
    setDragOverIndex(null);
    setActiveBlockId(draggedItem.id);
  };

  // Xóa khối
  const deleteBlock = (id: string) => {
    if (blocks.length <= 1) {
      notification.warning('Tờ đơn cần giữ lại ít nhất một khối nội dung.');
      return;
    }
    const newBlocks = blocks.filter((b) => b.id !== id);
    setBlocks(newBlocks);
    if (activeBlockId === id) {
      setActiveBlockId(newBlocks[0]?.id || null);
    }
  };

  // Nhân bản khối
  const duplicateBlock = (block: CanvasDocumentBlock, index: number) => {
    const newId = `blk-${Date.now()}`;
    const duplicated: CanvasDocumentBlock = {
      ...JSON.parse(JSON.stringify(block)),
      id: newId,
    };
    const newBlocks = [...blocks];
    newBlocks.splice(index + 1, 0, duplicated);
    setBlocks(newBlocks);
    setActiveBlockId(newId);
  };

  // Thêm khối mới đa dạng
  const addNewBlock = (type: CanvasBlockType) => {
    const newId = `blk-${Date.now()}`;
    let newBlock: CanvasDocumentBlock;

    switch (type) {
      case 'CUSTOM_LINE_1COL':
        newBlock = {
          id: newId,
          type: 'CUSTOM_LINE_1COL',
          content: 'Thông tin bổ sung:',
          style: {
            align: 'left',
            fontSize: 12,
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            marginTop: 2,
            marginBottom: 4,
          },
        };
        break;

      case 'CUSTOM_LINE_2COL':
        newBlock = {
          id: newId,
          type: 'CUSTOM_LINE_2COL',
          leftTitle: 'Thông tin 1:',
          rightTitle: 'Thông tin 2:',
          style: {
            align: 'left',
            fontSize: 12,
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            marginTop: 2,
            marginBottom: 4,
          },
        };
        break;

      case 'ACHIEVEMENT_CUSTOM':
        newBlock = {
          id: newId,
          type: 'ACHIEVEMENT_CUSTOM',
          content: 'Tiêu chí / Thành tích bổ sung:',
          style: {
            align: 'left',
            fontSize: 12,
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            marginTop: 2,
            marginBottom: 4,
          },
        };
        break;

      case 'LOCATION_DATE':
        newBlock = {
          id: newId,
          type: 'LOCATION_DATE',
          content: 'Thành phố Hồ Chí Minh, ngày ..... tháng ..... năm 20...',
          style: {
            align: 'right',
            fontSize: 11,
            fontWeight: 'normal',
            fontStyle: 'italic',
            textDecoration: 'none',
            marginTop: 8,
            marginBottom: 8,
          },
        };
        break;

      case 'SIGNATURE':
        newBlock = {
          id: newId,
          type: 'SIGNATURE',
          leftTitle: '<strong>Ý kiến của Ban Lãnh đạo Khoa/Viện</strong>',
          leftSubtitle: '<em>(Ký và ghi rõ họ tên)</em>',
          leftAlign: 'center',
          rightTitle: '<strong>Kính đơn</strong>',
          rightSubtitle: '<em>(Sinh viên ký và ghi rõ họ tên)</em>',
          rightAlign: 'center',
          style: {
            align: 'center',
            fontSize: 12,
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            marginTop: 4,
            marginBottom: 10,
          },
        };
        break;

      case 'DIVIDER':
        newBlock = {
          id: newId,
          type: 'DIVIDER',
          style: {
            align: 'center',
            fontSize: 11,
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            marginTop: 8,
            marginBottom: 8,
          },
        };
        break;

      case 'CUSTOM_TEXT':
      default:
        newBlock = {
          id: newId,
          type: 'CUSTOM_TEXT',
          content: 'Khối văn bản ghi chú hoặc cam kết mới...',
          style: {
            align: 'left',
            fontSize: 12,
            fontWeight: 'normal',
            fontStyle: 'normal',
            textDecoration: 'none',
            marginTop: 4,
            marginBottom: 4,
          },
        };
    }

    setBlocks((prev) => [...prev, newBlock]);
    setActiveBlockId(newId);
    setActiveSidebarTab('STYLE');
    notification.success('Đã thêm khối mới vào tờ đơn.');
  };

  // State xác nhận khôi phục mẫu chuẩn (Popup modal thay cho browser alert/confirm)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Khôi phục mẫu chuẩn
  const handleResetToDefault = () => {
    setIsResetModalOpen(true);
  };

  const handleConfirmReset = () => {
    setBlocks(DEFAULT_CANVAS_BLOCKS);
    setActiveBlockId(DEFAULT_CANVAS_BLOCKS[0]?.id || null);
    setIsResetModalOpen(false);
    notification.info('Đã khôi phục bố cục chuẩn Phụ lục 1.');
  };

  // Lọc biến theo danh mục
  const filteredVariables = AVAILABLE_FORM_VARIABLES.filter((v) => {
    if (activeVariableCategory === 'ALL') {
      return true;
    }
    return v.category === activeVariableCategory;
  });

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* TỜ GIẤY A4 CANVAS BÊN TRÁI - MẪU ĐƠN NGUYÊN BẢN CHUẨN PHỤ LỤC 1 */}
      <main className="flex-1 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100/80 p-4 shadow-inner sm:p-6">
        {/* Top Control Bar for Canvas Paper */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <FileText className="text-accent size-4" />
            <span>Bản mẫu đơn chuẩn A4</span>
          </div>

          {/* Nút chuyển chế độ xem: Thiết kế rỗng ↔ Xem trước với dữ liệu mẫu */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setIsPreviewWithSample(false)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                !isPreviewWithSample
                  ? 'bg-accent text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
              }`}
            >
              <PenTool className="size-3.5" />
              <span>Chế độ thiết kế</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPreviewWithSample(true)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                isPreviewWithSample
                  ? 'bg-accent text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
              }`}
            >
              <Sparkles className="size-3.5 text-amber-300" />
              <span>Xem trước dữ liệu mẫu</span>
            </button>
          </div>
        </div>

        {/* Paper Container - Giấy A4 trắng sạch đẹp, không có vệt đỏ chính tả */}
        <div
          className="mx-auto min-h-[960px] max-w-[660px] border border-slate-300 bg-white p-6 text-slate-900 shadow-lg select-text sm:p-10"
          style={{ fontFamily: '"Times New Roman", Times, serif' }}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
        >
          {blocks.map((block, index) => {
            const isSelected = activeBlockId === block.id;
            const isOver = dragOverIndex === index;

            return (
              <div
                key={block.id}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDrop={(e) => handleDrop(e, index)}
                onClick={() => {
                  setActiveBlockId(block.id);
                  setActiveSidebarTab('STYLE');
                }}
                className={`group relative cursor-text rounded px-2 py-1 transition-all ${
                  isSelected
                    ? 'ring-accent bg-blue-50/15 shadow-2xs ring-2'
                    : 'hover:bg-slate-50/60 hover:ring-1 hover:ring-slate-300'
                } ${isOver ? 'border-t-accent border-t-2' : ''}`}
                style={{
                  marginTop: `${block.style.marginTop ?? 0}px`,
                  marginBottom: `${block.style.marginBottom ?? 0}px`,
                  textAlign: block.style.align,
                  fontSize: `${block.style.fontSize}pt`,
                  fontWeight: block.style.fontWeight,
                  fontStyle: block.style.fontStyle,
                  textDecoration: block.style.textDecoration,
                }}
              >
                {/* Floating Drag Handle Badge */}
                <div
                  className={`bg-accent absolute -top-3 left-1 z-20 flex cursor-grab items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs transition-opacity ${
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-75'
                  }`}
                >
                  <GripVertical className="size-2.5" />
                  <span>#{index + 1}</span>
                </div>

                {/* NỘI DUNG BLOCK */}
                <div>
                  {/* 1. HEADER_APPENDIX */}
                  {block.type === 'HEADER_APPENDIX' && (
                    <div className="space-y-0.5 text-center">
                      <RichEditableBlock
                        html={block.content ?? 'PHỤ LỤC 1'}
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                        className="text-center font-bold tracking-wider uppercase"
                      />
                      <RichEditableBlock
                        html={
                          block.subContent ??
                          '(Kèm theo Quyết định số 242/QĐ-ĐHCN ngày 24 tháng 7 năm 2025 của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)'
                        }
                        onChange={(val) => updateBlockContent(block.id, { subContent: val })}
                        className="text-center text-[10.5pt] text-slate-700 italic"
                      />
                    </div>
                  )}

                  {/* 2. TWO_COLUMNS */}
                  {block.type === 'TWO_COLUMNS' && (
                    <div className="grid grid-cols-12 items-start gap-3 text-center">
                      <div className="col-span-5 leading-tight">
                        <RichEditableBlock
                          html={block.leftTitle ?? '<strong>BỘ CÔNG THƯƠNG</strong>'}
                          onChange={(val) => updateBlockContent(block.id, { leftTitle: val })}
                          className="text-center font-bold tracking-wide"
                        />
                        <RichEditableBlock
                          html={
                            block.leftContent ??
                            '<strong>TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP<br/>THÀNH PHỐ HỒ CHÍ MINH</strong>'
                          }
                          onChange={(val) => updateBlockContent(block.id, { leftContent: val })}
                          className="mt-0.5 text-center font-bold uppercase"
                        />
                        <div className="mx-auto mt-1 h-[1px] w-24 bg-slate-800" />
                      </div>

                      <div className="col-span-7 leading-tight">
                        <RichEditableBlock
                          html={
                            block.rightTitle ??
                            '<strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>'
                          }
                          onChange={(val) => updateBlockContent(block.id, { rightTitle: val })}
                          className="text-center font-bold uppercase"
                        />
                        <RichEditableBlock
                          html={
                            block.rightContent ?? '<strong>Độc lập - Tự do - Hạnh phúc</strong>'
                          }
                          onChange={(val) => updateBlockContent(block.id, { rightContent: val })}
                          className="mt-0.5 text-center font-bold"
                        />
                        <div className="mx-auto mt-1 h-[1px] w-32 bg-slate-800" />
                      </div>
                    </div>
                  )}

                  {/* 3. TITLE */}
                  {block.type === 'TITLE' && (
                    <div className="space-y-0.5 text-center">
                      <RichEditableBlock
                        html={block.content ?? '<strong>ĐƠN XIN XÉT TUYỂN</strong>'}
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                        className="text-center font-bold tracking-wide uppercase"
                        style={{ fontSize: `${block.style.fontSize}pt` }}
                      />
                      <RichEditableBlock
                        html={
                          block.subContent ?? '<strong>CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG</strong>'
                        }
                        onChange={(val) => updateBlockContent(block.id, { subContent: val })}
                        className="text-center font-bold tracking-wide uppercase"
                        style={{ fontSize: `${Math.max(11, block.style.fontSize - 2)}pt` }}
                      />
                    </div>
                  )}

                  {/* 4. RECIPIENT */}
                  {block.type === 'RECIPIENT' && (
                    <div className="space-y-0.5">
                      <RichEditableBlock
                        html={
                          block.content ??
                          '<strong>Kính gửi:</strong> Ban Giám hiệu Trường Đại học Công nghiệp Thành phố Hồ Chí Minh.'
                        }
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                      />
                      <div className="flex items-baseline gap-1">
                        <span className="shrink-0">Phòng Đào tạo; Khoa/Viện:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.facultyName}
                          </strong>
                        )}
                        <span className="min-w-[100px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                    </div>
                  )}

                  {/* 5. CÁC TRƯỜNG THÔNG TIN SINH VIÊN */}
                  {block.type === 'STUDENT_NAME' && (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Tôi tên là:</span>
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          {SAMPLE_STUDENT_DATA.fullName}
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {/* Dòng 2: Ngày sinh & Nơi sinh */}
                  {block.type === 'STUDENT_DOB_POB' && (
                    <div className="grid grid-cols-12 items-baseline gap-4">
                      <div className="col-span-6 flex items-baseline gap-1">
                        <span className="shrink-0">Ngày tháng năm sinh:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.dateOfBirth}
                          </strong>
                        )}
                        <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                      <div className="col-span-6 flex items-baseline gap-1">
                        <span className="shrink-0">Nơi sinh:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.placeOfBirth}
                          </strong>
                        )}
                        <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                    </div>
                  )}

                  {/* Dòng 3: MSSV - Lớp - Khóa học */}
                  {block.type === 'STUDENT_CODE_CLASS' && (
                    <div className="grid grid-cols-12 items-baseline gap-3">
                      <div className="col-span-5 flex items-baseline gap-1">
                        <span className="shrink-0">Mã số sinh viên:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.studentCode}
                          </strong>
                        )}
                        <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                      <div className="col-span-4 flex items-baseline gap-1">
                        <span className="shrink-0">Lớp:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.className}
                          </strong>
                        )}
                        <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                      <div className="col-span-3 flex items-baseline gap-1">
                        <span className="shrink-0">Khóa học:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.cohortCode}
                          </strong>
                        )}
                        <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                    </div>
                  )}

                  {/* Dòng 4: Ngành & Chuyên ngành */}
                  {block.type === 'STUDENT_MAJOR' && (
                    <div className="grid grid-cols-12 items-baseline gap-4">
                      <div className="col-span-6 flex items-baseline gap-1">
                        <span className="shrink-0">Ngành:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.majorName}
                          </strong>
                        )}
                        <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                      <div className="col-span-6 flex items-baseline gap-1">
                        <span className="shrink-0">Chuyên ngành:</span>
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.specialization}
                          </strong>
                        )}
                        <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                    </div>
                  )}

                  {/* Dòng 5: Khoa/Viện */}
                  {block.type === 'STUDENT_FACULTY' && (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Khoa/Viện:</span>
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          {SAMPLE_STUDENT_DATA.facultyName}
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {/* Dòng 6: Điện thoại liên hệ */}
                  {block.type === 'STUDENT_PHONE' && (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Điện thoại liên hệ:</span>
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          {SAMPLE_STUDENT_DATA.phone}
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {/* 6. CÁC DÒNG THÀNH TÍCH CHUẨN */}
                  {block.type === 'ACHIEVEMENT_ACADEMIC' && (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Kết quả học tập:</span>
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          {SAMPLE_STUDENT_DATA.academicResult}
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {block.type === 'ACHIEVEMENT_LANGUAGE' && (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Chứng chỉ ngoại ngữ:</span>
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          {SAMPLE_STUDENT_DATA.languageResult}
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {block.type === 'ACHIEVEMENT_TRAINING' && (
                    <div className="flex items-baseline gap-1">
                      <span className="shrink-0">Kết quả rèn luyện sinh viên:</span>
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          {SAMPLE_STUDENT_DATA.trainingResult}
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {block.type === 'ACHIEVEMENT_RESEARCH' && (
                    <div>
                      {isPreviewWithSample ? (
                        <div className="space-y-1">
                          <div className="flex items-baseline gap-1">
                            <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
                            <strong className="font-bold text-slate-950">
                              Giải Nhất - Cuộc thi demo (Cấp Trường)
                            </strong>
                            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span className="inline-block pl-6 font-semibold text-slate-700">
                              –
                            </span>
                            <strong className="font-bold text-slate-950">
                              Bài báo: hội nghị demo (Trong nước)
                            </strong>
                            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-baseline gap-1">
                          <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
                          <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* KHỐI TÙY CHỈNH MỚI 1: Tiêu chí thành tích bổ sung */}
                  {block.type === 'ACHIEVEMENT_CUSTOM' && (
                    <div className="flex items-baseline gap-1">
                      <RichEditableBlock
                        html={block.content ?? 'Tiêu chí / Thành tích bổ sung:'}
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                        className="shrink-0 font-medium"
                      />
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">
                          Chứng chỉ bồi dưỡng chuyên môn / Hoạt động phong trào
                        </strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {/* KHỐI TÙY CHỈNH MỚI 2: Dòng 1 cột tùy chỉnh */}
                  {block.type === 'CUSTOM_LINE_1COL' && (
                    <div className="flex items-baseline gap-1">
                      <RichEditableBlock
                        html={block.content ?? 'Thông tin bổ sung:'}
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                        className="shrink-0 font-medium"
                      />
                      {isPreviewWithSample && (
                        <strong className="font-bold text-slate-950">Dữ liệu điền mẫu...</strong>
                      )}
                      <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                    </div>
                  )}

                  {/* KHỐI TÙY CHỈNH MỚI 3: Dòng 2 cột tùy chỉnh */}
                  {block.type === 'CUSTOM_LINE_2COL' && (
                    <div className="grid grid-cols-12 items-baseline gap-4">
                      <div className="col-span-6 flex items-baseline gap-1">
                        <RichEditableBlock
                          html={block.leftTitle ?? 'Thông tin 1:'}
                          onChange={(val) => updateBlockContent(block.id, { leftTitle: val })}
                          className="shrink-0 font-medium"
                        />
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">Mẫu 1</strong>
                        )}
                        <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                      <div className="col-span-6 flex items-baseline gap-1">
                        <RichEditableBlock
                          html={block.rightTitle ?? 'Thông tin 2:'}
                          onChange={(val) => updateBlockContent(block.id, { rightTitle: val })}
                          className="shrink-0 font-medium"
                        />
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">Mẫu 2</strong>
                        )}
                        <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                    </div>
                  )}

                  {/* 7. PROGRAM_CHOICE */}
                  {block.type === 'PROGRAM_CHOICE' && (
                    <div className="space-y-1">
                      <RichEditableBlock
                        html={
                          block.content ??
                          'Tôi làm đơn này xin xét tuyển vào (Chương trình Cử nhân/Kỹ sư tài năng, ngành):'
                        }
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                      />
                      <div className="flex items-baseline gap-1">
                        {isPreviewWithSample && (
                          <strong className="font-bold text-slate-950">
                            {SAMPLE_STUDENT_DATA.majorName}
                          </strong>
                        )}
                        <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                      </div>
                    </div>
                  )}

                  {/* 8. COMMITMENT */}
                  {block.type === 'COMMITMENT' && (
                    <RichEditableBlock
                      html={
                        block.content ??
                        'Nếu trúng tuyển, tôi cam kết sẽ thực hiện nghiêm túc các nội quy, quy định, quy chế đào tạo hiện hành của Chương trình Cử nhân/Kỹ sư tài năng và của Nhà trường.'
                      }
                      onChange={(val) => updateBlockContent(block.id, { content: val })}
                      className="text-justify leading-normal"
                    />
                  )}

                  {/* 9. THANKS */}
                  {block.type === 'THANKS' && (
                    <RichEditableBlock
                      html={block.content ?? 'Tôi xin trân trọng cảm ơn.'}
                      onChange={(val) => updateBlockContent(block.id, { content: val })}
                    />
                  )}

                  {/* 10. LOCATION_DATE */}
                  {block.type === 'LOCATION_DATE' && (
                    <div className="w-full text-right">
                      <RichEditableBlock
                        html={
                          isPreviewWithSample
                            ? `Thành phố Hồ Chí Minh, ngày ${SAMPLE_STUDENT_DATA.day} tháng ${SAMPLE_STUDENT_DATA.month} năm ${SAMPLE_STUDENT_DATA.year}`
                            : (block.content ??
                              'Thành phố Hồ Chí Minh, ngày ..... tháng ..... năm 20...')
                        }
                        onChange={(val) => updateBlockContent(block.id, { content: val })}
                        className="text-right text-slate-700 italic"
                      />
                    </div>
                  )}

                  {/* 11. SIGNATURE */}
                  {block.type === 'SIGNATURE' && (
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="space-y-1">
                        <RichEditableBlock
                          html={
                            block.leftTitle ?? '<strong>Ý kiến của Ban Lãnh đạo Khoa/Viện</strong>'
                          }
                          onChange={(val) => updateBlockContent(block.id, { leftTitle: val })}
                          className="text-center font-bold"
                        />
                        <RichEditableBlock
                          html={block.leftSubtitle ?? '<em>(Ký và ghi rõ họ tên)</em>'}
                          onChange={(val) => updateBlockContent(block.id, { leftSubtitle: val })}
                          className="text-center text-[10.5pt] text-slate-500 italic"
                        />
                        <div className="h-20" />
                      </div>

                      <div className="space-y-1">
                        <RichEditableBlock
                          html={block.rightTitle ?? '<strong>Kính đơn</strong>'}
                          onChange={(val) => updateBlockContent(block.id, { rightTitle: val })}
                          className="text-center font-bold"
                        />
                        <RichEditableBlock
                          html={block.rightSubtitle ?? '<em>(Sinh viên ký và ghi rõ họ tên)</em>'}
                          onChange={(val) => updateBlockContent(block.id, { rightSubtitle: val })}
                          className="text-center text-[10.5pt] text-slate-600 italic"
                        />
                        <div className="flex h-20 items-end justify-center">
                          {isPreviewWithSample && (
                            <p className="text-base font-bold tracking-wide text-slate-950">
                              {SAMPLE_STUDENT_DATA.fullName}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 12. CUSTOM_TEXT */}
                  {block.type === 'CUSTOM_TEXT' && (
                    <RichEditableBlock
                      html={block.content ?? ''}
                      onChange={(val) => updateBlockContent(block.id, { content: val })}
                    />
                  )}

                  {/* 13. DIVIDER */}
                  {block.type === 'DIVIDER' && <div className="my-1 h-[1px] w-full bg-slate-400" />}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* THANH CÔNG CỤ CANVAS BÊN PHẢI ĐA DỤNG & HIỆN ĐẠI */}
      <aside className="w-full shrink-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-20 lg:w-[350px]">
        {/* Header Action Tools */}
        <div className="border-b border-slate-100 pb-3">
          {!isDraft && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
              <span className="font-semibold">Chế độ chỉ xem:</span> Đợt xét tuyển không ở trạng
              thái Bản nháp. Chỉ có thể chỉnh sửa mẫu đơn khi đợt ở trạng thái Bản nháp (DRAFT).
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="bg-accent/10 text-accent flex size-7 items-center justify-center rounded-lg">
                <PenTool className="size-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase">Bộ công cụ</h3>
                <p className="text-[11px] text-slate-500">Mẫu đơn & Biến tự động</p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetToDefault}
              disabled={saveMutation.isPending || !isDraft}
              className="h-7 cursor-pointer px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              title={
                !isDraft
                  ? 'Chỉ có thể khôi phục mẫu đơn khi đợt ở trạng thái Bản nháp (DRAFT)'
                  : 'Khôi phục mẫu chuẩn Phụ lục 1'
              }
            >
              <RotateCcw className="mr-1 size-3" /> Bố cục mẫu
            </Button>
          </div>

          <div className="mt-3">
            <Button
              type="button"
              size="sm"
              onClick={() => saveMutation.mutate(blocks)}
              disabled={saveMutation.isPending || !isDraft}
              className="bg-accent hover:bg-accent-strong h-9 w-full cursor-pointer text-xs font-bold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
              title={
                !isDraft
                  ? 'Chỉ có thể lưu mẫu đơn khi đợt ở trạng thái Bản nháp (DRAFT)'
                  : undefined
              }
            >
              <Save className="mr-1.5 size-4" />
              {saveMutation.isPending ? 'Đang lưu bố cục...' : 'Lưu bố cục mới'}
            </Button>
          </div>
        </div>

        {/* Segmented Tabs Navigation: THÊM KHỐI | BIẾN TỰ ĐỘNG | ĐỊNH DẠNG */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveSidebarTab('BLOCKS')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
              activeSidebarTab === 'BLOCKS'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Layers className="size-3.5" />
            <span>Thêm khối</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSidebarTab('VARIABLES')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
              activeSidebarTab === 'VARIABLES'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Sparkles className="size-3.5 text-amber-500" />
            <span>Biến tự động</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSidebarTab('STYLE')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
              activeSidebarTab === 'STYLE'
                ? 'text-accent bg-white font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Định dạng</span>
          </button>
        </div>

        {/* TAB 1: THÊM CÁC KHỐI PHẦN TỬ ĐA DẠNG */}
        {activeSidebarTab === 'BLOCKS' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase">
                Khối thông tin có dòng chấm
              </label>
              <p className="mb-2 text-[10.5px] text-slate-500">
                Thêm trường tiêu chí hoặc thông tin mới có đường chấm chạy đều lề
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('CUSTOM_LINE_1COL')}
                  className="h-8.5 cursor-pointer justify-start px-2.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
                >
                  <FilePlus2 className="text-accent mr-2 size-3.5" /> Dòng 1 cột (Nhãn + Đường chấm)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('CUSTOM_LINE_2COL')}
                  className="h-8.5 cursor-pointer justify-start px-2.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
                >
                  <Columns2 className="text-accent mr-2 size-3.5" /> Dòng 2 cột (Song song 2 mục)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('ACHIEVEMENT_CUSTOM')}
                  className="h-8.5 cursor-pointer justify-start px-2.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
                >
                  <Award className="mr-2 size-3.5 text-amber-600" /> Khối thành tích & tiêu chí
                </Button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <label className="mb-2 block text-[11px] font-bold text-slate-700 uppercase">
                Khối văn bản & Tiêu chuẩn
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('CUSTOM_TEXT')}
                  className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
                >
                  <CaseSensitive className="text-accent mr-1.5 size-3.5" /> Văn bản
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('LOCATION_DATE')}
                  className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
                >
                  <CalendarDays className="text-accent mr-1.5 size-3.5" /> Ngày tháng
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('DIVIDER')}
                  className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
                >
                  <Minus className="text-accent mr-1.5 size-3.5" /> Kẻ ngang
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addNewBlock('SIGNATURE')}
                  className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
                >
                  <User className="text-accent mr-1.5 size-3.5" /> Khối chữ ký
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BẢNG BIẾN TỰ ĐỘNG THÔNG MINH (PLACEHOLDERS) */}
        {activeSidebarTab === 'VARIABLES' && (
          <div className="space-y-3.5">
            <div className="text-accent rounded-xl border border-blue-100 bg-blue-50/70 p-2.5 text-[11.5px] leading-relaxed">
              <div className="flex items-center gap-1 font-bold">
                <HelpCircle className="size-3.5 shrink-0" />
                <span>Cơ chế lấy thông tin tự động:</span>
              </div>
              <p className="mt-1 text-slate-700">
                Khi sinh viên nộp đơn, hệ thống sẽ tự động đối soát và điền thông tin thật của sinh
                viên vào các vị trí chứa mã biến{' '}
                <code className="rounded bg-blue-100 px-1 font-mono text-[10.5px]">
                  {'{{tên_biến}}'}
                </code>
                .
              </p>
            </div>

            {/* Filter buttons */}
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setActiveVariableCategory('ALL')}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                  activeVariableCategory === 'ALL'
                    ? 'bg-accent text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tất cả ({AVAILABLE_FORM_VARIABLES.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveVariableCategory('STUDENT')}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                  activeVariableCategory === 'STUDENT'
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Sinh viên (10)
              </button>
              <button
                type="button"
                onClick={() => setActiveVariableCategory('ACHIEVEMENT')}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                  activeVariableCategory === 'ACHIEVEMENT'
                    ? 'bg-amber-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Thành tích (4)
              </button>
              <button
                type="button"
                onClick={() => setActiveVariableCategory('SYSTEM')}
                className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                  activeVariableCategory === 'SYSTEM'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Đợt & Ngày (4)
              </button>
            </div>

            {/* Danh sách các biến */}
            <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
              {filteredVariables.map((v) => {
                let badgeColor = 'bg-blue-50 border-blue-200 text-blue-900 hover:bg-blue-100';
                if (v.category === 'ACHIEVEMENT') {
                  badgeColor = 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100';
                } else if (v.category === 'SYSTEM') {
                  badgeColor =
                    'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100';
                }

                return (
                  <div
                    key={v.key}
                    onClick={() => insertVariableToCanvas(v)}
                    className={`group flex cursor-pointer items-center justify-between rounded-lg border p-2 text-xs transition-all ${badgeColor}`}
                    title={`Click để chèn ${v.key} vào vị trí con trỏ hoặc sao chép`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <Tag className="size-3 shrink-0 opacity-60" />
                        <span className="font-bold">{v.label}</span>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10.5px] text-slate-600">
                        {v.key}
                      </div>
                    </div>
                    <span className="group-hover:bg-accent shrink-0 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold shadow-2xs transition-colors group-hover:text-white">
                      + Chèn
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ĐỊNH DẠNG & THAO TÁC KHỐI ĐANG CHỌN */}
        {activeSidebarTab === 'STYLE' && (
          <div className="space-y-4">
            {activeBlock ? (
              <>
                {/* Định dạng chữ nhanh */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
                    Định dạng chữ
                  </label>
                  <div className="flex items-center gap-1.5">
                    <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                      <button
                        type="button"
                        title="In đậm (Ctrl+B)"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeRichCommand('bold');
                        }}
                        className="hover:text-accent cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:shadow-xs"
                      >
                        <Bold className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="In nghiêng (Ctrl+I)"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeRichCommand('italic');
                        }}
                        className="hover:text-accent cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:shadow-xs"
                      >
                        <Italic className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Gạch chân (Ctrl+U)"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeRichCommand('underline');
                        }}
                        className="hover:text-accent cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:shadow-xs"
                      >
                        <Underline className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Xóa định dạng"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeRichCommand('removeFormat');
                        }}
                        className="cursor-pointer rounded px-2 py-1 text-slate-700 hover:bg-white hover:text-red-600 hover:shadow-xs"
                      >
                        <RemoveFormatting className="size-3.5" />
                      </button>
                    </div>

                    {/* Dropdown cỡ chữ */}
                    <select
                      value={activeBlock.style.fontSize}
                      onChange={(e) => handleFontSizeChange(Number(e.target.value))}
                      className="h-8 flex-1 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-700 outline-none"
                    >
                      <option value={10}>10 pt</option>
                      <option value={11}>11 pt</option>
                      <option value={12}>12 pt (Chuẩn)</option>
                      <option value={13}>13 pt</option>
                      <option value={14}>14 pt</option>
                      <option value={15}>15 pt</option>
                      <option value={16}>16 pt</option>
                      <option value={18}>18 pt</option>
                    </select>
                  </div>
                </div>

                {/* Căn lề khối */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
                    Căn lề khối
                  </label>
                  <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      title="Căn lề trái"
                      onClick={() => updateActiveBlockStyle({ align: 'left' })}
                      className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
                        activeBlock.style.align === 'left'
                          ? 'text-accent bg-white font-bold shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <AlignLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      title="Căn lề giữa"
                      onClick={() => updateActiveBlockStyle({ align: 'center' })}
                      className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
                        activeBlock.style.align === 'center'
                          ? 'text-accent bg-white font-bold shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <AlignCenter className="size-4" />
                    </button>
                    <button
                      type="button"
                      title="Căn lề phải"
                      onClick={() => updateActiveBlockStyle({ align: 'right' })}
                      className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
                        activeBlock.style.align === 'right'
                          ? 'text-accent bg-white font-bold shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <AlignRight className="size-4" />
                    </button>
                    <button
                      type="button"
                      title="Căn đều hai bên"
                      onClick={() => updateActiveBlockStyle({ align: 'justify' })}
                      className={`flex cursor-pointer items-center justify-center rounded py-1.5 transition-all ${
                        activeBlock.style.align === 'justify'
                          ? 'text-accent bg-white font-bold shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <AlignJustify className="size-4" />
                    </button>
                  </div>
                </div>

                {/* Khoảng cách lề (px) */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
                    Khoảng cách lề (px)
                  </label>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                      <span className="text-[11px] text-slate-500">Trên:</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={activeBlock.style.marginTop ?? 0}
                        onChange={(e) =>
                          updateActiveBlockStyle({ marginTop: Number(e.target.value) })
                        }
                        className="w-12 bg-transparent text-right font-bold text-slate-800 outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                      <span className="text-[11px] text-slate-500">Dưới:</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={activeBlock.style.marginBottom ?? 0}
                        onChange={(e) =>
                          updateActiveBlockStyle({ marginBottom: Number(e.target.value) })
                        }
                        className="w-12 bg-transparent text-right font-bold text-slate-800 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Thứ tự & Thao tác khối */}
                <div className="border-t border-slate-100 pt-3">
                  <label className="mb-1.5 block text-[11px] font-bold text-slate-700 uppercase">
                    Thứ tự & Thao tác khối
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={activeBlockIndex <= 0}
                      onClick={() => moveBlock(activeBlockIndex, 'UP')}
                      className="h-8 cursor-pointer text-slate-700"
                      title="Di chuyển lên trên"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={activeBlockIndex >= blocks.length - 1}
                      onClick={() => moveBlock(activeBlockIndex, 'DOWN')}
                      className="h-8 cursor-pointer text-slate-700"
                      title="Di chuyển xuống dưới"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => duplicateBlock(activeBlock, activeBlockIndex)}
                      className="h-8 cursor-pointer text-slate-700"
                      title="Nhân bản khối này"
                    >
                      <Copy className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => deleteBlock(activeBlock.id)}
                      className="h-8 cursor-pointer text-red-600 hover:border-red-300 hover:bg-red-50"
                      title="Xóa khối này"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                Nhấp vào một khối bất kỳ trên tờ đơn để bắt đầu chỉnh sửa định dạng.
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Modal Popup xác nhận khôi phục mẫu chuẩn (thay thế browser alert/confirm) */}
      <ConfirmationModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onConfirm={handleConfirmReset}
        variant="warning"
        title="Khôi phục mẫu đơn chuẩn"
        description="Bạn có chắc chắn muốn khôi phục lại mẫu đơn chuẩn theo Phụ lục 1? Các khối và nội dung tùy chỉnh hiện tại trên tờ đơn sẽ được thay thế bằng bố cục chuẩn."
        confirmText="Khôi phục ngay"
        cancelText="Hủy"
      />
    </div>
  );
}

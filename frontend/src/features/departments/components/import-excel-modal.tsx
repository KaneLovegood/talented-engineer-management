'use client';

import { FileSpreadsheet, Upload, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { importStudentsExcel } from '../api/departments.api';

interface ImportExcelModalProps {
  isOpen: boolean;
  majorCode: string;
  majorName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function ImportExcelModal({
  isOpen,
  majorCode,
  majorName,
  onClose,
  onSuccess,
}: ImportExcelModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) {
    return null;
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
        toast.error('Vui lòng chọn file Excel định dạng .xlsx hoặc .xls');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
        toast.error('Vui lòng chọn file Excel định dạng .xlsx hoặc .xls');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error('Vui lòng chọn file Excel cần import');
      return;
    }

    setIsUploading(true);
    try {
      const res = await importStudentsExcel(majorCode, selectedFile);
      if (res.importedCount > 0) {
        toast.success(`Đã import thành công ${res.importedCount} sinh viên vào ngành ${majorName}`);
        if (res.errors && res.errors.length > 0) {
          toast.warning(`Có ${res.errors.length} dòng dữ liệu bị bỏ qua do lỗi.`);
        }
        onSuccess();
        onClose();
      } else {
        toast.error('Không thể import sinh viên nào. Vui lòng kiểm tra lại định dạng file.');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Có lỗi xảy ra khi import danh sách sinh viên.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Import danh sách sinh viên
            </h2>
            <p className="text-xs text-slate-500">
              Ngành: {majorName} ({majorCode})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 p-6 text-center transition-colors hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx,.xls"
              className="hidden"
            />
            <FileSpreadsheet className="mb-2 size-8 text-slate-400" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {selectedFile ? selectedFile.name : 'Nhấp hoặc kéo thả file Excel vào đây'}
            </p>
            <p className="text-[11px] text-slate-400">Định dạng hỗ trợ: .xlsx, .xls</p>
          </div>

          <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
            <p className="mb-1 font-medium text-slate-800 dark:text-slate-200">
              Cột dữ liệu yêu cầu:
            </p>
            <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              STT | MSSV | Họ tên | Lớp | Năm sinh | Giới tính | Quê Quán | Số điện thoại
            </p>
            <p className="mt-1.5 text-[11px] text-slate-400">
              * Hệ thống tự động nhận diện tiêu đề cột tương ứng.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isUploading}
            >
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleUpload}
              disabled={isUploading || !selectedFile}
              className="gap-1.5"
            >
              <Upload className="size-3.5" />
              {isUploading ? 'Đang import...' : 'Tiến hành Import'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import {
  Award,
  Calculator,
  Edit2,
  Globe,
  Layers,
  Scale,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { AchievementType } from '@/features/achievements/types/achievement.types';
import { LanguageCatalogTab } from './tabs/language-catalog-tab';
import { LanguageFormTab } from './tabs/language-form-tab';
import { LanguageNormalizationTab } from './tabs/language-normalization-tab';
import { LanguageConversionCalculatorModal } from './components/language-conversion-calculator-modal';

interface LanguageCertificateWorkspaceProps {
  selectedType: AchievementType;
  canManage: boolean;
  isBusy: boolean;
  hasUnpublishedChanges: boolean;
  onOpenEditTypeDialog: () => void;
  onOpenDeleteTypeDialog: () => void;
  onUpdateType: (input: Partial<AchievementType>) => void;
  onPublishSchema: () => void;
}

export function LanguageCertificateWorkspace({
  selectedType,
  canManage,
  isBusy,
  hasUnpublishedChanges,
  onOpenEditTypeDialog,
  onOpenDeleteTypeDialog,
  onUpdateType,
  onPublishSchema,
}: LanguageCertificateWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'CATALOG' | 'NORMALIZATION' | 'FORM'>('CATALOG');
  const [showCalculator, setShowCalculator] = useState(false);

  return (
    <div className="space-y-6">
      {/* Top Workspace Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between border-b pb-4 mb-5 gap-3">
          <div>
            <h3 className="font-bold text-2xl text-slate-900 mt-1 flex items-center gap-2.5">
              <Globe className="size-6 text-[#002b6b]" />
              {selectedType.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Không gian quản trị tích hợp: Định nghĩa danh mục chứng chỉ con, giới hạn và ma trận quy đổi Bậc chuẩn hóa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowCalculator(true)}
              className="h-9 text-xs border-[#002b6b]/30 bg-[#edf3ff] text-[#002b6b] hover:bg-[#d9e6ff] font-bold shadow-2xs"
            >
              <Calculator className="size-3.5 mr-1.5" /> Máy tính quy đổi điểm
            </Button>

            {canManage && (
              <>
                <Button
                  variant="outline"
                  onClick={onOpenEditTypeDialog}
                  className="h-9 text-xs border-slate-300 text-slate-700 hover:bg-slate-100"
                >
                  <Edit2 className="size-3.5 mr-1.5" /> Chỉnh sửa thông tin
                </Button>

                <Button
                  variant="outline"
                  onClick={onOpenDeleteTypeDialog}
                  className="h-9 text-xs border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300"
                >
                  <Trash2 className="size-3.5 mr-1.5" /> Xóa loại
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('CATALOG')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'CATALOG'
                ? 'bg-[#002b6b] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <Layers className="size-4" /> 1. Ngôn ngữ & Chứng chỉ con
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('NORMALIZATION')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'NORMALIZATION'
                ? 'bg-[#002b6b] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <Scale className="size-4" /> 2. Chuẩn hóa & Quy đổi
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('FORM')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'FORM'
                ? 'bg-[#002b6b] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            <Award className="size-4" /> 3. Thuộc tính & Form
          </button>
        </div>
      </div>

      {/* Tab Contents */}
      {activeTab === 'CATALOG' && <LanguageCatalogTab canManage={canManage} />}

      {activeTab === 'NORMALIZATION' && (
        <LanguageNormalizationTab
          canManage={canManage}
          onOpenCalculator={() => setShowCalculator(true)}
        />
      )}

      {activeTab === 'FORM' && (
        <LanguageFormTab
          selectedType={selectedType}
          canManage={canManage}
          isBusy={isBusy}
          hasUnpublishedChanges={hasUnpublishedChanges}
          onUpdateType={onUpdateType}
          onPublishSchema={onPublishSchema}
        />
      )}

      {/* Language Conversion Calculator Modal */}
      <LanguageConversionCalculatorModal
        isOpen={showCalculator}
        onClose={() => setShowCalculator(false)}
      />
    </div>
  );
}

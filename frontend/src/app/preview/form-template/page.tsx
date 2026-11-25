'use client';

import { useSearchParams } from 'next/navigation';
import React, { Suspense } from 'react';

import { DetailSkeleton } from '@/components/ui/skeleton';
import { DashboardProviders } from '@/features/dashboard/components/dashboard-providers';
import { ReuseFormTemplatePreview } from '@/features/scoring/components/scoring-criteria/reuse/reuse-form-template-preview';

function FormTemplatePreviewContent() {
  const searchParams = useSearchParams();
  const sourceRuleSetId = searchParams.get('sourceRuleSetId') ?? '';
  const sourceVersionId = searchParams.get('sourceVersionId') ?? undefined;
  const sourceName = searchParams.get('name') ?? '';

  return (
    <div className="min-h-screen bg-slate-100/80 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <ReuseFormTemplatePreview
          sourceRuleSetId={sourceRuleSetId}
          sourceVersionId={sourceVersionId}
          sourceName={sourceName}
          fullPage={true}
        />
      </div>
    </div>
  );
}

export default function FormTemplatePreviewPage() {
  return (
    <DashboardProviders>
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-100/80 p-6 sm:p-10">
            <div className="mx-auto max-w-5xl">
              <DetailSkeleton label="Đang tải mẫu đơn xét tuyển..." />
            </div>
          </div>
        }
      >
        <FormTemplatePreviewContent />
      </Suspense>
    </DashboardProviders>
  );
}

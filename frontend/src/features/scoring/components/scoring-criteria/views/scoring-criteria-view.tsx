'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  CreateRuleSetInput,
  ScoringRuleSet,
  ScoringRuleSetListResponse,
} from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import { SystemTemplateSetup } from '../setup/system-template-setup';
import type { WizardStep } from '../setup/wizard/wizard.types';
import {
  buildWizardUrl,
  parseWizardStepParam,
  shouldResumeInCreateWizard,
} from '../setup/wizard/wizard-routing';
import { RuleSetDetailView } from './rule-set-detail/rule-set-detail-view';
import { ScoringCriteriaReuseView } from './scoring-criteria-reuse-view';
import { ScoringCriteriaCreateView, ScoringCriteriaManagerList } from './scoring-criteria-subviews';
import { SystemTemplatesLibraryView } from './system-templates-library-view';

export function ScoringCriteriaView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, canCreate, canUpdate, canDelete, canRead } = useRbac();

  const actionParam = searchParams.get('action') ?? searchParams.get('mode');
  const templateKindParam = searchParams.get('templateKind') ?? searchParams.get('type');
  const cohortParam = searchParams.get('cohort') ?? searchParams.get('applicableCohort');
  const systemTemplateIdParam = searchParams.get('systemTemplateId');
  const sourceRuleSetIdParam = searchParams.get('sourceRuleSetId');
  const libraryTemplateIdParam = searchParams.get('libraryTemplateId');
  const openDesignerParam = searchParams.get('openDesigner') === 'true';
  const nameParam = searchParams.get('name') ?? searchParams.get('ruleSetName');
  const descriptionParam = searchParams.get('description');
  const facultyCodeParam = searchParams.get('facultyCode');
  const majorCodeParam = searchParams.get('majorCode');
  const ruleSetIdParam = searchParams.get('ruleSetId') ?? searchParams.get('id');
  const versionIdParam = searchParams.get('versionId');
  const stepParam = parseWizardStepParam(searchParams.get('step'));

  const [route, setRoute] = useState<
    | { mode: 'list' }
    | {
        mode: 'create';
        ruleSetId?: string;
        versionId?: string;
        step?: WizardStep;
        systemTemplateId?: string;
        sourceRuleSetId?: string;
        libraryTemplateId?: string;
        templateKind?: CreateRuleSetInput['templateKind'];
        applicableCohort?: string;
        facultyCode?: string;
        majorCode?: string;
        name?: string;
        description?: string;
      }
    | { mode: 'manage'; ruleSetId?: string; versionId?: string }
    | { mode: 'reuse'; ruleSetId?: string; versionId?: string }
    | { mode: 'system-template-create' }
    | { mode: 'system-template-manage'; ruleSetId: string; versionId?: string }
  >(() => {
    if (actionParam === 'reuse' && (ruleSetIdParam || versionIdParam)) {
      return {
        mode: 'reuse',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      };
    }
    if (actionParam === 'create') {
      return {
        mode: 'create',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
        step: stepParam,
        systemTemplateId: systemTemplateIdParam ?? undefined,
        sourceRuleSetId: sourceRuleSetIdParam ?? undefined,
        libraryTemplateId: libraryTemplateIdParam ?? undefined,
        templateKind: (templateKindParam as CreateRuleSetInput['templateKind']) ?? undefined,
        applicableCohort: cohortParam ?? undefined,
        facultyCode: facultyCodeParam ?? undefined,
        majorCode: majorCodeParam ?? undefined,
        name: nameParam ?? undefined,
        description: descriptionParam ?? undefined,
      };
    }
    if (actionParam === 'manage' || ruleSetIdParam || versionIdParam) {
      return {
        mode: 'manage',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      };
    }
    return { mode: 'list' };
  });

  useEffect(() => {
    if (actionParam === 'reuse' && (ruleSetIdParam || versionIdParam)) {
      setRoute({
        mode: 'reuse',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      });
    } else if (actionParam === 'create') {
      setRoute({
        mode: 'create',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
        step: stepParam,
        systemTemplateId: systemTemplateIdParam ?? undefined,
        sourceRuleSetId: sourceRuleSetIdParam ?? undefined,
        libraryTemplateId: libraryTemplateIdParam ?? undefined,
        templateKind: (templateKindParam as CreateRuleSetInput['templateKind']) ?? undefined,
        applicableCohort: cohortParam ?? undefined,
        facultyCode: facultyCodeParam ?? undefined,
        majorCode: majorCodeParam ?? undefined,
        name: nameParam ?? undefined,
        description: descriptionParam ?? undefined,
      });
    } else if (actionParam === 'manage' || ruleSetIdParam || versionIdParam) {
      setRoute({
        mode: 'manage',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      });
    } else if (!actionParam && !ruleSetIdParam && !versionIdParam) {
      setRoute((prev) =>
        prev.mode === 'create' || prev.mode === 'manage' || prev.mode === 'reuse'
          ? { mode: 'list' }
          : prev,
      );
    }
  }, [
    actionParam,
    ruleSetIdParam,
    versionIdParam,
    stepParam,
    systemTemplateIdParam,
    sourceRuleSetIdParam,
    libraryTemplateIdParam,
    templateKindParam,
    cohortParam,
    nameParam,
    descriptionParam,
    facultyCodeParam,
    majorCodeParam,
  ]);

  const tabParam = searchParams.get('tab');
  const activeMainTab: 'all' | 'active' | 'draft' | 'inactive' | 'definitions' =
    tabParam === 'active' ||
    tabParam === 'draft' ||
    tabParam === 'inactive' ||
    tabParam === 'definitions'
      ? tabParam
      : 'all';

  const handleMainTabChange = (tab: 'all' | 'active' | 'draft' | 'inactive' | 'definitions') => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'all') {
      params.delete('tab');
    } else {
      params.set('tab', tab);
    }
    const query = params.toString();
    router.replace(`/dashboard/scoring${query ? `?${query}` : ''}`);
  };

  const mainTabs = [
    { dotColor: null, key: 'all', label: 'Tất cả' },
    { dotColor: 'bg-emerald-500', key: 'active', label: 'Đang hoạt động' },
    { dotColor: 'bg-amber-500', key: 'draft', label: 'Bản nháp' },
    { dotColor: 'bg-slate-400', key: 'inactive', label: 'Dừng hoạt động' },
    { dotColor: null, key: 'definitions', label: 'Thư viện mẫu' },
  ] as const;

  const mainTabNav = (
    <div
      className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible"
      aria-label="Danh sách bộ tiêu chí"
      role="tablist"
    >
      {mainTabs.map((mainTab) => {
        const isSelected = activeMainTab === mainTab.key;
        return (
          <button
            key={mainTab.key}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => handleMainTabChange(mainTab.key)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all sm:gap-2 sm:px-3.5 ${
              isSelected
                ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
            }`}
          >
            {mainTab.dotColor && (
              <span
                className={`size-2 shrink-0 rounded-full ${
                  isSelected ? 'ring-2 ring-white/60' : ''
                } ${mainTab.dotColor}`}
              />
            )}
            <span>{mainTab.label}</span>
          </button>
        );
      })}
    </div>
  );

  if (user?.roleCodes?.includes('STUDENT')) {
    return (
      <AccessDeniedView
        title="Truy cập bị từ chối"
        message="Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí."
      />
    );
  }

  const hasReadPermission = canRead('CRITERIA');
  const canCreateCriteria = canCreate('CRITERIA');
  const canUpdateCriteria = canUpdate('CRITERIA');
  const canDeleteCriteria = canDelete('CRITERIA');
  const canDeactivateCriteria = canUpdateCriteria;
  const canManageSystemTemplates = canCreateCriteria;

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const openWizardRoute = (ruleSetId: string, versionId?: string) => {
    router.replace(buildWizardUrl({ ruleSetId, versionId }));
    setRoute({ mode: 'create', ruleSetId, versionId });
  };

  const openActivatedManageRoute = (ruleSetId: string, versionId?: string) => {
    const versionQuery = versionId ? `&versionId=${encodeURIComponent(versionId)}` : '';
    router.replace(
      `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(ruleSetId)}${versionQuery}`,
    );
    setRoute({ mode: 'manage', ruleSetId, versionId });
  };

  if (route.mode === 'create') {
    if (route.ruleSetId ? !canCreateCriteria && !canUpdateCriteria : !canCreateCriteria) {
      return <AccessDeniedView />;
    }
    return (
      <ScoringCriteriaCreateView
        initialRuleSetId={route.ruleSetId}
        initialVersionId={route.versionId}
        initialStep={route.step}
        initialSystemTemplateId={route.systemTemplateId}
        initialSourceRuleSetId={route.sourceRuleSetId}
        initialLibraryTemplateId={route.libraryTemplateId}
        initialTemplateKind={route.templateKind}
        initialApplicableCohort={route.applicableCohort}
        initialFacultyCode={route.facultyCode}
        initialMajorCode={route.majorCode}
        initialName={route.name}
        initialDescription={route.description}
        onCancel={() => {
          if (
            actionParam === 'create' ||
            ruleSetIdParam ||
            versionIdParam ||
            Boolean(route.ruleSetId) ||
            Boolean(stepParam) ||
            libraryTemplateIdParam ||
            sourceRuleSetIdParam ||
            systemTemplateIdParam
          ) {
            router.replace('/dashboard/scoring');
          }
          setRoute({ mode: 'list' });
        }}
        onActivated={openActivatedManageRoute}
        onNonResumableDraft={openActivatedManageRoute}
        onCreated={async (ruleSet) => {
          await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
          openActivatedManageRoute(ruleSet.id, ruleSet.latestVersion?.id);
        }}
      />
    );
  }

  if (route.mode === 'manage') {
    return (
      <RuleSetDetailView
        key={`${route.ruleSetId}-${route.versionId ?? 'default'}`}
        initialRuleSetId={route.ruleSetId}
        initialVersionId={route.versionId}
        initialOpenDesigner={openDesignerParam}
        initialOpenShare={
          searchParams.get('modal') === 'share' || searchParams.get('openShare') === 'true'
        }
        onResumeDraftWizard={openWizardRoute}
        onOpenReuse={(ruleSetId, versionId) => {
          router.push(
            `/dashboard/scoring?action=reuse&ruleSetId=${encodeURIComponent(ruleSetId)}&versionId=${encodeURIComponent(versionId)}`,
          );
          setRoute({ mode: 'reuse', ruleSetId, versionId });
        }}
        onExit={() => {
          router.replace('/dashboard/scoring');
          setRoute({ mode: 'list' });
        }}
      />
    );
  }

  if (route.mode === 'reuse' && route.versionId) {
    return (
      <ScoringCriteriaReuseView
        key={`${route.ruleSetId}-${route.versionId}`}
        targetRuleSetId={route.ruleSetId}
        targetVersionId={route.versionId}
        onExit={() => {
          router.push(
            `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(route.ruleSetId ?? '')}&versionId=${encodeURIComponent(route.versionId ?? '')}`,
          );
          setRoute({ mode: 'manage', ruleSetId: route.ruleSetId, versionId: route.versionId });
        }}
        onCopied={async (copiedCount) => {
          await queryClient.invalidateQueries({
            predicate: (query) => query.queryKey[0] === 'scoring',
          });
          notification.success(`Đã sao chép ${copiedCount} tiêu chí vào phiên bản nháp.`);
          router.push(
            `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(route.ruleSetId ?? '')}&versionId=${encodeURIComponent(route.versionId ?? '')}`,
          );
          setRoute({ mode: 'manage', ruleSetId: route.ruleSetId, versionId: route.versionId });
        }}
      />
    );
  }

  if (route.mode === 'system-template-create') {
    if (!canManageSystemTemplates) {
      return <AccessDeniedView />;
    }
    return (
      <SystemTemplateSetup
        onCancel={() => setRoute({ mode: 'list' })}
        onCreated={async (template) => {
          await queryClient.invalidateQueries({
            queryKey: scoringQueryKeys.systemTemplates(),
          });
          setRoute({
            mode: 'system-template-manage',
            ruleSetId: template.id,
          });
        }}
      />
    );
  }

  if (route.mode === 'system-template-manage') {
    return (
      <RuleSetDetailView
        key={`${route.ruleSetId}-${route.versionId ?? 'default'}`}
        initialRuleSetId={route.ruleSetId}
        initialVersionId={route.versionId}
        initialOpenShare={
          searchParams.get('modal') === 'share' || searchParams.get('openShare') === 'true'
        }
        isSystemTemplate
        onOpenReuse={(ruleSetId, versionId) => {
          router.push(
            `/dashboard/scoring?action=reuse&ruleSetId=${encodeURIComponent(ruleSetId)}&versionId=${encodeURIComponent(versionId)}`,
          );
          setRoute({ mode: 'reuse', ruleSetId, versionId });
        }}
        onExit={() => setRoute({ mode: 'list' })}
      />
    );
  }

  if (activeMainTab === 'definitions') {
    return (
      <SystemTemplatesLibraryView
        topNav={mainTabNav}
        canCreate={canCreateCriteria}
        canManageSystemTemplates={canManageSystemTemplates}
        onCreate={(systemTemplateId) => setRoute({ mode: 'create', systemTemplateId })}
        onManageSystemTemplate={(ruleSetId) =>
          setRoute({ mode: 'system-template-manage', ruleSetId })
        }
        onCreateSystemTemplate={() => setRoute({ mode: 'system-template-create' })}
      />
    );
  }

  const statusTab: 'PUBLISHED' | 'DRAFT' | 'INACTIVE' | 'ALL' =
    activeMainTab === 'all'
      ? 'ALL'
      : activeMainTab === 'draft'
        ? 'DRAFT'
        : activeMainTab === 'inactive'
          ? 'INACTIVE'
          : 'PUBLISHED';

  const findCachedRuleSet = (ruleSetId: string, versionId?: string): ScoringRuleSet | undefined => {
    const isFresh = (queryKey: readonly unknown[]) =>
      typeof queryClient.getQueryState === 'function'
        ? queryClient.getQueryState(queryKey)?.isInvalidated !== true
        : true;

    const listEntries =
      typeof queryClient.getQueriesData === 'function'
        ? queryClient.getQueriesData<ScoringRuleSetListResponse>({
            queryKey: scoringQueryKeys.ruleSetsRoot(),
          })
        : [];
    const findByIdInList = (wantFresh: boolean) =>
      listEntries
        .filter(([key]) => isFresh(key) === wantFresh)
        .flatMap(([, data]) => data?.items ?? [])
        .find((item) => item.id === ruleSetId);

    const directKey =
      typeof scoringQueryKeys.ruleSet === 'function' ? scoringQueryKeys.ruleSet(ruleSetId) : null;
    const direct =
      directKey && typeof queryClient.getQueryData === 'function'
        ? queryClient.getQueryData<ScoringRuleSet>(directKey)
        : undefined;
    const validDirect = direct?.id === ruleSetId ? direct : undefined;
    const directFresh = directKey ? isFresh(directKey) : false;

    const cached =
      findByIdInList(true) ??
      (directFresh ? validDirect : undefined) ??
      findByIdInList(false) ??
      validDirect;

    if (!cached || (versionId && cached.latestVersion?.id !== versionId)) {
      return undefined;
    }
    return cached;
  };

  return (
    <ScoringCriteriaManagerList
      topNav={mainTabNav}
      statusTab={statusTab}
      canCreate={canCreateCriteria}
      canDeactivate={canDeactivateCriteria}
      canDelete={canDeleteCriteria}
      canManage={canUpdateCriteria}
      onCopyRuleSet={(ruleSet) => setRoute({ mode: 'create', sourceRuleSetId: ruleSet.id })}
      onCreate={(systemTemplateId) => setRoute({ mode: 'create', systemTemplateId })}
      onManage={(ruleSetId, versionId) => {
        const cached = findCachedRuleSet(ruleSetId, versionId);
        if (
          shouldResumeInCreateWizard({
            isManageable:
              (canCreateCriteria || canUpdateCriteria) && cached?.isManageable !== false,
            ruleSet: cached,
          })
        ) {
          openWizardRoute(ruleSetId, versionId);
          return;
        }
        setRoute({ mode: 'manage', ruleSetId, versionId });
      }}
      canManageSystemTemplates={canManageSystemTemplates}
      onCreateSystemTemplate={() => setRoute({ mode: 'system-template-create' })}
      onManageSystemTemplate={(ruleSetId) =>
        setRoute({ mode: 'system-template-manage', ruleSetId })
      }
    />
  );
}

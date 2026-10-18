import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { RuleSetSetup } from './rule-set-setup';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const mocks = vi.hoisted(() => ({
  loaded: false,
  createRuleSet: vi.fn().mockResolvedValue({ id: 'created' }),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: string[] }) =>
    options.queryKey.includes('coordinators')
      ? { data: [], isPending: false }
      : {
          isSuccess: mocks.loaded,
          isPending: !mocks.loaded,
          data: mocks.loaded
            ? {
                faculties: [{ code: 'FIT', name: 'Faculty of IT' }],
                majors: [
                  { code: 'SI', name: 'Information Systems', facultyCode: 'FIT' },
                  { code: 'SE', name: 'Software Engineering', facultyCode: 'FIT' },
                ],
              }
            : undefined,
        },
}));
vi.mock('@/features/auth/components/auth-session-provider', () => ({
  useAuthSession: () => ({ user: { name: 'Staff', roleCodes: [] } }),
}));
vi.mock('@/features/programs/hooks/programs.queries', () => ({
  programCreationOptionsQueryOptions: () => ({ queryKey: ['organization-options'] }),
}));
vi.mock('@/features/scoring/hooks/scoring.queries', () => ({
  ruleSetCoordinatorsQueryOptions: () => ({ queryKey: ['coordinators'] }),
}));
vi.mock('@/features/scoring/api/scoring.api', () => ({
  createRuleSet: mocks.createRuleSet,
  scoringErrorMessage: String,
  updateRuleSet: vi.fn(),
}));
vi.mock('../dialogs/select-coordinators-dialog', () => ({
  SelectCoordinatorsDialog: () => null,
}));
vi.mock('@/lib/notification', () => ({ notification: { success: vi.fn() } }));

it('preserves the program major while organization options load and submits that major', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const render = () => (
    <RuleSetSetup
      initialFacultyCode="FIT"
      initialMajorCode="SE"
      initialName="Promotion criteria"
      initialApplicableCohort="18"
      initialTemplateKind="PROMOTION"
    />
  );
  try {
    await act(async () => root.render(render()));
    mocks.loaded = true;
    await act(async () => root.render(render()));
    const majorSelect = container.querySelector('select')!;
    expect(majorSelect.value).toBe('SE');
    await act(async () => {
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mocks.createRuleSet).toHaveBeenCalledWith(
      expect.objectContaining({
        majorCode: 'SE',
        majorName: 'Software Engineering',
        managingDepartment: 'Faculty of IT',
        templateKind: 'PROMOTION',
      }),
    );
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

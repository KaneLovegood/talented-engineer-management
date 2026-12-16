import {
  allowedActionsForApplication,
  allowedDecisionsFrom,
  confirmTargetForCycleType,
  isConfirmedApplicationStatus,
  isCycleOpenForStaff,
} from '../../../src/achievements/application-transitions';

describe('application-transitions', () => {
  describe('allowedDecisionsFrom', () => {
    it('allows all three conclusions from PENDING and NEEDS_SUPPLEMENT', () => {
      expect(allowedDecisionsFrom('PENDING')).toEqual(['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED']);
      expect(allowedDecisionsFrom('NEEDS_SUPPLEMENT')).toEqual([
        'APPROVED',
        'NEEDS_SUPPLEMENT',
        'REJECTED',
      ]);
    });

    it('allows fixing a REJECTED conclusion to APPROVED', () => {
      expect(allowedDecisionsFrom('REJECTED')).toEqual(['APPROVED']);
    });

    it('allows fixing an unconfirmed APPROVED conclusion', () => {
      expect(allowedDecisionsFrom('APPROVED')).toEqual(['NEEDS_SUPPLEMENT', 'REJECTED']);
    });

    it('returns null for confirmed statuses so conclusion edits require undo first', () => {
      expect(allowedDecisionsFrom('CLASS_ASSIGNED')).toBeNull();
      expect(allowedDecisionsFrom('CONTINUED')).toBeNull();
      expect(allowedDecisionsFrom('COMPLETED')).toBeNull();
    });

    it('returns an empty list for drafts', () => {
      expect(allowedDecisionsFrom('DRAFT')).toEqual([]);
    });
  });

  describe('confirmTargetForCycleType', () => {
    it('maps each cycle type to its own confirmation status', () => {
      expect(confirmTargetForCycleType('ADMISSION')).toBe('CLASS_ASSIGNED');
      expect(confirmTargetForCycleType('SUPPLEMENTARY_RECRUITMENT')).toBe('CLASS_ASSIGNED');
      expect(confirmTargetForCycleType('PROMOTION')).toBe('CONTINUED');
      expect(confirmTargetForCycleType('COMPLETION')).toBe('COMPLETED');
    });
  });

  describe('isConfirmedApplicationStatus', () => {
    it('detects confirmation statuses', () => {
      expect(isConfirmedApplicationStatus('CLASS_ASSIGNED')).toBe(true);
      expect(isConfirmedApplicationStatus('APPROVED')).toBe(false);
      expect(isConfirmedApplicationStatus('PENDING')).toBe(false);
    });
  });

  describe('allowedActionsForApplication', () => {
    it('treats a confirmed outcome as decided while status stays APPROVED', () => {
      expect(
        allowedActionsForApplication({
          cycleType: 'ADMISSION',
          hasUndoableTransition: true,
          status: 'APPROVED',
          outcomeStatus: 'CLASS_ASSIGNED',
        }),
      ).toEqual(['UNDO']);
    });
    it('offers decisions for pending applications without undo', () => {
      expect(
        allowedActionsForApplication({
          cycleType: 'ADMISSION',
          hasUndoableTransition: false,
          status: 'PENDING',
        }),
      ).toEqual(['DECIDE_APPROVED', 'DECIDE_NEEDS_SUPPLEMENT', 'DECIDE_REJECTED']);
    });

    it('defers roster outcomes until cycle closure', () => {
      expect(
        allowedActionsForApplication({
          cycleType: 'PROMOTION',
          hasUndoableTransition: false,
          status: 'APPROVED',
        }),
      ).toEqual(['DECIDE_NEEDS_SUPPLEMENT', 'DECIDE_REJECTED']);
    });

    it('offers confirmation for approved admission applications', () => {
      expect(
        allowedActionsForApplication({
          cycleType: 'ADMISSION',
          hasUndoableTransition: false,
          status: 'APPROVED',
        }),
      ).toEqual(['DECIDE_NEEDS_SUPPLEMENT', 'DECIDE_REJECTED', 'CONFIRM_OUTCOME']);
    });

    it('offers only undo for confirmed applications', () => {
      expect(
        allowedActionsForApplication({
          cycleType: 'ADMISSION',
          hasUndoableTransition: true,
          status: 'CLASS_ASSIGNED',
        }),
      ).toEqual(['UNDO']);
    });

    it('adds undo when an undoable transition exists', () => {
      expect(
        allowedActionsForApplication({
          cycleType: 'ADMISSION',
          hasUndoableTransition: true,
          status: 'REJECTED',
        }),
      ).toEqual(['DECIDE_APPROVED', 'UNDO']);
    });
  });

  describe('isCycleOpenForStaff', () => {
    it('allows review only while the cycle is in progress', () => {
      const past = new Date(Date.now() - 1000).toISOString();
      const future = new Date(Date.now() + 1000).toISOString();
      expect(isCycleOpenForStaff({ applicationStartAt: past, status: 'DRAFT' })).toBe(false);
      expect(isCycleOpenForStaff({ applicationStartAt: future, status: 'IN_PROGRESS' })).toBe(
        false,
      );
      expect(isCycleOpenForStaff({ applicationStartAt: past, status: 'IN_PROGRESS' })).toBe(true);
      expect(isCycleOpenForStaff({ applicationStartAt: past, status: 'ENDED' })).toBe(false);
      expect(isCycleOpenForStaff({ status: 'IN_PROGRESS' })).toBe(true);
    });
  });
});

import { Building2, GraduationCap, Settings, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';

import {
  type DynamicResourceItem,
  type MatrixGroupItem,
  RESOURCE_INFO,
  RESOURCE_MENU_ORDER,
} from '../components/permission-matrix-meta';
import type { PermissionDefinition, RbacAction, RbacResource } from '../types/roles.types';

export function usePermissionMatrixResources(catalog: PermissionDefinition[] = []) {
  const dynamicResources: DynamicResourceItem[] = useMemo(() => {
    const map = new Map<string, { actions: RbacAction[]; description: string; label: string }>();
    for (const p of catalog) {
      if (p.resource === 'ACHIEVEMENT') {
        continue;
      }
      if (!map.has(p.resource)) {
        const info = RESOURCE_INFO[p.resource] || {
          label: p.resource,
          description: p.description || '',
        };
        map.set(p.resource, {
          label: info.label,
          description: info.description,
          actions: [],
        });
      }
      const entry = map.get(p.resource);
      if (entry && !entry.actions.includes(p.action)) {
        entry.actions.push(p.action);
      }
    }

    if (!map.has('PROPOSAL')) {
      map.set('PROPOSAL', {
        label: RESOURCE_INFO.PROPOSAL.label,
        description: RESOURCE_INFO.PROPOSAL.description,
        actions: ['READ', 'CREATE', 'APPROVE'],
      });
    }

    if (!map.has('FACULTY')) {
      map.set('FACULTY', {
        label: RESOURCE_INFO.FACULTY.label,
        description: RESOURCE_INFO.FACULTY.description,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
      });
    }

    if (!map.has('MAJOR')) {
      map.set('MAJOR', {
        label: RESOURCE_INFO.MAJOR.label,
        description: RESOURCE_INFO.MAJOR.description,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
      });
    }

    if (!map.has('STUDENT')) {
      map.set('STUDENT', {
        label: RESOURCE_INFO.STUDENT.label,
        description: RESOURCE_INFO.STUDENT.description,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
      });
    }

    if (!map.has('SYSTEM_CONFIG')) {
      map.set('SYSTEM_CONFIG', {
        label: RESOURCE_INFO.SYSTEM_CONFIG.label,
        description: RESOURCE_INFO.SYSTEM_CONFIG.description,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
      });
    }

    if (!map.has('SEO_CONFIG')) {
      map.set('SEO_CONFIG', {
        label: RESOURCE_INFO.SEO_CONFIG.label,
        description: RESOURCE_INFO.SEO_CONFIG.description,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
      });
    }

    if (map.size === 0) {
      for (const [key, val] of Object.entries(RESOURCE_INFO)) {
        map.set(key, {
          label: val.label,
          description: val.description,
          actions:
            key === 'PROGRAM_CYCLE'
              ? ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE']
              : key === 'PROPOSAL'
                ? ['READ', 'CREATE', 'APPROVE']
                : ['READ', 'CREATE', 'UPDATE', 'DELETE'],
        });
      }
    }

    return Array.from(map.entries())
      .map(([res, data]) => ({
        resource: res as RbacResource,
        ...data,
      }))
      .sort((a, b) => {
        const orderA = RESOURCE_MENU_ORDER[a.resource] ?? 99;
        const orderB = RESOURCE_MENU_ORDER[b.resource] ?? 99;
        return orderA - orderB;
      });
  }, [catalog]);

  const matrixGroups: MatrixGroupItem[] = useMemo(() => {
    const PROGRAM_RESOURCES = new Set([
      'PROGRAM',
      'PROGRAM_CYCLE',
      'PROPOSAL',
      'CRITERIA',
      'COORDINATOR',
    ]);
    const ACADEMIC_UNIT_RESOURCES = new Set(['FACULTY', 'MAJOR', 'STUDENT']);
    const CONFIG_RESOURCES = new Set(['SYSTEM_CONFIG', 'SEO_CONFIG']);

    const programList: DynamicResourceItem[] = [];
    const academicUnitList: DynamicResourceItem[] = [];
    const configList: DynamicResourceItem[] = [];
    const managementList: DynamicResourceItem[] = [];

    for (const item of dynamicResources) {
      if (PROGRAM_RESOURCES.has(item.resource)) {
        programList.push(item);
      } else if (ACADEMIC_UNIT_RESOURCES.has(item.resource)) {
        academicUnitList.push(item);
      } else if (CONFIG_RESOURCES.has(item.resource)) {
        configList.push(item);
      } else {
        managementList.push(item);
      }
    }

    return [
      {
        id: 'programs',
        label: 'Chương trình & Đào tạo',
        icon: GraduationCap,
        resources: programList,
      },
      {
        id: 'departments',
        label: 'Cơ cấu tổ chức',
        icon: Building2,
        resources: academicUnitList,
      },
      {
        id: 'configuration',
        label: 'Cấu hình hệ thống',
        icon: Settings,
        resources: configList,
      },
      {
        id: 'management',
        label: 'Quản trị hệ thống',
        icon: ShieldCheck,
        resources: managementList,
      },
    ];
  }, [dynamicResources]);

  return { dynamicResources, matrixGroups };
}

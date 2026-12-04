export interface StudentCohortCandidate {
  institutionalCode?: string | null;
  studentProfile?: {
    className?: string | null;
    cohort?: string | null;
    studentCode?: string | null;
  } | null;
}

/** Normalizes cohort values such as "18", "k18", or " K21 " into canonical "K18"/"K21". */
export function normalizeCohortCode(cohort?: string | null): string | null {
  if (!cohort) {
    return null;
  }
  const trimmed = cohort.trim().toUpperCase();
  if (!trimmed) {
    return null;
  }
  const digits = trimmed.replace(/^K/i, '');
  return digits ? `K${digits}` : trimmed;
}

/**
 * Resolves a student's canonical cohort code (e.g. "K18", "K21") using the same
 * priority as ApplicationLookupService so notification/email targeting matches
 * actual cycle eligibility 1-to-1.
 */
export function resolveStudentCohort(student: StudentCohortCandidate): string | null {
  const profile = student.studentProfile;

  // 1. Explicit cohort on studentProfile (primary source of truth)
  if (profile?.cohort) {
    const normalized = normalizeCohortCode(profile.cohort);
    if (normalized) {
      return normalized;
    }
  }

  // 2. Fallback to className (e.g. DHKTPM18ATT -> K18)
  const className = profile?.className?.trim();
  if (className) {
    const classMatch =
      /(?:DH)?[A-Z]+(\d{2})/i.exec(className) ||
      /K(\d+)/i.exec(className) ||
      /^(\d{2})/.exec(className);
    if (classMatch?.[1]) {
      return `K${classMatch[1]}`;
    }
  }

  // 3. Fallback to studentCode / institutionalCode (IUH rule: 22xxxxxx => 2022 => K18)
  const code = (profile?.studentCode || student.institutionalCode || '').trim();
  if (code) {
    const matchK = /^K(\d+)$/i.exec(code);
    if (matchK?.[1]) {
      return `K${matchK[1]}`;
    }
    if (/^\d{2}/.test(code)) {
      const prefix = Number.parseInt(code.slice(0, 2), 10);
      if (!Number.isNaN(prefix)) {
        const entryYear = 2000 + prefix;
        const cohortNum = 18 + (entryYear - 2022);
        if (cohortNum > 0) {
          return `K${cohortNum}`;
        }
      }
    }
  }

  return null;
}

/**
 * Returns true when a student belongs to the program's entry cohort.
 * If programCohortCode is empty/unset, allows all students (backward compatibility).
 */
export function matchesStudentCohort(
  student: StudentCohortCandidate,
  programCohortCode?: string | null,
): boolean {
  const targetCohort = normalizeCohortCode(programCohortCode);
  if (!targetCohort) {
    return true;
  }
  const studentCohort = resolveStudentCohort(student);
  return studentCohort === targetCohort;
}

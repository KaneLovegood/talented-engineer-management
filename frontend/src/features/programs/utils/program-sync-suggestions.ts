export interface ProgramClassItem {
  id: string;
  code: string;
}

export interface ProgramSyncSuggestions {
  isDescriptionMismatched?: boolean;
  mismatchedClasses: Array<{ id: string; code: string; suggestedCode: string }>;
  suggestedCode?: string;
  suggestedCohort?: string;
  suggestedDescription?: string;
  suggestedName?: string;
  targetCohort?: string;
}

export function extractCohortNumber(cohortInput: string): string | null {
  const cleaned = cohortInput.trim().replace(/^K/i, '');
  return /^[1-9][0-9]*$/.test(cleaned) ? cleaned : null;
}

export function extractCohortFromCode(code: string): string | null {
  const match = code.match(/(?:^|_)K([0-9]+)(?:_|$)/i) ?? code.match(/K([0-9]+)/i);
  return match ? match[1] : null;
}

export function extractCohortFromName(name: string): string | null {
  const match = name.match(/(?:khóa|khoá|k)[-\s:]*([0-9]+)/i);
  return match ? match[1] : null;
}

export function replaceCohortInName(name: string, targetCohort: string): string | null {
  if (!name.trim() || !targetCohort) {
    return null;
  }
  const match = name.match(/(?:khóa|khoá|k)[-\s:]*([0-9]+)/i);
  if (match) {
    return name.replace(
      /(khóa|khoá|k)([-\s:]*)([0-9]+)/i,
      (_m, p1, p2) => `${p1}${p2}${targetCohort}`,
    );
  }
  return null;
}

export function replaceCohortInCode(
  code: string,
  targetCohort: string,
  autoCode?: string,
): string | null {
  if (!targetCohort) {
    return null;
  }
  if (autoCode) {
    return autoCode;
  }
  const match = code.match(/(?:^|_)K[0-9]+/i);
  if (match) {
    return code.replace(/((?:^|_)K)[0-9]+/i, `$1${targetCohort}`);
  }
  return null;
}

export function deriveSuggestedClassCode(classCode: string, targetCohort: string): string | null {
  if (!classCode.trim() || !targetCohort) {
    return null;
  }
  // Standard format: DHKTPM21AKSTN -> prefix + cohort + letter/suffix
  const match = classCode.match(/^(.*?)([0-9]+)([A-Z].*)$/i);
  if (match) {
    const currentCohort = match[2];
    if (currentCohort !== targetCohort) {
      return `${match[1]}${targetCohort}${match[3]}`.toUpperCase();
    }
  }
  return null;
}

export function deriveProgramSuggestions(params: {
  classes?: ProgramClassItem[];
  code: string;
  cohortInput: string;
  description?: string;
  facultyCode?: string;
  facultyName?: string;
  initialCode?: string;
  initialCohort?: string;
  initialName?: string;
  majorCode?: string;
  majorName?: string;
  name: string;
  suggestedDescription?: string;
}): ProgramSyncSuggestions {
  const {
    classes = [],
    code,
    cohortInput,
    description,
    facultyCode,
    facultyName,
    initialCode,
    initialCohort,
    initialName,
    majorCode,
    majorName,
    name,
    suggestedDescription,
  } = params;

  const validCohortInput = extractCohortNumber(cohortInput);
  const cohortFromCode = extractCohortFromCode(code);
  const cohortFromName = extractCohortFromName(name);

  const cleanInitialCohort = initialCohort ? extractCohortNumber(initialCohort) : null;

  // Determine which change drove the difference
  let targetCohort = validCohortInput ?? undefined;
  let suggestedCohort: string | undefined;

  const cohortInputChanged = cleanInitialCohort !== null && validCohortInput !== cleanInitialCohort;
  const codeChanged = initialCode !== undefined && code !== initialCode;
  const nameChanged = initialName !== undefined && name !== initialName;

  if (cohortInputChanged) {
    // User specifically changed the Cohort input field
    targetCohort = validCohortInput ?? undefined;
  } else if (codeChanged && cohortFromCode && cohortFromCode !== validCohortInput) {
    // User specifically changed the Code to another cohort
    targetCohort = cohortFromCode;
    suggestedCohort = cohortFromCode;
  } else if (nameChanged && cohortFromName && cohortFromName !== validCohortInput) {
    // User specifically changed the Name to another cohort
    targetCohort = cohortFromName;
    suggestedCohort = cohortFromName;
  } else if (validCohortInput) {
    // Default: use valid cohort input as source of truth
    targetCohort = validCohortInput;
    if (cohortFromCode && cohortFromCode !== validCohortInput && !codeChanged) {
      suggestedCohort = cohortFromCode;
    }
  } else if (cohortFromCode) {
    targetCohort = cohortFromCode;
    suggestedCohort = cohortFromCode;
  } else if (cohortFromName) {
    targetCohort = cohortFromName;
    suggestedCohort = cohortFromName;
  }

  // Auto generated code if faculty + major + cohort available
  const autoCode =
    facultyCode && majorCode && targetCohort ? `${facultyCode}_${majorCode}_K${targetCohort}` : '';

  // 1. Suggest Name if name cohort differs from targetCohort
  let suggestedName: string | undefined;
  if (targetCohort) {
    const nextName = replaceCohortInName(name, targetCohort);
    if (nextName && nextName !== name) {
      suggestedName = nextName;
    }
  }

  // 2. Suggest Code if code cohort differs from targetCohort
  let suggestedCode: string | undefined;
  if (targetCohort) {
    if (autoCode && code !== autoCode) {
      suggestedCode = autoCode;
    } else {
      const nextCode = replaceCohortInCode(code, targetCohort);
      if (nextCode && nextCode !== code) {
        suggestedCode = nextCode;
      }
    }
  }

  // 3. Suggest Mismatched Classes
  const mismatchedClasses: Array<{ id: string; code: string; suggestedCode: string }> = [];
  if (targetCohort) {
    for (const cls of classes) {
      const suggested = deriveSuggestedClassCode(cls.code, targetCohort);
      if (suggested && suggested !== cls.code) {
        mismatchedClasses.push({
          id: cls.id,
          code: cls.code,
          suggestedCode: suggested,
        });
      }
    }
  }

  // 4. Suggest Description if description cohort or content differs from target
  let isDescriptionMismatched = false;
  if (description && description.trim() && targetCohort) {
    const cohortInDesc = extractCohortFromName(description);
    if (cohortInDesc && cohortInDesc !== targetCohort) {
      isDescriptionMismatched = true;
    } else if (
      majorName &&
      description.includes('ngành ') &&
      !description.includes(`ngành ${majorName}`)
    ) {
      isDescriptionMismatched = true;
    } else if (
      facultyName &&
      description.includes('thuộc ') &&
      !description.includes(`thuộc ${facultyName}`)
    ) {
      isDescriptionMismatched = true;
    }
  }

  return {
    isDescriptionMismatched,
    mismatchedClasses,
    suggestedCode,
    suggestedCohort,
    suggestedDescription: isDescriptionMismatched ? suggestedDescription : undefined,
    suggestedName,
    targetCohort,
  };
}

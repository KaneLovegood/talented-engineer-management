export const REQUIRED_STUDENT_CONTACT_FIELDS = ['className', 'phone', 'dateOfBirth'] as const;

export type RequiredStudentContactField = (typeof REQUIRED_STUDENT_CONTACT_FIELDS)[number];

export const CONTACT_FIELD_ROW_IDS: Record<RequiredStudentContactField, string> = {
  className: 'contact-row-className',
  dateOfBirth: 'contact-row-dateOfBirth',
  phone: 'contact-row-phone',
};

export const CONTACT_FIELD_INPUT_IDS: Record<RequiredStudentContactField, string> = {
  className: 'student-class-name',
  dateOfBirth: 'student-dob',
  phone: 'student-phone',
};

const REQUIRED_FIELD_SET = new Set<string>(REQUIRED_STUDENT_CONTACT_FIELDS);

export function buildStudentProfileUpdateHref(
  missingFields?: readonly RequiredStudentContactField[],
): string {
  const requested = new Set(missingFields ?? []);
  const ordered = REQUIRED_STUDENT_CONTACT_FIELDS.filter((field) => requested.has(field));
  if (ordered.length > 0) {
    return `/dashboard/profile?scroll=contact-info&missing=${ordered.join(',')}`;
  }
  return '/dashboard/profile?scroll=contact-info';
}

export function resolveProfileHighlightIntent(
  search: string,
  hash: string,
  profile?: {
    className?: string | null;
    dateOfBirth?: string | null;
    phone?: string | null;
  } | null,
): {
  fields: RequiredStudentContactField[];
  shouldScroll: boolean;
} {
  const searchParams = new URLSearchParams(search);
  const rawMissing = searchParams.get('missing');
  const shouldScroll =
    hash === '#contact-info' ||
    searchParams.get('scroll') === 'contact-info' ||
    Boolean(rawMissing);

  if (!shouldScroll) {
    return { fields: [], shouldScroll: false };
  }

  const parsed = (rawMissing ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is RequiredStudentContactField => REQUIRED_FIELD_SET.has(item));

  const candidateSet = new Set<RequiredStudentContactField>(
    parsed.length > 0 ? parsed : REQUIRED_STUDENT_CONTACT_FIELDS,
  );
  const ordered = REQUIRED_STUDENT_CONTACT_FIELDS.filter((field) => candidateSet.has(field));

  if (!profile) {
    return { fields: ordered, shouldScroll: true };
  }

  return {
    fields: ordered.filter((field) => !profile[field]?.trim()),
    shouldScroll: true,
  };
}

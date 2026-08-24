export function parseEntryCohortCode(value: string) {
  const entryCohortCode = value.trim().toUpperCase();
  const match = /^K([1-9][0-9]*)$/.exec(entryCohortCode);
  if (!match) throw new Error('ENTRY_COHORT_CODE_INVALID');

  return {
    entryCohortCode,
    entryYear: 2004 + Number(match[1]),
  };
}

import { apiClient } from '@/features/auth/api/auth.api';

export interface LanguageItem {
  id: string;
  _id?: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  displayOrder: number;
}

export interface LanguageCertificateItem {
  id: string;
  _id?: string;
  languageId?: string;
  languageCode: string;
  code: string;
  name: string;
  issuer: string;
  description: string;
  isActive: boolean;
  displayOrder: number;
}

export interface LanguageCertificateSchemeItem {
  id: string;
  _id?: string;
  certificateId?: string;
  certificateCode: string;
  code: string;
  name: string;
  valueType: 'NUMBER' | 'BAND' | 'LEVEL' | 'BOOLEAN';
  minScore?: number | null;
  maxScore?: number | null;
  step?: number | null;
  integer?: boolean;
  allowedLevels?: string[];
  description?: string;
  isActive: boolean;
}

export type NormalizationMatchType = 'NUMERIC_RANGE' | 'EXACT_VALUE' | 'LEVEL';

export interface MappingIntervalRuleItem {
  id?: string;
  targetLevel: string;
  rank?: number;
  matchType?: NormalizationMatchType;
  minScore?: number;
  maxScore?: number;
  minInclusive?: boolean;
  maxInclusive?: boolean;
  exactValue?: string | number;
  matchLevel?: string;
  description?: string;
}

export interface LanguageNormalizationRuleItem {
  id: string;
  _id?: string;
  schemeId?: string;
  schemeCode: string;
  ruleSetCode: string;
  version: number;
  targetFramework: string;
  rules: MappingIntervalRuleItem[];
  effectiveFrom: string;
  effectiveTo?: string | null;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
}

export interface NormalizedLevelResult {
  framework: string;
  targetLevel: string;
  rank: number;
  ruleSetCode: string;
  ruleSetVersion: number;
  description?: string;
  evaluatedAt?: string;
}

export interface PreviewNormalizationResponse {
  matched: boolean;
  schemeId: string;
  schemeCode: string;
  rawValue: string | number;
  rawValueType: 'NUMBER' | 'BAND' | 'LEVEL' | 'BOOLEAN';
  normalized?: NormalizedLevelResult;
  status?: string;
  description?: string;
  allFrameworkResults?: Array<{ framework: string; targetLevel: string; rank: number }>;
}

export async function getLanguages(): Promise<LanguageItem[]> {
  const res = await apiClient.get<LanguageItem[]>('/language-normalization/languages');
  return res.data;
}

export async function getLanguageCertificates(query?: {
  languageId?: string;
  languageCode?: string;
}): Promise<LanguageCertificateItem[]> {
  const params: Record<string, string> = {};
  if (query?.languageId) {
    params.languageId = query.languageId;
  }
  if (query?.languageCode) {
    params.languageCode = query.languageCode;
  }
  const res = await apiClient.get<LanguageCertificateItem[]>(
    '/language-normalization/certificates',
    { params },
  );
  return res.data;
}

export async function getLanguageCertificateSchemes(query?: {
  certificateId?: string;
  certificateCode?: string;
}): Promise<LanguageCertificateSchemeItem[]> {
  const params: Record<string, string> = {};
  if (query?.certificateId) {
    params.certificateId = query.certificateId;
  }
  if (query?.certificateCode) {
    params.certificateCode = query.certificateCode;
  }
  const res = await apiClient.get<LanguageCertificateSchemeItem[]>(
    '/language-normalization/schemes',
    { params },
  );
  return res.data;
}

export async function getLanguageNormalizationRules(
  schemeId?: string,
  schemeCode?: string,
  targetFramework?: string,
): Promise<LanguageNormalizationRuleItem[]> {
  const params: Record<string, string> = {};
  if (schemeId) {
    params.schemeId = schemeId;
  }
  if (schemeCode) {
    params.schemeCode = schemeCode;
  }
  if (targetFramework) {
    params.targetFramework = targetFramework;
  }
  const res = await apiClient.get<LanguageNormalizationRuleItem[]>(
    '/language-normalization/rules',
    { params },
  );
  return res.data;
}

export async function previewNormalization(data: {
  schemeId?: string;
  schemeCode?: string;
  value: string | number;
  targetFramework?: string;
}): Promise<PreviewNormalizationResponse> {
  const res = await apiClient.post<PreviewNormalizationResponse>(
    '/language-normalization/preview',
    data,
  );
  return res.data;
}

export async function createLanguage(data: {
  code: string;
  name: string;
  description?: string;
}): Promise<LanguageItem> {
  return (await apiClient.post<LanguageItem>('/language-normalization/languages', data)).data;
}

export async function updateLanguage(
  id: string,
  data: Partial<LanguageItem>,
): Promise<LanguageItem> {
  return (await apiClient.put<LanguageItem>(`/language-normalization/languages/${id}`, data)).data;
}

export async function deleteLanguage(id: string): Promise<void> {
  await apiClient.delete(`/language-normalization/languages/${id}`);
}

export async function createCertificate(data: {
  languageId?: string;
  languageCode: string;
  code: string;
  name: string;
  issuer?: string;
  description?: string;
}): Promise<LanguageCertificateItem> {
  return (
    await apiClient.post<LanguageCertificateItem>('/language-normalization/certificates', data)
  ).data;
}

export async function updateCertificate(
  id: string,
  data: Partial<LanguageCertificateItem>,
): Promise<LanguageCertificateItem> {
  return (
    await apiClient.put<LanguageCertificateItem>(`/language-normalization/certificates/${id}`, data)
  ).data;
}

export async function deleteCertificate(id: string): Promise<void> {
  await apiClient.delete(`/language-normalization/certificates/${id}`);
}

export async function createScheme(
  data: Partial<LanguageCertificateSchemeItem>,
): Promise<LanguageCertificateSchemeItem> {
  return (
    await apiClient.post<LanguageCertificateSchemeItem>('/language-normalization/schemes', data)
  ).data;
}

export async function updateScheme(
  id: string,
  data: Partial<LanguageCertificateSchemeItem>,
): Promise<LanguageCertificateSchemeItem> {
  return (
    await apiClient.put<LanguageCertificateSchemeItem>(
      `/language-normalization/schemes/${id}`,
      data,
    )
  ).data;
}

export async function deleteScheme(id: string): Promise<void> {
  await apiClient.delete(`/language-normalization/schemes/${id}`);
}

export async function saveNormalizationRuleSet(data: {
  schemeId?: string;
  schemeCode: string;
  targetFramework: string;
  rules: MappingIntervalRuleItem[];
  publishNewVersion?: boolean;
}): Promise<LanguageNormalizationRuleItem> {
  return (
    await apiClient.post<LanguageNormalizationRuleItem>('/language-normalization/rules', data)
  ).data;
}

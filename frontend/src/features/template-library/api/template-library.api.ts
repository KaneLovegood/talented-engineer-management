import { apiClient } from '@/features/auth/api/auth.api';

import type {
  CopyTemplateLibraryInput,
  CreateTemplateLibraryInput,
  TemplateLibraryItem,
  UpdateTemplateLibraryInput,
} from '../types/template-library.types';

export async function listTemplates(includeArchived = false): Promise<TemplateLibraryItem[]> {
  return (
    await apiClient.get<TemplateLibraryItem[]>('/template-library', {
      params: includeArchived ? { includeArchived: true } : undefined,
    })
  ).data;
}

export async function createTemplate(input: CreateTemplateLibraryInput) {
  return (await apiClient.post<TemplateLibraryItem>('/template-library', input)).data;
}

export async function updateTemplate(id: string, input: UpdateTemplateLibraryInput) {
  return (
    await apiClient.patch<TemplateLibraryItem>(`/template-library/${encodeURIComponent(id)}`, input)
  ).data;
}

export async function copyTemplate(id: string, input: CopyTemplateLibraryInput) {
  return (await apiClient.post<TemplateLibraryItem>(`/template-library/${id}/copy`, input)).data;
}

export async function archiveTemplate(id: string) {
  return (await apiClient.post<TemplateLibraryItem>(`/template-library/${id}/archive`)).data;
}

export async function restoreTemplate(id: string) {
  return (await apiClient.post<TemplateLibraryItem>(`/template-library/${id}/restore`)).data;
}

export async function deleteTemplate(id: string): Promise<void> {
  await apiClient.delete(`/template-library/${encodeURIComponent(id)}`);
}

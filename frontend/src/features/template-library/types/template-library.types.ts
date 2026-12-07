export type TemplateLibraryType = 'CRITERIA' | 'ADMISSION_FORM' | 'STUDENT_DECLARATION';
export type TemplatePublicationScope = 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';

export interface TemplateLibraryItem {
  content: Record<string, unknown>;
  createdAt: string;
  description: string;
  facultyCode: string | null;
  id: string;
  isActive: boolean;
  majorCode: string | null;
  name: string;
  ownerId: string;
  publicationScope: TemplatePublicationScope;
  sourceTemplateId: string | null;
  templateType: TemplateLibraryType;
  updatedAt: string;
}

export interface CreateTemplateLibraryInput {
  content: Record<string, unknown>;
  description?: string;
  facultyCode?: string;
  majorCode?: string;
  name: string;
  publicationScope: TemplatePublicationScope;
  templateType: TemplateLibraryType;
}

export type CopyTemplateLibraryInput = Pick<
  CreateTemplateLibraryInput,
  'name' | 'publicationScope' | 'facultyCode' | 'majorCode'
>;

export interface UpdateTemplateLibraryInput {
  content?: Record<string, unknown>;
  description?: string;
  isActive?: boolean;
  name?: string;
}

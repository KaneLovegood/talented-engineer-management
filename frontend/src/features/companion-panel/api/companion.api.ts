import { apiClient } from '@/features/auth/api/auth.api';
import type {
  CalendarItem,
  CompanionContacts,
  CompanionNote,
  CompanionTask,
  CreateContactInput,
  CreateEventInput,
  CreateNoteInput,
  CreateTaskInput,
  PersonalContact,
  UpdateEventInput,
  UpdateNoteInput,
  UpdateTaskInput,
} from '@/features/companion-panel/types/companion.types';

export async function fetchNotes(): Promise<CompanionNote[]> {
  const response = await apiClient.get<CompanionNote[]>('/user-workspace/notes');
  return response.data;
}

export async function createNote(input: CreateNoteInput): Promise<CompanionNote> {
  const response = await apiClient.post<CompanionNote>('/user-workspace/notes', input);
  return response.data;
}

export async function updateNote(id: string, input: UpdateNoteInput): Promise<CompanionNote> {
  const response = await apiClient.patch<CompanionNote>(`/user-workspace/notes/${id}`, input);
  return response.data;
}

export async function deleteNote(id: string): Promise<void> {
  await apiClient.delete(`/user-workspace/notes/${id}`);
}

export async function fetchTasks(): Promise<CompanionTask[]> {
  const response = await apiClient.get<CompanionTask[]>('/user-workspace/tasks');
  return response.data;
}

export async function createTask(input: CreateTaskInput): Promise<CompanionTask> {
  const response = await apiClient.post<CompanionTask>('/user-workspace/tasks', input);
  return response.data;
}

export async function updateTask(id: string, input: UpdateTaskInput): Promise<CompanionTask> {
  const response = await apiClient.patch<CompanionTask>(`/user-workspace/tasks/${id}`, input);
  return response.data;
}

export async function deleteTask(id: string): Promise<void> {
  await apiClient.delete(`/user-workspace/tasks/${id}`);
}

export async function fetchCalendar(from: string, to: string): Promise<CalendarItem[]> {
  const params = new URLSearchParams({ from, to });
  const response = await apiClient.get<{ items: CalendarItem[] }>(
    `/user-workspace/calendar?${params.toString()}`,
  );
  return response.data.items;
}

export async function createEvent(input: CreateEventInput): Promise<CalendarItem> {
  const response = await apiClient.post<CalendarItem>('/user-workspace/events', input);
  return response.data;
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<CalendarItem> {
  const response = await apiClient.patch<CalendarItem>(`/user-workspace/events/${id}`, input);
  return response.data;
}

export async function deleteEvent(id: string): Promise<void> {
  await apiClient.delete(`/user-workspace/events/${id}`);
}

export async function fetchContacts(q?: string): Promise<CompanionContacts> {
  const query = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  const response = await apiClient.get<CompanionContacts>(`/user-workspace/contacts${query}`);
  return response.data;
}

export async function createContact(input: CreateContactInput): Promise<PersonalContact> {
  const response = await apiClient.post<PersonalContact>('/user-workspace/contacts', input);
  return response.data;
}

export async function deleteContact(id: string): Promise<void> {
  await apiClient.delete(`/user-workspace/contacts/${id}`);
}

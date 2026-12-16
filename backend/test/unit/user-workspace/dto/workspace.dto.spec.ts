import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import {
  CalendarRangeQueryDto,
  CreateEventDto,
  UpdateEventDto,
} from '../../../../src/user-workspace/dto/calendar.dto';
import { ContactsQueryDto, CreateContactDto } from '../../../../src/user-workspace/dto/contact.dto';
import { CreateNoteDto, UpdateNoteDto } from '../../../../src/user-workspace/dto/note.dto';
import { CreateTaskDto, UpdateTaskDto } from '../../../../src/user-workspace/dto/task.dto';

async function invalidFields(type: new () => object, input: object) {
  return (
    await validate(plainToInstance(type, input), { whitelist: true, forbidNonWhitelisted: true })
  ).map((error) => error.property);
}

describe('Workspace DTOs', () => {
  it('rejects whitespace-only note content and unknown colors', async () => {
    expect(await invalidFields(CreateNoteDto, { content: '   ' })).toContain('content');
    expect(await invalidFields(CreateNoteDto, { content: 'x', color: 'orange' })).toContain(
      'color',
    );
  });

  it('trims note fields', () => {
    expect(plainToInstance(CreateNoteDto, { title: ' a ', content: ' b ' })).toMatchObject({
      title: 'a',
      content: 'b',
    });
  });

  it('rejects null for non-nullable optional note fields', async () => {
    for (const field of ['title', 'content', 'color', 'isPinned']) {
      expect(await invalidFields(UpdateNoteDto, { [field]: null })).toContain(field);
    }
  });

  it('allows partial updates without resetting omitted fields', async () => {
    expect(await invalidFields(UpdateNoteDto, { isPinned: true })).toEqual([]);
    expect(await invalidFields(UpdateTaskDto, { dueDate: null })).toEqual([]);
    expect(await invalidFields(UpdateTaskDto, { title: null })).toContain('title');
    expect(await invalidFields(UpdateTaskDto, { isCompleted: null })).toContain('isCompleted');
    expect(await invalidFields(UpdateEventDto, { title: ' Họp mới ' })).toEqual([]);
    expect(await invalidFields(UpdateEventDto, { location: null })).toEqual([]);
    expect(await invalidFields(UpdateEventDto, { title: null })).toContain('title');
    expect(await invalidFields(UpdateEventDto, { startTime: null })).toContain('startTime');
    expect(await invalidFields(UpdateEventDto, { endTime: null })).toContain('endTime');
  });

  it('rejects whitespace-only task titles and invalid due dates', async () => {
    expect(await invalidFields(CreateTaskDto, { title: '  ' })).toContain('title');
    expect(await invalidFields(CreateTaskDto, { title: 'a', dueDate: 'hôm nay' })).toContain(
      'dueDate',
    );
    expect(await invalidFields(CreateTaskDto, { title: 'a', dueDate: '2026-02-30' })).toContain(
      'dueDate',
    );
  });

  it('validates calendar ISO inputs and title', async () => {
    expect(await invalidFields(CalendarRangeQueryDto, { from: 'bad', to: 'bad' })).toEqual(
      expect.arrayContaining(['from', 'to']),
    );
    expect(
      await invalidFields(CreateEventDto, { title: ' ', startTime: 'bad', endTime: 'bad' }),
    ).toEqual(expect.arrayContaining(['title', 'startTime', 'endTime']));
  });

  it('validates contacts and query length', async () => {
    expect(await invalidFields(CreateContactDto, { name: ' ', email: 'invalid' })).toEqual(
      expect.arrayContaining(['name', 'email']),
    );
    expect(await invalidFields(ContactsQueryDto, { q: 'x'.repeat(101) })).toContain('q');
    expect(await invalidFields(CreateContactDto, { name: 'An', phone: 'x'.repeat(31) })).toContain(
      'phone',
    );
    expect(await invalidFields(CreateContactDto, { name: 'An', email: null })).toEqual([]);
  });

  it('rejects client-supplied ownership and unknown fields', async () => {
    expect(await invalidFields(CreateNoteDto, { content: 'x', userId: 'u2' })).toContain('userId');
    expect(await invalidFields(CreateTaskDto, { title: 'x', isCompleted: true })).toContain(
      'isCompleted',
    );
  });
});

import { modelMock, query, user } from '../../../test/helpers/workspace';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { ContactsService, SYSTEM_CONTACT_ROLES } from './contacts.service';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('ContactsService', () => {
  let contacts: ReturnType<typeof modelMock>;
  let users: ReturnType<typeof modelMock>;
  let service: ContactsService;

  beforeEach(() => {
    contacts = modelMock();
    users = modelMock();
    service = new ContactsService(contacts as never, users as never);
  });

  it('returns active staff contacts with only name, email and role', async () => {
    const result = query([
      {
        _id: 's1',
        name: 'Trần Thư Ký',
        institutionalEmail: 'thuky@iuh.edu.vn',
        role: 'KSTN_PROGRAM_COORDINATOR',
        passwordHash: 'secret',
        appearance: {},
      },
    ]);
    users.find.mockReturnValue(result);
    expect((await service.list(user)).system).toEqual([
      {
        id: 's1',
        name: 'Trần Thư Ký',
        email: 'thuky@iuh.edu.vn',
        role: 'KSTN_PROGRAM_COORDINATOR',
      },
    ]);
    expect(users.find).toHaveBeenCalledWith({
      _id: { $ne: 'u1' },
      status: 'ACTIVE',
      role: { $in: SYSTEM_CONTACT_ROLES },
    });
    expect(result.select).toHaveBeenCalledWith('name institutionalEmail role');
    expect(result.limit).toHaveBeenCalledWith(50);
  });

  it('escapes regex characters in the search query', async () => {
    await service.list(user, ' a.*( ');
    const filter = users.find.mock.calls[0][0];
    const regex = filter.$or[0].name as RegExp;
    expect(regex.source).toBe('a\\.\\*\\(');
    expect(regex.test('a.*(')).toBe(true);
    expect(regex.test('anything')).toBe(false);
    expect(contacts.find.mock.calls[0][0].$or).toEqual([{ name: regex }, { email: regex }]);
  });

  it('returns only the current user personal contacts', async () => {
    const result = query([]);
    contacts.find.mockReturnValue(result);
    expect((await service.list(user)).personal).toEqual([]);
    expect(contacts.find).toHaveBeenCalledWith({ userId: 'u1' });
    expect(result.limit).toHaveBeenCalledWith(200);
  });

  it('ignores a whitespace-only search', async () => {
    await service.list(user, '  ');
    expect(contacts.find).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('creates an owned contact and maps optional fields to null', async () => {
    contacts.create.mockResolvedValue({
      _id: 'p1',
      name: 'An',
      email: null,
      phone: null,
      role: null,
      department: null,
    });
    expect(await service.create(user, { name: 'An' })).toEqual({
      id: 'p1',
      name: 'An',
      email: null,
      phone: null,
      role: null,
      department: null,
    });
    expect(contacts.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'An', userId: 'u1' }),
    );
  });

  it('rejects creating beyond 200 contacts', async () => {
    contacts.countDocuments.mockReturnValue(query(200));
    await expect(service.create(user, { name: 'x' })).rejects.toBeInstanceOf(ValidationDomainError);
    expect(contacts.create).not.toHaveBeenCalled();
  });

  it("rejects deleting other user's contact", async () => {
    await expect(service.remove(user, 'p1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(contacts.deleteOne).toHaveBeenCalledWith({ _id: 'p1', userId: 'u1' });
  });
});

import {
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../../src/common/errors/domain.error';
import {
  ContactsService,
  SYSTEM_CONTACT_ROLES,
} from '../../../../src/user-workspace/services/contacts.service';
import { modelMock, now, query, user } from '../../../helpers/workspace';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('ContactsService', () => {
  let workspaces: ReturnType<typeof modelMock>;
  let users: ReturnType<typeof modelMock>;
  let service: ContactsService;

  beforeEach(() => {
    workspaces = modelMock();
    users = modelMock();
    service = new ContactsService(workspaces as never, users as never);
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

  it('escapes regex characters in the search query and filters embedded personal contacts', async () => {
    workspaces.findOne.mockReturnValue(
      query({
        contacts: [
          {
            _id: 'p1',
            name: 'a.*( Match',
            email: null,
            phone: null,
            role: null,
            department: null,
            createdAt: now,
            updatedAt: now,
          },
          {
            _id: 'p2',
            name: 'anything',
            email: null,
            phone: null,
            role: null,
            department: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    );

    const response = await service.list(user, ' a.*( ');
    const filter = users.find.mock.calls[0][0];
    const regex = filter.$or[0].name as RegExp;
    expect(regex.source).toBe('a\\.\\*\\(');
    expect(regex.test('a.*(')).toBe(true);
    expect(regex.test('anything')).toBe(false);
    expect(response.personal.map((item) => item.id)).toEqual(['p1']);
  });

  it('returns only the current user personal contacts', async () => {
    workspaces.findOne.mockReturnValue(query(null));
    expect((await service.list(user)).personal).toEqual([]);
    expect(workspaces.findOne).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('ignores a whitespace-only search', async () => {
    await service.list(user, '  ');
    expect(workspaces.findOne).toHaveBeenCalledWith({ userId: 'u1' });
    expect(users.find.mock.calls[0][0]).not.toHaveProperty('$or');
  });

  it('creates an owned contact inside user_workspaces and maps optional fields to null', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query({ _id: 'w1' }));
    expect(await service.create(user, { name: 'An' })).toEqual({
      id: 'workspace-id',
      name: 'An',
      email: null,
      phone: null,
      role: null,
      department: null,
    });
    expect(workspaces.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'u1', 'contacts.199': { $exists: false } },
      { $push: { contacts: expect.objectContaining({ name: 'An' }) } },
      { returnDocument: 'after', projection: { _id: 1 }, runValidators: true },
    );
  });

  it('rejects creating beyond 200 contacts', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query(null));
    await expect(service.create(user, { name: 'x' })).rejects.toBeInstanceOf(ValidationDomainError);
  });

  it("rejects deleting other user's contact", async () => {
    await expect(service.remove(user, 'p1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(workspaces.updateOne).toHaveBeenCalledWith(
      { userId: 'u1', 'contacts._id': 'p1' },
      { $pull: { contacts: { _id: 'p1' } } },
    );
  });
});

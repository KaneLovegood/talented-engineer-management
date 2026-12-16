import { AchievementTypesController } from '../../../src/achievements/achievement-types.controller';
import type { AchievementTypeService } from '../../../src/achievements/services/achievement-type.service';
import type { AuthUser } from '../../../src/auth/auth.types';

describe('AchievementTypesController', () => {
  let controller: AchievementTypesController;
  let service: jest.Mocked<AchievementTypeService>;

  const user: AuthUser = {
    id: 'user-1',
    name: 'Admin',
    email: 'admin@example.com',
    institutionalCode: 'admin',
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
    facultyCodes: [],
    majorCodes: [],
    programIds: [],
    createdAt: null,
  };

  beforeEach(() => {
    service = {
      listTypes: jest.fn(),
      getTypeById: jest.fn(),
      createType: jest.fn(),
      updateType: jest.fn(),
      publishTypeSchema: jest.fn(),
    } as unknown as jest.Mocked<AchievementTypeService>;

    controller = new AchievementTypesController(service);
  });

  it('should list achievement types', async () => {
    service.listTypes.mockResolvedValue([]);
    const res = await controller.list(user);
    expect(res).toEqual([]);
    expect(service.listTypes).toHaveBeenCalledWith(user);
  });

  it('should get type by id', async () => {
    const mockType = { id: '1', code: 'A', name: 'Name', description: '', attributesSchema: [] };
    service.getTypeById.mockResolvedValue(mockType);
    const res = await controller.getById(user, '1');
    expect(res).toEqual(mockType);
    expect(service.getTypeById).toHaveBeenCalledWith(user, '1');
  });

  it('should create type', async () => {
    const dto = { code: 'A', name: 'Name' };
    const mockType = { id: '1', code: 'A', name: 'Name', description: '', attributesSchema: [] };
    service.createType.mockResolvedValue(mockType);
    const res = await controller.create(user, dto);
    expect(res).toEqual(mockType);
    expect(service.createType).toHaveBeenCalledWith(user, dto);
  });

  it('should update type', async () => {
    const dto = { name: 'New Name' };
    const mockType = {
      id: '1',
      code: 'A',
      name: 'New Name',
      description: '',
      attributesSchema: [],
    };
    service.updateType.mockResolvedValue(mockType);
    const res = await controller.update(user, '1', dto);
    expect(res).toEqual(mockType);
    expect(service.updateType).toHaveBeenCalledWith(user, '1', dto);
  });

  it('should publish type schema', async () => {
    const mockType = { id: '1', code: 'A', name: 'Name', description: '', attributesSchema: [] };
    service.publishTypeSchema.mockResolvedValue(mockType);
    const res = await controller.publish(user, '1');
    expect(res).toEqual(mockType);
    expect(service.publishTypeSchema).toHaveBeenCalledWith(user, '1');
  });
});

import type { WorkerExtractionInput } from './extraction-input';
import { ExtractionJobsService } from './extraction-jobs.service';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

function queryReturning<T>(value: T) {
  const query = {
    exec: jest.fn().mockResolvedValue(value),
    lean: jest.fn(),
    select: jest.fn(),
  };
  query.lean.mockReturnValue(query);
  query.select.mockReturnValue(query);
  return query;
}

describe('ExtractionJobsService acquire', () => {
  it('reuses the pinned extraction input on a retry instead of rereading mutable types', async () => {
    const extractionInput: WorkerExtractionInput = {
      achievementTypes: [],
      catalog: { definitions: [], hash: 'catalog-hash', snapshotId: 'catalog-snapshot' },
    };
    const leasedJob = {
      _id: 'job-id',
      attemptCount: 2,
      fileId: 'file-id',
      leaseToken: 'lease-token',
      status: 'PROCESSING',
      workerId: 'worker-id',
    };
    const jobs = {
      findOneAndUpdate: jest.fn().mockReturnValue(queryReturning(leasedJob)),
    };
    const definitions = { find: jest.fn() };
    const catalogs = { findOne: jest.fn() };
    const manifests = {
      findOne: jest.fn().mockReturnValue(
        queryReturning({
          catalog: { hash: 'catalog-hash', snapshotId: 'catalog-snapshot' },
          extractionInput,
          jobId: 'job-id',
        }),
      ),
    };
    const achievementTypes = { find: jest.fn() };
    const unusedModel = {};
    const service = new ExtractionJobsService(
      {} as never,
      jobs as never,
      unusedModel as never,
      unusedModel as never,
      definitions as never,
      catalogs as never,
      manifests as never,
      unusedModel as never,
      unusedModel as never,
      unusedModel as never,
      achievementTypes as never,
      unusedModel as never,
      unusedModel as never,
      { get: jest.fn() } as never,
    );

    const acquired = await service.acquire('worker-id');

    expect(acquired).toEqual(expect.objectContaining({ extractionInput, id: 'job-id' }));
    expect(catalogs.findOne).not.toHaveBeenCalled();
    expect(definitions.find).not.toHaveBeenCalled();
    expect(achievementTypes.find).not.toHaveBeenCalled();
  });
});

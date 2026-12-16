import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';

import type { AuthUser } from '../../../src/auth/auth.types';
import { ChatService } from '../../../src/chat/chat.service';
import { chatPairKey } from '../../../src/chat/chat.types';
import { query } from '../../helpers/workspace';

const sender = '507f1f77bcf86cd799439011';
const recipient = '507f1f77bcf86cd799439012';
const outsider = '507f1f77bcf86cd799439013';
const user = { id: sender } as AuthUser;
const input = { content: 'Xin chào thầy', clientMessageId: '3f66f5db-762d-43ed-9f42-e12616aa1c3c' };
const message = {
  _id: new Types.ObjectId(),
  senderId: sender,
  recipientId: recipient,
  ...input,
  pairKey: chatPairKey(sender, recipient),
  readAt: null,
  createdAt: new Date(),
};

describe('ChatService privacy and delivery', () => {
  const models = {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    exists: jest.fn(),
    updateMany: jest.fn(),
    aggregate: jest.fn(),
  };
  const directory = { requireRecipient: jest.fn(), peer: jest.fn() };
  const stream = { notify: jest.fn() };
  const service = new ChatService(models as never, directory as never, stream as never);

  beforeEach(() => {
    jest.resetAllMocks();
    directory.requireRecipient.mockResolvedValue({ id: recipient });
    directory.peer.mockResolvedValue({ id: recipient, canMessage: true });
    models.findOneAndUpdate.mockReturnValue(query(message));
    models.find.mockReturnValue(query([]));
    models.exists.mockReturnValue(query(null));
    models.findOne.mockReturnValue(query(message));
    models.updateMany.mockReturnValue(query({ modifiedCount: 1 }));
  });

  it('stores a message before notifying only its two participants', async () => {
    expect(await service.send(user, recipient, input)).toMatchObject(input);
    expect(directory.requireRecipient).toHaveBeenCalledWith(user, recipient);
    expect(stream.notify).toHaveBeenCalledWith([sender, recipient]);
    expect(models.findOneAndUpdate).toHaveBeenCalledWith(
      { senderId: sender, clientMessageId: input.clientMessageId },
      {
        $setOnInsert: expect.objectContaining({
          pairKey: chatPairKey(sender, recipient),
          recipientId: recipient,
        }),
      },
      expect.objectContaining({ upsert: true, timestamps: false }),
    );
  });

  it('rejects unassigned recipients before persisting or broadcasting', async () => {
    directory.requireRecipient.mockRejectedValue(new ForbiddenException());
    await expect(service.send(user, outsider, input)).rejects.toBeInstanceOf(ForbiddenException);
    expect(models.findOneAndUpdate).not.toHaveBeenCalled();
    expect(stream.notify).not.toHaveBeenCalled();
  });

  it('returns the existing message when two identical sends race on the unique index', async () => {
    models.findOneAndUpdate.mockReturnValue({
      lean: () => ({ exec: () => Promise.reject({ code: 11000 }) }),
    });
    expect((await service.send(user, recipient, input)).id).toBe(message._id.toString());
  });

  it('rejects reusing a delivery key for another recipient or body', async () => {
    await expect(service.send(user, outsider, input)).rejects.toThrow('Mã tin nhắn');
    await expect(service.send(user, recipient, { ...input, content: 'Different' })).rejects.toThrow(
      'Mã tin nhắn',
    );
    expect(stream.notify).not.toHaveBeenCalled();
  });

  it('never queries another pair when a caller supplies an arbitrary peer or cursor', async () => {
    const before = new Types.ObjectId().toString();
    await service.history(user, outsider, before);
    expect(models.find).toHaveBeenCalledWith({
      pairKey: chatPairKey(sender, outsider),
      _id: { $lt: new Types.ObjectId(before) },
    });
  });

  it('returns chronological pages with a stable cursor without dropping the next message', async () => {
    const rows = Array.from({ length: 51 }, () => ({
      ...message,
      _id: new Types.ObjectId(),
    })).reverse();
    models.find.mockReturnValue(query(rows));
    const page = await service.history(user, recipient);
    expect(page.messages).toHaveLength(50);
    expect(page.nextCursor).toBe(rows[49]._id.toString());
    expect(page.messages[0].id).toBe(rows[49]._id.toString());
    expect(page.messages[49].id).toBe(rows[0]._id.toString());
  });

  it('allows participants to read existing history after an assignment ends, but not a new pair', async () => {
    directory.peer.mockResolvedValue({ canMessage: false });
    await expect(service.history(user, recipient)).rejects.toBeInstanceOf(ForbiddenException);
    models.exists.mockReturnValue(query({ _id: message._id }));
    await expect(service.history(user, recipient)).resolves.toMatchObject({ messages: [] });
  });

  it('marks only incoming messages up to the acknowledged cursor', async () => {
    await service.markRead(user, recipient, message._id.toString());
    expect(models.updateMany).toHaveBeenCalledWith(
      {
        senderId: recipient,
        recipientId: sender,
        readAt: null,
        _id: { $lte: message._id },
      },
      { $set: { readAt: expect.any(Date) } },
    );
  });

  it('rejects a read cursor outside the caller pair', async () => {
    models.findOne.mockReturnValue(query(null));
    await expect(service.markRead(user, outsider, message._id.toString())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(models.updateMany).not.toHaveBeenCalled();
  });
});

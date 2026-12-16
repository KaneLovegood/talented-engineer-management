import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { SendChatMessageDto } from '../../../src/chat/chat.dto';

describe('Chat input validation', () => {
  const clientMessageId = '3f66f5db-762d-43ed-9f42-e12616aa1c3c';
  it.each(['', '   ', 'a'.repeat(4001), 123, null])(
    'rejects invalid content %p',
    async (content) => {
      expect(
        await validate(plainToInstance(SendChatMessageDto, { content, clientMessageId })),
      ).not.toHaveLength(0);
    },
  );
  it('requires a stable UUID delivery key and trims surrounding whitespace', async () => {
    const dto = plainToInstance(SendChatMessageDto, { content: '  Xin chào  ', clientMessageId });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.content).toBe('Xin chào');
    expect(
      await validate(
        plainToInstance(SendChatMessageDto, { content: 'hi', clientMessageId: 'bad' }),
      ),
    ).not.toHaveLength(0);
  });
});

import { ChatStreamService } from '../../../src/chat/chat-stream.service';

function client() {
  return {
    writableEnded: false,
    destroyed: false,
    write: jest.fn().mockReturnValue(true),
    end: jest.fn(),
  };
}

describe('ChatStreamService', () => {
  it('signals only the intended users across all their tabs and cleans up closed clients', () => {
    const stream = new ChatStreamService();
    const first = client();
    const second = client();
    const outsider = client();
    const detach = stream.connect('one', first as never);
    stream.connect('one', second as never);
    stream.connect('two', outsider as never);
    stream.notify(['one', 'one']);
    expect(first.write).toHaveBeenCalledTimes(1);
    expect(second.write).toHaveBeenCalledTimes(1);
    expect(outsider.write).not.toHaveBeenCalled();
    detach();
    stream.notify(['one']);
    expect(first.write).toHaveBeenCalledTimes(1);
    expect(second.write).toHaveBeenCalledTimes(2);
    stream.onModuleDestroy();
    expect(second.end).toHaveBeenCalled();
    expect(outsider.end).toHaveBeenCalled();
  });

  it('closes slow consumers rather than buffering unbounded data', () => {
    const stream = new ChatStreamService();
    const slow = client();
    slow.write.mockReturnValue(false);
    stream.connect('one', slow as never);
    stream.notify(['one']);
    expect(slow.end).toHaveBeenCalledTimes(1);
  });
});

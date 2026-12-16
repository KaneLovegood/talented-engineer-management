import { sanitizeFullName } from '../../../../src/auth/utils/name-sanitizer.util';

describe('sanitizeFullName', () => {
  it('strips HTML tags', () => {
    expect(sanitizeFullName('<script>alert("xss")</script>Nguyễn Văn A')).toBe('Nguyễn Văn A');
    expect(sanitizeFullName('<b>Trần</b> <i>Thị</i> B')).toBe('Trần Thị B');
  });

  it('removes special characters and symbols', () => {
    expect(sanitizeFullName('Nguyễn @#$% Văn *** B!')).toBe('Nguyễn Văn B');
    expect(sanitizeFullName('Lê   Thị   C123')).toBe('Lê Thị C');
  });

  it('normalizes whitespace and title-cases Vietnamese names', () => {
    expect(sanitizeFullName('   nguyễn    văn    đạt   ')).toBe('Nguyễn Văn Đạt');
    expect(sanitizeFullName('TRẦN ĐÌNH ĐỨC')).toBe('Trần Đình Đức');
    expect(sanitizeFullName('hoàng bảo ân')).toBe('Hoàng Bảo Ân');
  });

  it('handles empty or blank input', () => {
    expect(sanitizeFullName('')).toBe('');
    expect(sanitizeFullName('   ')).toBe('');
    expect(sanitizeFullName('<<<>>>@@@')).toBe('');
  });
});

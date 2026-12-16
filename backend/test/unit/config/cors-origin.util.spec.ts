import { ForbiddenException } from '@nestjs/common';

import {
  createCorsOriginValidator,
  parseAllowedOrigins,
} from '../../../src/config/cors-origin.util';

describe('cors-origin.util', () => {
  it('parses comma-separated FRONTEND_URL entries into normalized origins', () => {
    expect(
      parseAllowedOrigins('https://kstn.fit.iuh.edu.vn/login, http://localhost:4000 '),
    ).toEqual(['https://kstn.fit.iuh.edu.vn', 'http://localhost:4000']);
  });

  it('allows missing origin or whitelisted origin and rejects unknown origin with ForbiddenException (403)', () => {
    const validator = createCorsOriginValidator(
      'https://kstn.fit.iuh.edu.vn,http://localhost:4000',
    );

    const cbNoOrigin = jest.fn();
    validator(undefined, cbNoOrigin);
    expect(cbNoOrigin).toHaveBeenCalledWith(null, true);

    const cbAllowed = jest.fn();
    validator('https://kstn.fit.iuh.edu.vn', cbAllowed);
    expect(cbAllowed).toHaveBeenCalledWith(null, true);

    const cbRejected = jest.fn();
    validator('https://evil-attacker.example.com', cbRejected);
    expect(cbRejected).toHaveBeenCalledTimes(1);
    const [err, allow] = cbRejected.mock.calls[0] as [unknown, boolean];
    expect(allow).toBe(false);
    expect(err).toBeInstanceOf(ForbiddenException);
  });
});

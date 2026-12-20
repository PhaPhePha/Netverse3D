import { ArgumentsHost, ForbiddenException } from '@nestjs/common';
import { GlobalHttpExceptionFilter } from './http-exception.filter';

describe('GlobalHttpExceptionFilter (admin-nest)', () => {
  const filter = new GlobalHttpExceptionFilter();

  it('returns standard ApiErrorResponse envelope on ForbiddenException', () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ method: 'GET', url: '/moderation/status' }),
      }),
    } as unknown as ArgumentsHost;

    filter.catch(
      new ForbiddenException({
        code: 'FORBIDDEN_ROLE',
        message: 'Admin Service yêu cầu quyền [ADMIN] để truy cập.',
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: {
          code: 'FORBIDDEN_ROLE',
          message: 'Admin Service yêu cầu quyền [ADMIN] để truy cập.',
        },
        serverTime: expect.any(String),
      }),
    );
  });
});

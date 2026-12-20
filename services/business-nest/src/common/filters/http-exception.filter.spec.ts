import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { GlobalHttpExceptionFilter } from './http-exception.filter';

describe('GlobalHttpExceptionFilter (business-nest)', () => {
  const filter = new GlobalHttpExceptionFilter();

  function createHost() {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ method: 'POST', url: '/auth/login' }),
      }),
    } as unknown as ArgumentsHost;

    return { host, status, json };
  }

  it('formats class-validator BadRequestException into VALIDATION_ERROR envelope', () => {
    const { host, status, json } = createHost();
    const exception = new BadRequestException({
      message: ['email must be an email', 'password must be longer than 8 characters'],
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          details: ['email must be an email', 'password must be longer than 8 characters'],
        }),
        serverTime: expect.any(String),
      }),
    );
  });

  it('preserves explicit ApiErrorCode on ForbiddenException', () => {
    const { host, status, json } = createHost();
    const exception = new ForbiddenException({
      code: 'NOT_OWNED_RESOURCE',
      message: 'Bạn không sở hữu tiệm Net này.',
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: {
          code: 'NOT_OWNED_RESOURCE',
          message: 'Bạn không sở hữu tiệm Net này.',
        },
      }),
    );
  });

  it('masks unexpected Error internals as INTERNAL_ERROR without leaking stack trace', () => {
    const { host, status, json } = createHost();
    filter.catch(new Error('PG password secret leak'), host);

    expect(status).toHaveBeenCalledWith(500);
    const payload = json.mock.calls[0][0];
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('INTERNAL_ERROR');
    expect(payload.error.message).not.toContain('secret');
  });
});

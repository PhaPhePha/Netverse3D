import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtClaims } from '../contracts/jwt-claims.interface';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AdminRolesGuard } from './admin-roles.guard';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';

function createMockContext(request: Partial<AuthenticatedRequest>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
  } as unknown as ExecutionContext;
}

describe('Admin Service Security Guards (JwtAuthGuard & AdminRolesGuard)', () => {
  const jwtService = new JwtService({
    secret: 'test-netverse3d-admin-secret',
    signOptions: { algorithm: 'HS256', expiresIn: '1h' },
    verifyOptions: { algorithms: ['HS256'] },
  });

  it('allows @Public() /health endpoint without token', async () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => key === IS_PUBLIC_KEY),
    } as unknown as Reflector;

    const jwtGuard = new JwtAuthGuard(jwtService, reflector);
    const adminRolesGuard = new AdminRolesGuard(reflector);
    const ctx = createMockContext({ headers: {} });

    expect(await jwtGuard.canActivate(ctx)).toBe(true);
    expect(adminRolesGuard.canActivate(ctx)).toBe(true);
  });

  it('rejects unauthenticated requests on Admin endpoints', async () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => undefined),
    } as unknown as Reflector;

    const jwtGuard = new JwtAuthGuard(jwtService, reflector);
    await expect(
      jwtGuard.canActivate(createMockContext({ headers: {} })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('enforces role === ADMIN by default even without explicit @Roles() decorator', () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => undefined),
    } as unknown as Reflector;

    const adminRolesGuard = new AdminRolesGuard(reflector);

    const playerReq: Partial<AuthenticatedRequest> = {
      user: { sub: 'p1', username: 'player', role: 'PLAYER' } as JwtClaims,
    };
    const ownerReq: Partial<AuthenticatedRequest> = {
      user: { sub: 'o1', username: 'owner', role: 'OWNER' } as JwtClaims,
    };
    const adminReq: Partial<AuthenticatedRequest> = {
      user: { sub: 'a1', username: 'admin', role: 'ADMIN' } as JwtClaims,
    };

    expect(() => adminRolesGuard.canActivate(createMockContext(playerReq))).toThrow(
      ForbiddenException,
    );
    expect(() => adminRolesGuard.canActivate(createMockContext(ownerReq))).toThrow(
      ForbiddenException,
    );
    expect(adminRolesGuard.canActivate(createMockContext(adminReq))).toBe(true);
  });
});

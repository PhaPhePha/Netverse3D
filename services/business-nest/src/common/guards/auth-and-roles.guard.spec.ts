import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtClaims } from '../contracts/jwt-claims.interface';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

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

describe('Business JwtAuthGuard & RolesGuard', () => {
  const jwtSecret = 'test-netverse3d-jwt-secret';
  const jwtService = new JwtService({
    secret: jwtSecret,
    signOptions: { algorithm: 'HS256', expiresIn: '1h' },
    verifyOptions: { algorithms: ['HS256'] },
  });

  it('allows access to @Public() routes without Authorization header', async () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => key === IS_PUBLIC_KEY),
    } as unknown as Reflector;

    const guard = new JwtAuthGuard(jwtService, reflector);
    const allowed = await guard.canActivate(createMockContext({ headers: {} }));

    expect(allowed).toBe(true);
  });

  it('rejects requests without Bearer token with UNAUTHORIZED', async () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => false),
    } as unknown as Reflector;

    const guard = new JwtAuthGuard(jwtService, reflector);

    await expect(
      guard.canActivate(createMockContext({ headers: {} })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('verifies valid HS256 JWT and attaches claims to request.user', async () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => false),
    } as unknown as Reflector;

    const token = await jwtService.signAsync({
      sub: 'user-uuid-001',
      username: 'quochuy',
      role: 'OWNER',
      avatarId: 'avatar-default-01',
    });

    const request: Partial<AuthenticatedRequest> = {
      headers: { authorization: `Bearer ${token}` },
    };

    const guard = new JwtAuthGuard(jwtService, reflector);
    const allowed = await guard.canActivate(createMockContext(request));

    expect(allowed).toBe(true);
    expect(request.user).toMatchObject({
      sub: 'user-uuid-001',
      username: 'quochuy',
      role: 'OWNER',
    });
  });

  it('enforces @Roles() via RolesGuard', () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => {
        if (key === IS_PUBLIC_KEY) return false;
        if (key === ROLES_KEY) return ['OWNER', 'ADMIN'];
        return undefined;
      }),
    } as unknown as Reflector;

    const rolesGuard = new RolesGuard(reflector);

    const playerReq: Partial<AuthenticatedRequest> = {
      user: { sub: 'u1', username: 'player1', role: 'PLAYER' } as JwtClaims,
    };
    expect(() => rolesGuard.canActivate(createMockContext(playerReq))).toThrow(
      ForbiddenException,
    );

    const ownerReq: Partial<AuthenticatedRequest> = {
      user: { sub: 'u2', username: 'owner1', role: 'OWNER' } as JwtClaims,
    };
    expect(rolesGuard.canActivate(createMockContext(ownerReq))).toBe(true);
  });
});

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { JwtClaims, UserRole } from '../contracts/jwt-claims.interface';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

const VALID_ROLES: ReadonlySet<UserRole> = new Set(['PLAYER', 'OWNER', 'ADMIN']);

export interface AuthenticatedRequest extends Request {
  user?: JwtClaims;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Thiếu access token trong header Authorization (Bearer <token>).',
      });
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtClaims>(token);
      if (!payload?.sub || !payload?.role || !VALID_ROLES.has(payload.role)) {
        throw new UnauthorizedException({
          code: 'UNAUTHORIZED',
          message: 'JWT payload không hợp lệ hoặc thiếu quyền (role).',
        });
      }
      request.user = payload;
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Access token không hợp lệ hoặc đã hết hạn.',
      });
    }
  }

  private extractBearerToken(request: Request): string | null {
    const authHeader = request.headers?.authorization;
    if (!authHeader || typeof authHeader !== 'string') {
      return null;
    }
    const [scheme, token] = authHeader.trim().split(/\s+/);
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return null;
    }
    return token;
  }
}

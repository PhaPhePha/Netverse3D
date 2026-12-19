import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../contracts/jwt-claims.interface';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthenticatedRequest } from './jwt-auth.guard';

/**
 * Guard bắt buộc kiểm tra RBAC cho Admin Service:
 * - Mặc định mọi route (trừ @Public()) đều yêu cầu role === 'ADMIN'.
 * - Có thể ghi đè danh sách role qua decorator @Roles(...) nếu cần.
 */
@Injectable()
export class AdminRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const declaredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredRoles: UserRole[] =
      declaredRoles && declaredRoles.length > 0 ? declaredRoles : ['ADMIN'];

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userRole = request.user?.role;

    if (!userRole || !requiredRoles.includes(userRole)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN_ROLE',
        message: `Admin Service yêu cầu quyền [${requiredRoles.join(', ')}] để truy cập.`,
      });
    }

    return true;
  }
}

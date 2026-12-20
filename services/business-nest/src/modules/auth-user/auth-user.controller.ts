import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtClaims } from '../../common/contracts/jwt-claims.interface';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUserService } from './auth-user.service';

/**
 * MODULE 4 (Phần Identity): Nguyễn Quốc Huy - 089205020847
 * Bảng DB sở hữu: business.users, business.roles, business.refresh_tokens
 * API (M1 Base + M2 Auth): GET /auth/status, GET /auth/me, GET /auth/rbac-check,
 *                          POST /auth/register, POST /auth/login, POST /auth/refresh
 */
@ApiTags('Auth & User (Mod 4)')
@Controller('auth')
export class AuthUserController {
  constructor(private readonly authUserService: AuthUserService) {}

  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Trạng thái khung module Auth/User & danh sách Roles RBAC' })
  @ApiResponse({ status: 200, description: 'Thông tin sẵn sàng của module auth-user' })
  status() {
    return this.authUserService.getStatusSummary();
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('me')
  @ApiOperation({
    summary: 'Endpoint mẫu kiểm chứng JwtAuthGuard (trả về JWT Claims hiện tại)',
  })
  @ApiResponse({ status: 200, description: 'Xác thực Bearer JWT thành công' })
  @ApiResponse({ status: 401, description: 'Thiếu hoặc sai access token (UNAUTHORIZED)' })
  me(@CurrentUser() user: JwtClaims) {
    return {
      authenticated: true,
      claims: user,
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER', 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @Get('rbac-check')
  @ApiOperation({
    summary: 'Endpoint mẫu kiểm chứng RolesGuard (chỉ cho phép OWNER hoặc ADMIN)',
  })
  @ApiResponse({ status: 200, description: 'Đủ quyền RBAC' })
  @ApiResponse({ status: 403, description: 'Không đủ quyền truy cập (FORBIDDEN_ROLE)' })
  rbacCheck(@CurrentUser() user: JwtClaims) {
    return {
      authorized: true,
      role: user.role,
      userId: user.sub,
    };
  }
}

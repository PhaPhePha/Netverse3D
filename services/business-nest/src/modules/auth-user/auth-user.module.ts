import { Controller, Get, Module } from '@nestjs/common';

/**
 * MODULE 4 (Phần Identity): Nguyễn Quốc Huy - 089205020847
 * Bảng DB sở hữu: business.users, business.roles, business.refresh_tokens
 * API: POST /auth/register, POST /auth/login, POST /auth/refresh, GET /users/me
 */
@Controller('auth')
export class AuthUserController {
  @Get('status')
  status() {
    return { module: 'auth-user', owner: 'Nguyen Quoc Huy', status: 'ready' };
  }
}

@Module({
  controllers: [AuthUserController],
})
export class AuthUserModule {}

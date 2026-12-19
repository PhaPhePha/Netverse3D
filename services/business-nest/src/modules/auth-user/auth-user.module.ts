import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUserController } from './auth-user.controller';
import { AuthUserService } from './auth-user.service';

@Module({
  controllers: [AuthUserController],
  providers: [AuthUserService, JwtAuthGuard, RolesGuard],
  exports: [AuthUserService, JwtAuthGuard, RolesGuard],
})
export class AuthUserModule {}

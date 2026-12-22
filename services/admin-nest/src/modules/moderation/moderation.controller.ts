import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtClaims } from '../../common/contracts/jwt-claims.interface';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Admin Moderation (Mod 4)')
@ApiBearerAuth('JWT-auth')
@Roles('ADMIN')
@Controller('moderation')
export class ModerationController {
  @Get('status')
  @ApiOperation({
    summary: 'Trạng thái module kiểm duyệt (bắt buộc JWT với role === ADMIN)',
  })
  @ApiResponse({ status: 200, description: 'Admin được xác thực hợp lệ' })
  @ApiResponse({ status: 401, description: 'Thiếu hoặc sai token (UNAUTHORIZED)' })
  @ApiResponse({ status: 403, description: 'Không phải tài khoản ADMIN (FORBIDDEN_ROLE)' })
  status(@CurrentUser() admin: JwtClaims) {
    return {
      module: 'moderation',
      owner: 'Nguyen Quoc Huy (089205020847)',
      table: 'admin.moderation_reviews',
      actor: {
        id: admin.sub,
        username: admin.username,
        role: admin.role,
      },
      status: 'ready',
      nextMilestone: 'M3-M4: User/Role Management, Abuse Reports, Cafe & Asset Approval',
    };
  }
}

// Controller xu ly API danh muc preset avatar va cap nhat avatar cua nguoi dung
import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtClaims } from '../../../common/contracts/jwt-claims.interface';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { UpdateAvatarDto } from '../dto/update-avatar.dto';
import { AvatarsService } from '../services/avatars.service';

@ApiTags('Avatars (Mod 3)')
@Controller('avatars')
export class AvatarsController {
  constructor(private readonly avatarsService: AvatarsService) {}

  @Public()
  @Get('presets')
  @ApiOperation({ summary: 'Lấy danh sách mẫu preset avatar 3D hợp lệ' })
  @ApiResponse({ status: 200, description: 'Danh sách preset avatar chuẩn hóa' })
  listPresets() {
    return this.avatarsService.listPresets();
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('me')
  @ApiOperation({ summary: 'Xem thông tin avatar hiện tại của người dùng đang đăng nhập' })
  @ApiResponse({ status: 200, description: 'Thông tin avatar và preset tương ứng' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập hoặc token hết hạn' })
  getMyAvatar(@CurrentUser() user: JwtClaims) {
    return this.avatarsService.getMyAvatar(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Patch('me')
  @ApiOperation({ summary: 'Cập nhật mẫu preset avatar (và tên hiển thị) của người dùng' })
  @ApiResponse({ status: 200, description: 'Cập nhật avatar thành công' })
  @ApiResponse({ status: 400, description: 'Mã preset avatar không hợp lệ (VALIDATION_ERROR)' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập hoặc token hết hạn' })
  updateMyAvatar(@CurrentUser() user: JwtClaims, @Body() dto: UpdateAvatarDto) {
    return this.avatarsService.updateMyAvatar(user.sub, dto);
  }
}

// Controller xu ly API Kham pha tiem Net cong khai va CRUD ho so tiem cho Chu tiem (Mod 3)
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtClaims } from '../../../common/contracts/jwt-claims.interface';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CreateCafeDto } from '../dto/create-cafe.dto';
import { QueryCafesDto } from '../dto/query-cafes.dto';
import { UpdateCafeDto } from '../dto/update-cafe.dto';
import { CafesService } from '../services/cafes.service';

@ApiTags('Cafes & Discovery (Mod 3)')
@Controller('cafes')
export class CafesController {
  constructor(private readonly cafesService: CafesService) {}

  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Kiểm tra trạng thái module Café, Social & Package (Mod 3)' })
  @ApiResponse({ status: 200, description: 'Module sẵn sàng nhận request' })
  status() {
    return {
      module: 'cafe-social-package',
      owner: 'Le Ly Phuc An',
      status: 'ready',
      features: ['avatars-presets', 'cafes-crud', 'cafes-discovery-redis'],
    };
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Trang Khám phá: danh sách tiệm Net đã duyệt kèm số người online' })
  @ApiResponse({ status: 200, description: 'Danh sách tiệm Net kèm thông tin phân trang' })
  discoverCafes(@Query() query: QueryCafesDto) {
    return this.cafesService.discoverCafes(query);
  }

  // Dat route tinh /mine truoc /:id de khong bi nham thanh tham so :id
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER', 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @Get('mine')
  @ApiOperation({ summary: 'Danh sách toàn bộ tiệm Net thuộc quyền sở hữu của Chủ tiệm' })
  @ApiResponse({ status: 200, description: 'Danh sách tiệm của tài khoản hiện tại' })
  @ApiResponse({ status: 403, description: 'Không đủ quyền OWNER/ADMIN (FORBIDDEN_ROLE)' })
  listMyCafes(@CurrentUser() user: JwtClaims) {
    return this.cafesService.listMyCafes(user);
  }

  @Public()
  @Get(':id')
  @ApiParam({ name: 'id', description: 'UUID hoặc slug của tiệm Net' })
  @ApiOperation({ summary: 'Xem chi tiết 1 tiệm Net theo UUID hoặc slug' })
  @ApiResponse({ status: 200, description: 'Thông tin chi tiết tiệm Net' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy tiệm Net (RESOURCE_NOT_FOUND)' })
  getCafeById(@Param('id') id: string) {
    return this.cafesService.getCafeByIdOrSlug(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER', 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @Post()
  @ApiOperation({ summary: 'Tạo hồ sơ tiệm Net cơ bản mới (trạng thái ban đầu PENDING_APPROVAL)' })
  @ApiResponse({ status: 201, description: 'Tạo tiệm Net thành công' })
  @ApiResponse({ status: 409, description: 'Trùng đường dẫn slug (CONFLICT_DUPLICATE)' })
  createCafe(@CurrentUser() user: JwtClaims, @Body() dto: CreateCafeDto) {
    return this.cafesService.createCafe(user, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER', 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @Patch(':id')
  @ApiParam({ name: 'id', description: 'UUID hoặc slug của tiệm Net cần cập nhật' })
  @ApiOperation({ summary: 'Cập nhật hồ sơ tiệm Net và đóng/mở cửa (kiểm tra quyền sở hữu)' })
  @ApiResponse({ status: 200, description: 'Cập nhật tiệm Net thành công' })
  @ApiResponse({ status: 403, description: 'Không phải chủ sở hữu tiệm (NOT_OWNED_RESOURCE)' })
  updateCafe(
    @CurrentUser() user: JwtClaims,
    @Param('id') id: string,
    @Body() dto: UpdateCafeDto,
  ) {
    return this.cafesService.updateCafe(user, id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER', 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @Delete(':id')
  @ApiParam({ name: 'id', description: 'UUID hoặc slug của tiệm Net cần xóa' })
  @ApiOperation({ summary: 'Xóa hồ sơ tiệm Net cơ bản (chặn xóa khi đang có người chơi online)' })
  @ApiResponse({ status: 200, description: 'Xóa tiệm Net thành công' })
  @ApiResponse({ status: 403, description: 'Không phải chủ sở hữu tiệm (NOT_OWNED_RESOURCE)' })
  @ApiResponse({ status: 409, description: 'Phòng vẫn đang có người chơi online' })
  deleteCafe(@CurrentUser() user: JwtClaims, @Param('id') id: string) {
    return this.cafesService.deleteCafe(user, id);
  }
}

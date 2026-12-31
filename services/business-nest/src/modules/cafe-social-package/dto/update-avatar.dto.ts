// DTO kiem tra du lieu dau vao khi nguoi dung cap nhat preset avatar va ten hien thi
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateAvatarDto {
  @ApiProperty({
    description: 'Mã preset avatar hợp lệ lấy từ GET /avatars/presets',
    example: 'avatar_cyber_01',
  })
  @IsString({ message: 'Mã avatar phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Vui lòng chọn một mẫu avatar.' })
  @MaxLength(64, { message: 'Mã avatar không vượt quá 64 ký tự.' })
  avatarId!: string;

  @ApiPropertyOptional({
    description: 'Tên hiển thị mới của người chơi trong phòng 3D (tùy chọn)',
    example: 'Phúc An',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Tên hiển thị phải là chuỗi ký tự.' })
  @MinLength(2, { message: 'Tên hiển thị cần ít nhất 2 ký tự.' })
  @MaxLength(100, { message: 'Tên hiển thị không vượt quá 100 ký tự.' })
  displayName?: string;
}

// DTO kiem tra du lieu khi Chu tiem tao ho so tiem Net co ban
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCafeDto {
  @ApiProperty({
    description: 'Tên hiển thị của tiệm Net',
    example: 'CyberZone Quận 1',
    minLength: 3,
    maxLength: 120,
  })
  @IsString({ message: 'Tên tiệm phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Vui lòng nhập tên tiệm Net.' })
  @MinLength(3, { message: 'Tên tiệm cần ít nhất 3 ký tự.' })
  @MaxLength(120, { message: 'Tên tiệm không vượt quá 120 ký tự.' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn định danh dạng kebab-case (tự sinh từ tên nếu bỏ trống)',
    example: 'cyberzone-quan-1',
    maxLength: 140,
  })
  @IsOptional()
  @IsString({ message: 'Slug phải là chuỗi ký tự.' })
  @MaxLength(140, { message: 'Slug không vượt quá 140 ký tự.' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang.',
  })
  slug?: string;

  @ApiPropertyOptional({
    description: 'Mô tả ngắn về không gian và dịch vụ của tiệm Net',
    example: 'Phòng máy cấu hình cao, không gian tối giản, có khu dùng trợ lý AI.',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi ký tự.' })
  @MaxLength(1000, { message: 'Mô tả không vượt quá 1000 ký tự.' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh đại diện của tiệm Net (tùy chọn)',
    example: 'https://cdn.netverse3d.local/cafes/cyberzone.png',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  @IsUrl({ require_tld: false }, { message: 'Đường dẫn ảnh đại diện không hợp lệ.' })
  thumbnailUrl?: string;

  @ApiPropertyOptional({
    description: 'Sức chứa người chơi đồng thời tối đa (10 - 100 CCU)',
    example: 100,
    minimum: 10,
    maximum: 100,
    default: 100,
  })
  @IsOptional()
  @IsInt({ message: 'Sức chứa phải là số nguyên.' })
  @Min(10, { message: 'Sức chứa tối thiểu là 10 người.' })
  @Max(100, { message: 'Sức chứa tối đa là 100 người theo giới hạn hệ thống.' })
  maxCapacity?: number;

  @ApiPropertyOptional({
    description: 'Trạng thái mở cửa tiếp khách của tiệm',
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái mở cửa phải là kiểu đúng/sai.' })
  isOpen?: boolean;
}

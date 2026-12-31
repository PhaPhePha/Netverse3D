// DTO kiem tra du lieu khi Chu tiem cap nhat ho so tiem Net co ban
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateCafeDto {
  @ApiPropertyOptional({
    description: 'Tên mới của tiệm Net',
    minLength: 3,
    maxLength: 120,
  })
  @IsOptional()
  @IsString({ message: 'Tên tiệm phải là chuỗi ký tự.' })
  @MinLength(3, { message: 'Tên tiệm cần ít nhất 3 ký tự.' })
  @MaxLength(120, { message: 'Tên tiệm không vượt quá 120 ký tự.' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Mô tả mới của tiệm Net',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi ký tự.' })
  @MaxLength(1000, { message: 'Mô tả không vượt quá 1000 ký tự.' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện mới của tiệm (truyền chuỗi rỗng hoặc null để xóa ảnh bìa)',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== undefined && value !== null && value !== '')
  @IsString()
  @MaxLength(512)
  @IsUrl(
    { require_tld: false, require_protocol: true, protocols: ['http', 'https'] },
    { message: 'Đường dẫn ảnh đại diện không hợp lệ.' },
  )
  thumbnailUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Sức chứa người chơi tối đa (10 - 100 CCU)',
    minimum: 10,
    maximum: 100,
  })
  @IsOptional()
  @IsInt({ message: 'Sức chứa phải là số nguyên.' })
  @Min(10, { message: 'Sức chứa tối thiểu là 10 người.' })
  @Max(100, { message: 'Sức chứa tối đa là 100 người.' })
  maxCapacity?: number;

  @ApiPropertyOptional({
    description: 'Bật/tắt trạng thái mở cửa của tiệm đã được duyệt',
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái mở cửa phải là kiểu đúng/sai.' })
  isOpen?: boolean;
}

// DTO tham so truy van cho trang Kham pha danh sach tiem Net (tim kiem, loc, phan trang)
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

// Giu nguyen undefined khi client khong truyen co boolean de default hoat dong dung
function parseOptionalBoolean(value: unknown): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return value;
}

export class QueryCafesDto {
  @ApiPropertyOptional({
    description: 'Từ khóa tìm theo tên, slug hoặc mô tả tiệm Net',
    example: 'cyberzone',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    description: 'Chỉ hiển thị các tiệm đang mở và còn chỗ trống (< maxCapacity)',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => parseOptionalBoolean(value))
  @IsBoolean()
  availableOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Bao gồm cả tiệm đã duyệt nhưng đang tạm đóng cửa',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => parseOptionalBoolean(value))
  @IsBoolean()
  includeClosed?: boolean;

  @ApiPropertyOptional({ description: 'Trang hiện tại (từ 1)', default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ description: 'Số tiệm trên mỗi trang (1 - 50)', default: 12, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 12;
}

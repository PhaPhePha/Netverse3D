import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({ example: 'dev-player-001', description: 'ID người chơi mua gói' })
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({ example: 'cyberzone-q1', description: 'ID tiệm Net 3D' })
  @IsString()
  @IsNotEmpty()
  cafeId!: string;

  @ApiProperty({ example: 'pkg-1h', description: 'ID gói thuê máy ảo' })
  @IsString()
  @IsNotEmpty()
  packageId!: string;

  @ApiPropertyOptional({ example: 'Gói 1 giờ', description: 'Tên gói hiển thị trên hóa đơn PayOS' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  packageName?: string;

  @ApiProperty({ example: 2000, minimum: 1000, maximum: 5000000, description: 'Số tiền thanh toán (VNĐ)' })
  @IsInt()
  @Min(1000)
  @Max(5000000)
  amountVnd!: number;

  @ApiProperty({ example: 60, minimum: 15, maximum: 1440, description: 'Thời lượng sử dụng máy ảo (phút)' })
  @IsInt()
  @Min(15)
  @Max(1440)
  durationMinutes!: number;
}

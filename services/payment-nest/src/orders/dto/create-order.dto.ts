import { IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  cafeId!: string;

  @IsString()
  @IsNotEmpty()
  packageId!: string;

  @IsInt()
  @Min(1000)
  @Max(5000000)
  amountVnd!: number;

  @IsInt()
  @Min(15)
  @Max(1440)
  durationMinutes!: number;
}

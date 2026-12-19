import { IsObject, IsOptional, IsString } from 'class-validator';

export class PayOsWebhookDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  desc?: string;

  @IsObject()
  data!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  signature?: string;
}

import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PayOsWebhookDto } from './dto/payos-webhook.dto';
import { WebhooksService } from './webhooks.service';

@ApiTags('PayOS Webhooks & Idempotency (Mod 5)')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('payos')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Nhận callback PayOS, xác thực HMAC-SHA256 & cấp quyền Idempotent' })
  handlePayOsWebhook(@Body() payload: PayOsWebhookDto) {
    return this.webhooksService.handlePayOsWebhook(payload);
  }

  @Get('events')
  @ApiOperation({ summary: 'Nhật ký các webhook PayOS đã tiếp nhận' })
  listWebhookEvents() {
    return {
      items: this.webhooksService.listEventLogs(),
    };
  }
}

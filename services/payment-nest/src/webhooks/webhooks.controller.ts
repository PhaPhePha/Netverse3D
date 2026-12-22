import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { PayOsWebhookDto } from './dto/payos-webhook.dto';
import { WebhooksService } from './webhooks.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('payos')
  @HttpCode(HttpStatus.OK)
  handlePayOsWebhook(@Body() payload: PayOsWebhookDto) {
    return this.webhooksService.handlePayOsWebhook(payload);
  }

  @Get('events')
  listWebhookEvents() {
    return {
      items: this.webhooksService.listEventLogs(),
    };
  }
}

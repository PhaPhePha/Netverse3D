import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { loadPaymentConfig } from '../config/payment.config';
import { computePayOsHmacSignature } from '../payos/payos-signature.util';
import { WebhooksService } from '../webhooks/webhooks.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

@ApiTags('PayOS Orders (Mod 5)')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly webhooksService: WebhooksService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Tạo đơn thanh toán PayOS Sandbox (trả về checkoutUrl & VietQR)' })
  createOrder(@Body() dto: CreateOrderDto) {
    return this.ordersService.createOrder(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách đơn hàng PayOS (lọc tùy chọn theo userId)' })
  listOrders(@Query('userId') userId?: string) {
    return {
      items: this.ordersService.listOrders(userId),
    };
  }

  @Get(':orderCode')
  @ApiOperation({ summary: 'Tra cứu chi tiết & trạng thái 1 đơn hàng PayOS' })
  getOrder(@Param('orderCode', ParseIntPipe) orderCode: number) {
    return this.ordersService.getByOrderCodeOrThrow(orderCode);
  }

  @Post(':orderCode/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hủy đơn hàng PayOS đang chờ thanh toán (PENDING -> CANCELLED)' })
  cancelOrder(
    @Param('orderCode', ParseIntPipe) orderCode: number,
    @Body() body?: { reason?: string },
  ) {
    return this.ordersService.cancelOrder(orderCode, body?.reason);
  }

  @Post(':orderCode/simulate-sandbox-payment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Giả lập callback PayOS Webhook hợp lệ (chỉ hoạt động ở môi trường dev/sandbox để kiểm thử luồng QR -> Kafka -> Entitlement)',
  })
  async simulateSandboxPayment(@Param('orderCode', ParseIntPipe) orderCode: number) {
    const cfg = loadPaymentConfig();
    if (cfg.nodeEnv === 'production') {
      throw new ForbiddenException('Sandbox payment simulator is disabled in production');
    }

    const order = this.ordersService.getByOrderCodeOrThrow(orderCode);
    const data = {
      orderCode: order.orderCode,
      amount: order.amountVnd,
      description: order.bankInfo.transferContent,
      accountNumber: order.bankInfo.accountNumber,
      reference: `SIM_${order.orderCode}`,
      transactionDateTime: new Date().toISOString(),
      currency: 'VND',
      paymentLinkId: order.payosPaymentLinkId,
      code: '00',
      desc: 'success',
    };

    const effectiveKey =
      cfg.payosChecksumKey && cfg.payosChecksumKey !== 'your_payos_checksum_key'
        ? cfg.payosChecksumKey
        : 'sandbox_simulator_checksum_key';

    const signature = computePayOsHmacSignature(data, effectiveKey);
    const webhookResult = await this.webhooksService.handlePayOsWebhook(
      {
        code: '00',
        desc: 'success',
        data,
        signature,
      },
      effectiveKey,
    );

    return {
      simulated: true,
      order: this.ordersService.getByOrderCodeOrThrow(orderCode),
      webhook: webhookResult,
    };
  }
}

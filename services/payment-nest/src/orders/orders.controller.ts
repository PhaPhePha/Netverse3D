import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  createOrder(@Body() dto: CreateOrderDto) {
    return this.ordersService.createOrder(dto);
  }

  @Get()
  listOrders(@Query('userId') userId?: string) {
    return {
      items: this.ordersService.listOrders(userId),
    };
  }

  @Get(':orderCode')
  getOrder(@Param('orderCode', ParseIntPipe) orderCode: number) {
    return this.ordersService.getByOrderCodeOrThrow(orderCode);
  }
}

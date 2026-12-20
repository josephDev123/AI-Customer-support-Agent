import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type CreateOrderDto,
  CreateOrderSchema,
  type OrderLookupDto,
  OrderLookupSchema,
  OrderQuerySchema,
  type OrderQueryDto,
  type UpdateOrderDto,
  UpdateOrderSchema,
} from './dto/order.dto.js';
import { OrderService } from './order.service.js';
import { Public } from '@nestjs/authentication';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Public()
  @Post()
  async createOrder(@Body({ schema: CreateOrderSchema }) body: CreateOrderDto) {
    return this.orderService.createOrder(body);
  }

  @Get()
  async listOrders(@Query({ schema: OrderQuerySchema }) query: OrderQueryDto) {
    return this.orderService.listOrders(query);
  }

  @Public()
  @Post('lookup')
  async lookupOrder(
    @Body({ schema: OrderLookupSchema }) query: OrderLookupDto,
  ) {
    return this.orderService.lookupOrder(query);
  }

  @Get(':id')
  async getOrder(@Param('id', ParseIntPipe) id: number) {
    return this.orderService.getOrder(id);
  }

  @Patch(':id')
  async updateOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: UpdateOrderSchema }) body: UpdateOrderDto,
  ) {
    return this.orderService.updateOrder(id, body);
  }
}

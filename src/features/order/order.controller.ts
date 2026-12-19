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
import { ZodValidationPipe } from '../../shared/validation/zodValidation.js';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async createOrder(
    @Body(new ZodValidationPipe(CreateOrderSchema)) body: CreateOrderDto,
  ) {
    return this.orderService.createOrder(body);
  }

  @Get()
  async listOrders(
    @Query(new ZodValidationPipe(OrderQuerySchema)) query: OrderQueryDto,
  ) {
    // const parsed = OrderQuerySchema.safeParse(query);
    // if (!parsed.success) {
    //   throw new BadRequestException(parsed.error.issues);
    // }

    return this.orderService.listOrders(query);
  }

  @Post('lookup')
  async lookupOrder(
    @Body(new ZodValidationPipe(OrderLookupSchema)) query: OrderLookupDto,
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
    @Body(new ZodValidationPipe(UpdateOrderSchema)) body: UpdateOrderDto,
  ) {
    // const parsed = UpdateOrderSchema.safeParse(body);
    // if (!parsed.success) {
    //   throw new BadRequestException(parsed.error.issues);
    // }

    return this.orderService.updateOrder(id, body);
  }
}

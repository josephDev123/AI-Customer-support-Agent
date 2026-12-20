import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  CreateOrderDto,
  OrderLookupDto,
  OrderQueryDto,
  UpdateOrderDto,
} from './dto/order.dto.js';

@Injectable()
export class OrderRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateOrderDto) {
    return this.prisma.order.create({ data });
  }

  findMany(filters: OrderQueryDto) {
    return this.prisma.order.findMany({
      where: filters,
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.order.findUnique({ where: { id } });
  }

  findByOrderNumberAndCustomerEmail({ orderNumber }: OrderLookupDto) {
    return this.prisma.order.findFirst({
      where: {
        orderNumber,
        // customer: { is: { email } },
      },
      select: {
        orderNumber: true,
        status: true,
        customer: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  update(id: number, data: UpdateOrderDto) {
    return this.prisma.order.update({
      where: { id },
      data,
    });
  }
}

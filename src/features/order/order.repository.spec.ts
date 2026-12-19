import { describe, expect, it, jest } from '@jest/globals';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OrderRepository } from './order.repository.js';

describe('OrderRepository', () => {
  it('looks up an order by number and related customer email, selecting only status fields', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      orderNumber: 'ORDER-7',
      status: 'PROCESSING',
    });
    const prisma = {
      order: { findFirst },
    } as unknown as PrismaService;
    const repository = new OrderRepository(prisma);

    await repository.findByOrderNumberAndCustomerEmail({
      orderNumber: 'ORDER-7',
      email: 'customer@example.com',
    });

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        orderNumber: 'ORDER-7',
        customer: { is: { email: 'customer@example.com' } },
      },
      select: {
        orderNumber: true,
        status: true,
      },
    });
  });
});

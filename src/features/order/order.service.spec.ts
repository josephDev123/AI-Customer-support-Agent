import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import { OrderRepository } from './order.repository.js';
import { OrderService } from './order.service.js';

describe('OrderService', () => {
  it('returns an order status for a matching order and email', async () => {
    const order = { orderNumber: 'ORDER-7', status: 'PROCESSING' };
    const orderRepository = {
      findByOrderNumberAndCustomerEmail: jest.fn().mockResolvedValue(order),
    } as unknown as OrderRepository;
    const service = new OrderService(orderRepository);

    await expect(
      service.lookupOrder({
        orderNumber: 'ORDER-7',
        email: 'customer@example.com',
      }),
    ).resolves.toEqual(order);
  });

  it('returns not found when the order number does not belong to the email', async () => {
    const orderRepository = {
      findByOrderNumberAndCustomerEmail: jest.fn().mockResolvedValue(null),
    } as unknown as OrderRepository;
    const service = new OrderService(orderRepository);

    await expect(
      service.lookupOrder({
        orderNumber: 'ORDER-7',
        email: 'customer@example.com',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

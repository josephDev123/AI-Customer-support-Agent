import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { OrderController } from './order.controller.js';
import { OrderService } from './order.service.js';

describe('OrderController', () => {
  let controller: OrderController;
  const orderService = {
    createOrder: jest.fn(),
    listOrders: jest.fn(),
    getOrder: jest.fn(),
    lookupOrder: jest.fn(),
    updateOrder: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [{ provide: OrderService, useValue: orderService }],
    }).compile();

    controller = module.get<OrderController>(OrderController);
  });

  it('validates and delegates order creation', async () => {
    const data = {
      customerId: 7,
      orderNumber: 'ORDER-7',
      subtotal: 100,
      totalAmount: 100,
    };
    orderService.createOrder.mockResolvedValue({ id: 1, ...data });

    await expect(controller.createOrder(data)).resolves.toEqual({
      id: 1,
      ...data,
    });
    expect(orderService.createOrder).toHaveBeenCalledWith(data);
  });

  it('rejects invalid order data', async () => {
    await expect(
      controller.createOrder({ customerId: -1 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(orderService.createOrder).not.toHaveBeenCalled();
  });

  it('parses optional customer and status list filters', async () => {
    orderService.listOrders.mockResolvedValue([]);

    await expect(
      controller.listOrders({ customerId: '7', status: 'PROCESSING' }),
    ).resolves.toEqual([]);
    expect(orderService.listOrders).toHaveBeenCalledWith({
      customerId: 7,
      status: 'PROCESSING',
    });
  });

  it('delegates ownership-checked order lookup', async () => {
    const query = {
      orderNumber: 'ORDER-7',
      email: 'customer@example.com',
    };
    const order = { orderNumber: 'ORDER-7', status: 'PROCESSING' };
    orderService.lookupOrder.mockResolvedValue(order);

    await expect(controller.lookupOrder(query)).resolves.toEqual(order);
    expect(orderService.lookupOrder).toHaveBeenCalledWith(query);
  });

  it('rejects empty partial updates', async () => {
    await expect(controller.updateOrder(1, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(orderService.updateOrder).not.toHaveBeenCalled();
  });
});

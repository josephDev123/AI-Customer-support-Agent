import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type {
  CreateOrderDto,
  OrderLookupDto,
  OrderQueryDto,
  UpdateOrderDto,
} from './dto/order.dto.js';
import { OrderRepository } from './order.repository.js';

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(private readonly orderRepository: OrderRepository) {}

  async createOrder(data: CreateOrderDto) {
    try {
      return await this.orderRepository.create(data);
    } catch (error) {
      throw this.mapDatabaseError(error);
    }
  }

  async listOrders(filters: OrderQueryDto) {
    try {
      return await this.orderRepository.findMany(filters);
    } catch (error) {
      throw this.mapDatabaseError(error);
    }
  }

  async getOrder(id: number) {
    try {
      const order = await this.orderRepository.findById(id);
      if (!order) {
        throw new NotFoundException('The requested order was not found.');
      }
      return order;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw this.mapDatabaseError(error);
    }
  }

  async lookupOrder(query: OrderLookupDto) {
    try {
      const order =
        await this.orderRepository.findByOrderNumberAndCustomerEmail(query);
      if (!order) {
        throw new NotFoundException(
          'No order matching that order number and email was found.',
        );
      }
      return order;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw this.mapDatabaseError(error);
    }
  }

  async updateOrder(id: number, data: UpdateOrderDto) {
    try {
      return await this.orderRepository.update(id, data);
    } catch (error) {
      throw this.mapDatabaseError(error);
    }
  }

  private mapDatabaseError(error: unknown): Error {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2000':
        case 'P2003':
        case 'P2011':
          return new BadRequestException(
            'The order contains invalid database values.',
          );
        case 'P2002':
          return new ConflictException(
            'An order with this order number already exists.',
          );
        case 'P2025':
          return new NotFoundException('The requested order was not found.');
        case 'P2024':
          return new ServiceUnavailableException(
            'The database is busy. Please try again shortly.',
          );
        case 'P1001':
        case 'P1002':
        case 'P1017':
          return new ServiceUnavailableException(
            'The database is temporarily unavailable. Please try again shortly.',
          );
        default:
          this.logDatabaseError(error);
          return new InternalServerErrorException(
            'We could not process the order.',
          );
      }
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      return new BadRequestException('The order contains invalid data.');
    }

    if (error instanceof Prisma.PrismaClientInitializationError) {
      this.logDatabaseError(error);
      return new ServiceUnavailableException(
        'The database is temporarily unavailable. Please try again shortly.',
      );
    }

    this.logDatabaseError(error);
    return new InternalServerErrorException('We could not process the order.');
  }

  private logDatabaseError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error(message);
  }
}

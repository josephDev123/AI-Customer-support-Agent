import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { normalize } from '../../shared/normalize.js';

@Injectable()
export class UserRepository {
  constructor(private readonly prismaClient: PrismaService) {}

  create(data: Prisma.UserCreateInput) {
    return this.prismaClient.user.create({ data });
  }

  findByEmail(email: string) {
    return this.prismaClient.user.findUnique({
      where: { email: normalize(email) },
    });
  }

  findById(id: number) {
    return this.prismaClient.user.findUnique({ where: { id } });
  }

  update(id: number, data: Prisma.UserUpdateInput) {
    return this.prismaClient.user.update({ where: { id }, data });
  }

  delete(id: number) {
    return this.prismaClient.user.delete({ where: { id } });
  }

  /** Only if `email` is still the user's address: a link sent to an old one verifies nothing. */
  async markEmailVerified(id: string, email: string): Promise<boolean> {
    const result = await this.prismaClient.user.updateMany({
      where: {
        id: Number(id),
        email: email,
      },
      data: {
        emailVerifiedAt: new Date(),
      },
    });

    return result.count > 0;
  }

  async updatePasswordHash(userId: string, passwordHash: string) {
    return this.prismaClient.user.update({
      where: {
        id: Number(userId),
      },
      data: {
        password: passwordHash,
      },
    });
  }
}

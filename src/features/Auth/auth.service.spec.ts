import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import type { PasswordHasher } from '@nestjs/authentication';
import type { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

const now = new Date('2026-12-19T00:00:00.000Z');

const verifiedUser = {
  id: 42,
  email: 'jane@example.com',
  password: '$scrypt$hashed-password',
  firstName: 'Jane',
  lastName: 'Doe',
  emailVerifiedAt: now,
  createdAt: now,
  updatedAt: now,
};

describe('AuthService.signIn', () => {
  it('returns the mapped user without password for valid, verified credentials', async () => {
    const authRepository = {
      findByEmail: jest.fn<() => Promise<typeof verifiedUser>>().mockResolvedValue(verifiedUser),
    } as unknown as AuthRepository;
    const passwordHasher = {
      verify: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
    } as unknown as PasswordHasher;
    const service = new AuthService(authRepository, passwordHasher);

    const result = await service.signIn({
      email: 'jane@example.com',
      password: 'Password123',
    });

    expect(authRepository.findByEmail).toHaveBeenCalledWith('jane@example.com');
    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'Password123',
      verifiedUser.password,
    );
    expect(result).toEqual({
      id: '42',
      email: 'jane@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
      emailVerifiedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    expect('password' in result).toBe(false);
  });

  it('calls passwordHasher.verify with undefined and throws UnauthorizedException when user is not found', async () => {
    const authRepository = {
      findByEmail: jest.fn<() => Promise<null>>().mockResolvedValue(null),
    } as unknown as AuthRepository;
    const passwordHasher = {
      verify: jest.fn<() => Promise<boolean>>().mockResolvedValue(false),
    } as unknown as PasswordHasher;
    const service = new AuthService(authRepository, passwordHasher);

    await expect(
      service.signIn({
        email: 'missing@example.com',
        password: 'Password123',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'Password123',
      undefined,
    );
  });

  it('throws UnauthorizedException when password is wrong', async () => {
    const authRepository = {
      findByEmail: jest.fn<() => Promise<typeof verifiedUser>>().mockResolvedValue(verifiedUser),
    } as unknown as AuthRepository;
    const passwordHasher = {
      verify: jest.fn<() => Promise<boolean>>().mockResolvedValue(false),
    } as unknown as PasswordHasher;
    const service = new AuthService(authRepository, passwordHasher);

    await expect(
      service.signIn({
        email: 'jane@example.com',
        password: 'WrongPassword',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws ForbiddenException when password is valid but email is unverified', async () => {
    const unverifiedUser = { ...verifiedUser, emailVerifiedAt: null };
    const authRepository = {
      findByEmail: jest.fn<() => Promise<typeof unverifiedUser>>().mockResolvedValue(unverifiedUser),
    } as unknown as AuthRepository;
    const passwordHasher = {
      verify: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
    } as unknown as PasswordHasher;
    const service = new AuthService(authRepository, passwordHasher);

    await expect(
      service.signIn({
        email: 'jane@example.com',
        password: 'Password123',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws UnauthorizedException for an unverified user with a wrong password', async () => {
    const unverifiedUser = { ...verifiedUser, emailVerifiedAt: null };
    const authRepository = {
      findByEmail: jest.fn<() => Promise<typeof unverifiedUser>>().mockResolvedValue(unverifiedUser),
    } as unknown as AuthRepository;
    const passwordHasher = {
      verify: jest.fn<() => Promise<boolean>>().mockResolvedValue(false),
    } as unknown as PasswordHasher;
    const service = new AuthService(authRepository, passwordHasher);

    await expect(
      service.signIn({
        email: 'jane@example.com',
        password: 'WrongPassword',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

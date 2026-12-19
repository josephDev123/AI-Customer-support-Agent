import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { registerDTO } from './dtos/register.dto.js';
import { type signInDto } from './dtos/sign-in.dto.js';
import { AuthRepository } from './auth.repository.js';
import { Prisma } from '../../generated/prisma/client.js';
import { toUser } from '../User/UserMapper.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(input: registerDTO) {
    const password = await this.passwordHasher.hash(input.password);

    try {
      const user = await this.authRepository.register({
        email: input.email,
        password,
        firstName: input.firstName,
        lastName: input.lastName,
      });

      const { password: _password, ...safeUser } = user;

      return safeUser;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A user with this email already exists.');
      }

      throw error;
    }
  }

  async signIn(input: signInDto) {
    const user = await this.authRepository.findByEmail(input.email);
    const isPasswordValid = await this.passwordHasher.verify(
      input.password,
      user?.password,
    );

    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (user.emailVerifiedAt === null) {
      throw new ForbiddenException(
        'Please verify your email address before signing in.',
      );
    }

    return toUser(user);
  }
}

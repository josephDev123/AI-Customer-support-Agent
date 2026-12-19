import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { toUser, type IUser } from '../User/UserMapper.js';
import { UserRepository } from '../User/user.repository.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<IUser> {
  constructor(
    private readonly usersRepository: UserRepository,
    registry: AuthenticationRegistry,
  ) {
    // The key, issuer and audience come from the `accessToken` options.
    super({ realm: 'store' });
    // Second in the chain, after SessionAuth (order 0).
    registry.registerProvider(this, { order: 1 });
  }

  // Called after the signature and claims checked out.
  // Returning null (the user was deleted) rejects the token.
  async validate({ sub }: JwtClaims) {
    const result = sub
      ? await this.usersRepository.findById(Number(sub))
      : null;
    return result ? toUser(result) : null;
  }
}

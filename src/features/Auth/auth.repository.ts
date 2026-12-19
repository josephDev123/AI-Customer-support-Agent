import { Injectable } from '@nestjs/common';
import { registerDTO } from './dtos/register.dto.js';
import { UserRepository } from '../User/user.repository.js';

@Injectable()
export class AuthRepository {
  constructor(private readonly userRepository: UserRepository) {}

  register(input: Omit<registerDTO, 'password'> & { password: string }) {
    return this.userRepository.create(input);
  }

  findByEmail(email: string) {
    return this.userRepository.findByEmail(email);
  }
}

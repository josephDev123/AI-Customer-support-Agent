import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UserModule } from '../User/user.module.js';
import { PasswordHasher } from '@nestjs/authentication';
import { AuthRepository } from './auth.repository.js';
import { EmailVerificationMailer } from '../verifyEmail/emailverification.mailer.js';
import { JwtAuth } from '../JWTProvider/jwtAuth.service.js';
import { PasswordResetMailer } from '../password-reset-provider/password-reset-mailer.js';
import { PrismaAuthenticationStore } from './auth.store.js';

@Module({
  imports: [UserModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthRepository,
    PasswordHasher,
    EmailVerificationMailer,
    JwtAuth,
    PasswordResetMailer,
    PrismaAuthenticationStore,
  ],
})
export class AuthModule {}

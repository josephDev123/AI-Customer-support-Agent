import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  Injectable,
  Post,
  Res,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { Response } from 'express';
import { type registerDTO } from './dtos/register.dto.js';
import { ZodValidationPipe } from '../../shared/validation/zodValidation.js';
import { AuthService } from './auth.service.js';
import { registerSchema } from './schemas/register.schema.js';
import {
  CurrentUser,
  EmailVerificationService,
  PasswordResetService,
  Public,
  TokenService,
  type TokenPair,
} from '@nestjs/authentication';
import { type IUser, toUser } from '../User/UserMapper.js';
import { type signInDto } from './dtos/sign-in.dto.js';
import { SigninSchema } from './schemas/signInSchema.js';
import z from 'zod';
import {
  type ResetPasswordDto,
  resetPasswordSchema,
} from './schemas/reset-password-schema.js';

@Injectable()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mailVerificationMailer: EmailVerificationService,
    private readonly tokenService: TokenService,
    private readonly adapterHost: HttpAdapterHost,
    private readonly passwordResetService: PasswordResetService,
  ) {}

  private setAuthCookies(res: Response, tokens: TokenPair) {
    const adapter = this.adapterHost.httpAdapter;
    const secure = process.env.NODE_ENV === 'production';

    const option = {
      maxAge: tokens.expiresIn * 1000,
      httpOnly: true,
      secure,
      sameSite: 'lax' as const,
      path: '/',
    };

    adapter.setCookie(res, 'accessToken', tokens.accessToken, option);
    adapter.setCookie(res, 'refreshToken', tokens.refreshToken, option);
  }

  @Public()
  @Post('sign-up')
  async Register(@Body({ schema: registerSchema }) body: registerDTO) {
    const result = await this.authService.register(body);
    await this.mailVerificationMailer.send(toUser({ ...result, password: '' }));
    return result;
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async SignIn(
    @Body({ schema: SigninSchema }) body: signInDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.authService.signIn(body);
    const tokens = await this.tokenService.issue(user.id, {
      method: 'password',
    });

    this.setAuthCookies(res, tokens);

    return { user };
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body('refreshToken') refreshToken: string) {
    return this.tokenService.refresh(refreshToken);
  }

  @Public()
  @Post('verify')
  @HttpCode(200)
  async verify(
    @Body({ schema: z.object({ token: z.string().min(1) }) })
    body: {
      token: string;
    },
  ) {
    const verified = await this.mailVerificationMailer.verify(body.token);
    if (!verified) {
      throw new BadRequestException('Invalid or expired link');
    }
    return { email: verified.email, emailVerified: true };
  }

  // "Send the link again", to the signed-in customer's current address.
  @Post('verification')
  @HttpCode(202)
  async resend(@CurrentUser() user: IUser) {
    if (user.emailVerifiedAt) {
      throw new ConflictException('Email address already verified');
    }
    await this.mailVerificationMailer.send(user);
  }

  @Public()
  @Post('forgot')
  @HttpCode(202)
  forgot(
    @Body({ schema: z.object({ email: z.email() }) })
    body: {
      email: string;
    },
  ) {
    this.passwordResetService.request(body.email);
  }

  // Called by the page the link opens, with the token from its URL and the new password.
  @Public()
  @Post('reset')
  @HttpCode(200)
  async reset(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    const result = await this.passwordResetService.reset(
      body.token,
      body.password,
      { signIn: true },
    );
    if (!result) {
      throw new BadRequestException('Invalid or expired link');
    }
    return { mfaRequired: result.signedIn?.session.mfa === 'pending' };
  }
}

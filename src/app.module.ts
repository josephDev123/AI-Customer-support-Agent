import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CustomerSupportModule } from './features/customer-support/customer-support.module.js';
import { OrderModule } from './features/order/order.module.js';
import { AuthModule } from './features/Auth/auth.module.js';
import { Env_validation } from './shared/schemas/env.validation.js';
import { appConfig } from './config/appConfig.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { createObserveModule } from '@nestjs/observe';
import {
  FileTemplateEngine,
  LogMailTransport,
  MailModule,
  ResendTransport,
} from '@nestjs/mail';
import { join } from 'node:path';
import { AuthenticationModule } from '@nestjs/authentication';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: Env_validation,
      load: [appConfig],
    }),

    AuthenticationModule.forRoot({
      accessToken: {
        key: process.env.JWT_SECRET!,
        issuer: process.env.JWT_ISSUER!,
        audience: process.env.JWT_AUDIENCE!,
        ttl: '15m',
      },
      emailVerification: { url: `${process.env.APP_URL}/verify-email` },
      passwordReset: { url: `${process.env.APP_URL}/reset-password` },
    }),

    MailModule.forRootAsync({
      useFactory: () => ({
        // Your provider in production. In development, each email (links
        // included) is printed to the log.
        transport: process.env.RESEND_API_KEY
          ? new ResendTransport({ apiKey: process.env.RESEND_API_KEY })
          : new LogMailTransport(),
        // The emails' HTML: the templates in mail/templates, next to this file
        templates: new FileTemplateEngine({
          dir: join(import.meta.dirname, 'mail/templates'),
        }),
        from: `Accounts <${process.env.RESEND_FROM_EMAIL}>`,
      }),
    }),

    CustomerSupportModule,
    OrderModule,
    AuthModule,
    PrismaModule,
    // ObserveModule.forRoot({
    //   appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
    //   appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
    //   serviceId: 'customer-support-agent',
    // }),
  ],
})
export class AppModule {}

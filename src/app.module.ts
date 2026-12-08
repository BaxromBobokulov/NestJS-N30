import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { PrismaModule } from './prisma/prisma.module.js';
import { ThrottlerModule } from '@nestjs/throttler';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // .env ni o'qiydi (DATABASE_URL va boshqalar)
    ConfigModule.forRoot({ isGlobal: true }),

    PrismaModule,

    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'NestJs',
    }),

    // Rate limiting: standart 60 soniyada 10 so'rov, endpointlarda @Throttle bilan aniqlanadi
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 10 }]),

    UsersModule,

    AuthModule,
  ],
})
export class AppModule {}

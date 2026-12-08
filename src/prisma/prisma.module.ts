import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Global: AppModule da bir marta import qilinadi, keyin istalgan serviceda inject qilinadi
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}

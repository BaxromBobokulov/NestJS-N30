import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const OTP_TTL_MS = 2 * 60 * 1000; // kod 2 daqiqa amal qiladi
const RESEND_COOLDOWN_MS = 60 * 1000; // qayta yuborish 60 soniyadan keyin
const MAX_ATTEMPTS = 3; // 3 ta noto'g'ri urinishdan keyin kod bekor qilinadi
const BCRYPT_ROUNDS = 10;

// Xatolarda aniq sababni aytmaymiz: kod yo'qmi, muddati o'tganmi yoki noto'g'rimi, bir xil javob
const INVALID_OTP_MESSAGE = "Kod noto'g'ri yoki muddati o'tgan";
const TRY_LATER_MESSAGE = "Iltimos, birozdan so'ng qayta urinib ko'ring";

type OtpData = { codeHash: string; attempts: number; expiresAt: Date; sentAt: Date };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  async sendOtp(email: string) {
    const code = randomInt(100000, 1000000).toString();
    const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);
    const now = new Date();
    const data: OtpData = {
      codeHash,
      attempts: 0,
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      sentAt: now,
    };

    await this.saveOtp(email, data, now);

    try {
      await this.mailService.sendOtp(email, code, OTP_TTL_MS / 60_000);
    } catch (e) {
      // Kod yoki email matnini logga yozmaymiz, faqat xato turini
      this.logger.error(`OTP email yuborilmadi: ${(e as Error).name}`);
      // Yuborilmagan kod qolib ketmasin, foydalanuvchi darhol qayta so'ray olsin
      await this.prisma.otp.deleteMany({ where: { email, codeHash } });
      throw new ServiceUnavailableException(TRY_LATER_MESSAGE);
    }

    return { message: 'Tasdiqlash kodi emailga yuborildi' };
  }

  async verifyOtp(email: string, otp: string) {
    const record = await this.prisma.otp.findUnique({ where: { email } });

    if (!record || record.expiresAt <= new Date() || record.attempts >= MAX_ATTEMPTS) {
      if (record) await this.prisma.otp.deleteMany({ where: { id: record.id } });
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }

    const isValid = await bcrypt.compare(otp, record.codeHash);

    if (!isValid) {
      await this.prisma.otp.updateMany({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      // 3-noto'g'ri urinishdan keyin kod bekor qilinadi
      await this.prisma.otp.deleteMany({
        where: { id: record.id, attempts: { gte: MAX_ATTEMPTS } },
      });
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }

    // Tasdiqlangandan keyin o'chiriladi. count === 0 bo'lsa, kodni parallel so'rov
    // allaqachon ishlatgan: bitta kod ikki marta ishlatilmasin.
    const { count } = await this.prisma.otp.deleteMany({
      where: { id: record.id, codeHash: record.codeHash },
    });
    if (count === 0) throw new BadRequestException(INVALID_OTP_MESSAGE);

    return { message: 'Email tasdiqlandi' };
  }

  // Yangi kodni saqlaydi. Avvalgi kod 60 soniyadan oldin yuborilgan bo'lsa, 429 qaytaradi.
  // Tekshiruv va yozish bitta so'rovda: parallel so'rovlar cheklovni chetlab o'ta olmaydi.
  private async saveOtp(email: string, data: OtpData, now: Date) {
    const cooldownStart = new Date(now.getTime() - RESEND_COOLDOWN_MS);

    const { count } = await this.prisma.otp.updateMany({
      where: { email, sentAt: { lte: cooldownStart } },
      data,
    });
    if (count > 0) return;

    try {
      await this.prisma.otp.create({ data: { email, ...data } });
    } catch (e) {
      // P2002: bu email uchun kod bor va hali 60 soniya o'tmagan
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new HttpException(TRY_LATER_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
      }
      throw e;
    }
  }


    private async saveOtp(email: string, data: OtpData, now: Date) {
    const cooldownStart = new Date(now.getTime() - RESEND_COOLDOWN_MS);

    const { count } = await this.prisma.otp.updateMany({
      where: { email, sentAt: { lte: cooldownStart } },
      data,
    });
    if (count > 0) return;

    try {
      await this.prisma.otp.create({ data: { email, ...data } });
    } catch (e) {
      // P2002: bu email uchun kod bor va hali 60 soniya o'tmagan
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new HttpException(TRY_LATER_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
      }
      throw e;
    }
  }


    async verifyOtp(email: string, otp: string) {
    const record = await this.prisma.otp.findUnique({ where: { email } });

    if (!record || record.expiresAt <= new Date() || record.attempts >= MAX_ATTEMPTS) {
      if (record) await this.prisma.otp.deleteMany({ where: { id: record.id } });
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }

    const isValid = await bcrypt.compare(otp, record.codeHash);

    if (!isValid) {
      await this.prisma.otp.updateMany({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      // 3-noto'g'ri urinishdan keyin kod bekor qilinadi
      await this.prisma.otp.deleteMany({
        where: { id: record.id, attempts: { gte: MAX_ATTEMPTS } },
      });
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }

    // Tasdiqlangandan keyin o'chiriladi. count === 0 bo'lsa, kodni parallel so'rov
    // allaqachon ishlatgan: bitta kod ikki marta ishlatilmasin.
    const { count } = await this.prisma.otp.deleteMany({
      where: { id: record.id, codeHash: record.codeHash },
    });
    if (count === 0) throw new BadRequestException(INVALID_OTP_MESSAGE);

    return { message: 'Email tasdiqlandi' };
  }
}

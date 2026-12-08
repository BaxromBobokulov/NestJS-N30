import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { otpEmailTemplate } from './templates/otp-email.template.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  // SMTP sozlanmagan bo'lsa null: ilova baribir ishga tushadi, faqat email yuborilmaydi
  private readonly transporter: Transporter | null = null;
  private readonly from: string = '';

  constructor(configService: ConfigService) {
    const host = configService.get<string>('SMTP_HOST');
    const user = configService.get<string>('SMTP_USER');
    const pass = configService.get<string>('SMTP_PASS');

    if (!host || !user || !pass) {
      this.logger.warn(
        "SMTP sozlanmagan (.env da SMTP_HOST, SMTP_USER, SMTP_PASS kerak). Email yuborilmaydi.",
      );
      return;
    }

    const port = Number(configService.get<string>('SMTP_PORT') ?? 587);
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // 465 -> SSL, 587 -> STARTTLS
      auth: { user, pass },
    });
    this.from = configService.get<string>('SMTP_FROM') ?? user;
  }

  async sendOtp(to: string, code: string, ttlMinutes: number): Promise<void> {
    if (!this.transporter) {
      throw new Error('SMTP sozlanmagan');
    }
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: 'Tasdiqlash kodi',
      text: `Tasdiqlash kodingiz: ${code}. Kod ${ttlMinutes} daqiqa amal qiladi.`,
      html: otpEmailTemplate(code, ttlMinutes),
    });
  }
}

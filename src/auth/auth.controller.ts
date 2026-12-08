import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { SendOtpDto } from './dto/send-otp.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';

@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('send-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } }) // bitta IP: daqiqasiga 3 ta so'rov
  @ApiOperation({ summary: 'Emailga 6 xonali tasdiqlash kodini yuborish' })
  @ApiOkResponse({ description: 'Kod yuborildi' })
  @ApiBadRequestResponse({ description: "Email formati noto'g'ri" })
  @ApiTooManyRequestsResponse({ description: 'Qayta yuborish 60 soniyadan keyin mumkin' })
  @ApiServiceUnavailableResponse({ description: 'Email yuborib bo\'lmadi' })
  sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto.email);
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // bitta IP: daqiqasiga 5 ta so'rov
  @ApiOperation({ summary: 'Emailga yuborilgan kodni tekshirish' })
  @ApiOkResponse({ description: 'Email tasdiqlandi' })
  @ApiBadRequestResponse({ description: "Kod noto'g'ri yoki muddati o'tgan" })
  @ApiTooManyRequestsResponse({ description: "So'rovlar soni chegaradan oshdi" })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto.email, dto.otp);
  }
}

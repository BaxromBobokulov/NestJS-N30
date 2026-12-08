import { ApiProperty } from '@nestjs/swagger';
import { IsNumberString, Length } from 'class-validator';
import { SendOtpDto } from './send-otp.dto.js';

export class VerifyOtpDto extends SendOtpDto {
  @ApiProperty({ example: '123456', minLength: 6, maxLength: 6 })
  @Length(6, 6)
  @IsNumberString({ no_symbols: true })
  otp: string;
}

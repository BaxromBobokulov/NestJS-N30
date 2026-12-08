import { IsEmail, IsEnum, IsMobilePhone, IsNotEmpty, IsPhoneNumber, IsString } from "class-validator"
import { ApiProperty } from "@nestjs/swagger";

export enum UserRole {
    STUDENT = 'student',
    TEACHER = 'teacher',
    ADMIN = 'admin'
}
export class CreateUserDto {
    @ApiProperty({ example: "Ali Valiyev", description: "Foydalanuchining ismi" })
    @IsString()
    @IsNotEmpty()
    name: string

    @ApiProperty({example: "ali@gmail.com"})
    @IsEmail()
    email: string


    @ApiProperty()
    @IsPhoneNumber("UZ")
    phone: string


    @ApiProperty({ enum: UserRole, default: UserRole.STUDENT })
    @IsEnum(UserRole)
    role: UserRole
}

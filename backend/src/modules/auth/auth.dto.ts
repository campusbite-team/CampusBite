import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsObject,
  IsString,
  Length,
  Matches,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class Credentials {
  @ApiProperty({ format: 'email' })
  @IsEmail()
  email: string;

  @ApiProperty({ writeOnly: true, minLength: 8, maxLength: 128 })
  @IsString()
  @Length(8, 128)
  password: string;
}

export class NewShop {
  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @Length(1, 200)
  name: string;

  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @Length(1, 200)
  address: string;
}

export class Register extends Credentials {
  @ApiProperty({ minLength: 1, maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @Length(1, 200)
  name: string;

  @ApiProperty({ pattern: '^0[0-9]{9}$' })
  @Matches(/^0[0-9]{9}$/)
  phone: string;

  @ApiPropertyOptional({ type: NewShop, description: 'Có thì tạo tài khoản quán cùng quán mới' })
  @ValidateIf((_, v) => v !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => NewShop)
  shop?: NewShop;
}

export class Refresh {
  @ApiProperty({ writeOnly: true, minLength: 1 })
  @IsString()
  @MinLength(1)
  refreshToken: string;
}

export class User {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'email' }) email: string;
  @ApiProperty({ enum: Role }) role: Role;
  @ApiPropertyOptional({ format: 'uuid' }) shopId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) defaultPickupPointId?: string;
  @ApiProperty({ minLength: 1, maxLength: 200 }) name: string;
  @ApiProperty({ pattern: '^0[0-9]{9}$' }) phone: string;
}

export class Session {
  @ApiProperty() accessToken: string;
  @ApiProperty() refreshToken: string;
  @ApiProperty({ type: 'integer', minimum: 1, example: 900 }) expiresInSeconds: number;
  @ApiProperty({ type: User }) user: User;
}

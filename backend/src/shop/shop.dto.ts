import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { ORDER_STATUSES } from '../models';

export class UpdateShopOrderStatusDto {
  @ApiProperty({
    enum: ORDER_STATUSES,
    example: 'ACCEPTED',
    description: 'Cửa hàng được đặt ACCEPTED, REJECTED, READY, COMPLETED',
  })
  @IsEnum(ORDER_STATUSES, { message: `status phải là một trong: ${ORDER_STATUSES.join(', ')}` })
  status: (typeof ORDER_STATUSES)[number];

  @ApiPropertyOptional({
    example: 'Hết nguyên liệu sườn',
    description: 'Bắt buộc khi status = REJECTED',
  })
  @ValidateIf((o) => o.status === 'REJECTED')
  @IsString()
  @Length(3, 200)
  reason?: string;
}

export class UpdateShopDto {
  @ApiPropertyOptional({ example: false, description: 'false = tạm đóng cửa, true = mở nhận đơn' })
  @IsOptional()
  @IsBoolean()
  isOpen?: boolean;
}

export class CreateDishDto {
  @ApiProperty({ example: 'Cơm tấm gà nướng' })
  @IsString()
  @Length(2, 100)
  name: string;

  @ApiProperty({ example: 38000, description: 'Đơn vị: VND' })
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(500000)
  price: number;

  @ApiPropertyOptional({ example: 'Gà nướng mật ong, cơm tấm' })
  @IsOptional()
  @IsString()
  @Length(0, 200)
  description?: string;

  @ApiPropertyOptional({ example: 'https://placehold.co/300x200?text=Com+ga' })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}

export class UpdateDishDto extends PartialType(CreateDishDto) {}

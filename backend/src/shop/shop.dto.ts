import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  Matches,
  IsInt,
  IsUrl,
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
    example: 'PREPARING',
    description: 'Cửa hàng được đặt PREPARING, REJECTED, DELIVERING, ARRIVED, COMPLETED',
  })
  @IsEnum(ORDER_STATUSES, { message: `status phải là một trong: ${ORDER_STATUSES.join(', ')}` })
  status: (typeof ORDER_STATUSES)[number];

  @ApiPropertyOptional({
    example: 'Hết nguyên liệu sườn',
    description: 'Bắt buộc khi status = REJECTED',
  })
  @ValidateIf((o) => o.status === 'REJECTED' || o.reason !== undefined)
  @Matches(/\S/)
  @IsString()
  @Length(1, 200)
  reason?: string;
  @ApiPropertyOptional({ enum: [15, 20, 30], description: 'Bắt buộc khi PREPARING' })
  @ValidateIf((o) => o.status === 'PREPARING' || o.etaMinutes !== undefined)
  @IsIn([15, 20, 30])
  etaMinutes?: number;
}
export class ShopFilter {
  @ApiPropertyOptional({ enum: ORDER_STATUSES })
  @ValidateIf((_, v) => v !== undefined)
  @IsEnum(ORDER_STATUSES)
  status?: (typeof ORDER_STATUSES)[number];
}

export class UpdateShopDto {
  @ApiPropertyOptional({ example: false, description: 'false = tạm đóng cửa, true = mở nhận đơn' })
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isOpen?: boolean;
}

export class CreateDishDto {
  @ApiProperty({ example: 'Cơm tấm gà nướng' })
  @IsString()
  @Matches(/\S/)
  @Length(1, 200)
  name: string;

  @ApiProperty({ example: 38000, description: 'Đơn vị: VND' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000000)
  price: number;

  @ApiPropertyOptional({ example: 'Gà nướng mật ong, cơm tấm' })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @Length(0, 200)
  description?: string;

  @ApiPropertyOptional({ example: 'https://placehold.co/300x200?text=Com+ga' })
  @ValidateIf((_, v) => v !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  imageUrl?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isAvailable?: boolean;
  @ApiPropertyOptional() @ValidateIf((_, v) => v !== undefined) @IsBoolean() isHidden?: boolean;
}

export class UpdateDishDto extends PartialType(CreateDishDto, { skipNullProperties: false }) {}

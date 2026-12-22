import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Allow,
  IsBoolean,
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

// The combination of fields is checked by actionDetails before the conditional write.
export class UpdateShopOrderStatusDto {
  @IsIn(ORDER_STATUSES)
  status: (typeof ORDER_STATUSES)[number];
  @Allow() reason?: string;
  @Allow() etaMinutes?: number;
}

export class ShopFilter {
  @ApiPropertyOptional({ enum: ORDER_STATUSES })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(ORDER_STATUSES)
  status?: (typeof ORDER_STATUSES)[number];
}

export class ShopOrdersQuery extends ShopFilter {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 50, default: 20 })
  @ValidateIf((_, v) => v !== undefined)
  @Transform(({ value }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ minLength: 1, description: 'nextCursor với cùng bộ lọc trạng thái' })
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @Length(1, 120)
  cursor?: string;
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

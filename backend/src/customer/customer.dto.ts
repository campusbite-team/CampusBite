import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  IsUUID,
  IsIn,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { AREAS, ORDER_STATUSES } from '../models';

const toBool = ({ value }: { value: unknown }) => value === true || value === 'true';

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: ['CANCELLED'],
    example: 'CANCELLED',
    description: 'Khách hàng chỉ được đặt CANCELLED, và chỉ khi đơn còn PENDING',
  })
  @IsIn(ORDER_STATUSES)
  status: (typeof ORDER_STATUSES)[number];
}

export class QueryRestaurantsDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() cursor?: string;

  @ApiPropertyOptional({
    example: 'com tam',
    maxLength: 100,
    description: 'Tìm theo tên quán hoặc địa chỉ, không phân biệt dấu và hoa thường',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: AREAS, example: 'Ký túc xá khu B' })
  @IsOptional()
  @IsString()
  area?: string;

  @ApiPropertyOptional({ example: true, description: 'Chỉ lấy quán đang mở' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  openOnly?: boolean;
}

export class CreateOrderItemDto {
  @ApiProperty({ format: 'uuid', example: '00000000-0000-4000-8000-000000000003' })
  @IsUUID()
  dishId: string;
  @ApiPropertyOptional({ minLength: 1, maxLength: 200 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Length(1, 200)
  note?: string;

  @ApiProperty({ type: 'integer', example: 2, minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number;
}

export class PreviewInput {
  @ApiProperty({ format: 'uuid', example: '00000000-0000-4000-8000-000000000001' })
  @IsUUID()
  restaurantId: string;
  @ApiProperty({ format: 'uuid', example: '00000000-0000-4000-8000-000000000002' })
  @IsUUID()
  pickupPointId: string;
  @ApiProperty({ enum: ['COD', 'QR'], example: 'COD' }) @IsIn(['COD', 'QR']) paymentMethod:
    'COD' | 'QR';
  @ApiPropertyOptional({ example: 'Ít đá, không hành', minLength: 1, maxLength: 200 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Length(1, 200)
  note?: string;

  @ApiProperty({ type: [CreateOrderItemDto], minItems: 1, maxItems: 10 })
  @IsArray()
  @IsObject({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

export class CreateOrderDto extends PreviewInput {
  @ApiProperty({ type: 'integer', example: 115000, minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expectedTotal: number;
}

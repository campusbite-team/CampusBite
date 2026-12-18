import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AREAS, ORDER_STATUSES } from '../models';

const toBool = ({ value }: { value: unknown }) => value === true || value === 'true';

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: ORDER_STATUSES,
    example: 'CANCELLED',
    description: 'Khách hàng chỉ được đặt CANCELLED, và chỉ khi đơn còn PENDING',
  })
  @IsEnum(ORDER_STATUSES, { message: `status phải là một trong: ${ORDER_STATUSES.join(', ')}` })
  status: (typeof ORDER_STATUSES)[number];
}

export class QueryRestaurantsDto {
  @ApiPropertyOptional({ example: 'cơm', description: 'Tìm theo tên quán hoặc địa chỉ' })
  @IsOptional()
  @IsString()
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
  @ApiProperty({ example: 'D01' })
  @IsString()
  dishId: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number;
}

export class CreateOrderDto {
  @ApiProperty({ example: 'R01' })
  @IsString()
  restaurantId: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  @IsString()
  @Length(2, 60)
  customerName: string;

  @ApiProperty({ example: '0901234567', description: 'Số điện thoại 10 số' })
  @Matches(/^0\d{9}$/, { message: 'phone phải gồm 10 số, bắt đầu bằng 0' })
  phone: string;

  @ApiProperty({ example: 'Ký túc xá B2, phòng 305' })
  @IsString()
  @Length(5, 200)
  address: string;

  @ApiPropertyOptional({ example: 'Ít đá, không hành' })
  @IsOptional()
  @IsString()
  @Length(0, 200)
  note?: string;

  @ApiProperty({ type: [CreateOrderItemDto], description: 'Tối đa 10 dòng món' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

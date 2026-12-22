import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class RejectPaymentDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 200,
    example: 'Quán chưa thấy giao dịch có mã này.',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nhập lý do từ chối từ 1 đến 200 ký tự.' })
  @Length(1, 200, { message: 'Nhập lý do từ chối từ 1 đến 200 ký tự.' })
  reason: string;
}

import { IsNumber, IsPositive, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RecordPaymentDto {
  @ApiProperty({ description: 'Amount in smallest currency unit (cents)' })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ required: false, description: 'External reference / transaction ID' })
  @IsOptional()
  @IsString()
  reference?: string;
}

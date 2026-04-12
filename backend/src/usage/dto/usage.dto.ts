import { IsString, IsOptional, IsInt, IsDateString, IsArray, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class UsageEventDto {
  @ApiProperty() @IsString() featureKey: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() customerId?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() externalCustomerId?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) quantity?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsDateString() timestamp?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() idempotencyKey?: string;
  @ApiProperty({ required: false }) @IsOptional() metadata?: Record<string, any>;
}

export class IngestUsageEventsDto {
  @ApiProperty({ type: [UsageEventDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UsageEventDto)
  events: UsageEventDto[];
}

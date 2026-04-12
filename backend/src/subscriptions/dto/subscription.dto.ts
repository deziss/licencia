import { IsString, IsOptional, IsInt, IsEnum, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateSubscriptionDto {
  @ApiProperty() @IsString() customerId: string;
  @ApiProperty() @IsString() planId: string;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) quantity?: number;
  @ApiProperty({ required: false }) @IsOptional() metadata?: Record<string, any>;
}

export class ChangePlanDto {
  @ApiProperty() @IsString() newPlanId: string;
  @ApiProperty({ required: false }) @IsOptional() immediate?: boolean;
}

export class CancelSubscriptionDto {
  @ApiProperty({ required: false }) @IsOptional() immediate?: boolean;
  @ApiProperty({ required: false }) @IsOptional() @IsString() reason?: string;
}

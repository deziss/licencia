import {
  IsString, IsOptional, IsEnum, IsNumber,
  IsBoolean, IsArray, ValidateNested, Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BillingCycle, PlanStatus, PriceModel } from '@prisma/client';

export class CreatePlanDto {
  @ApiProperty() @IsString() productId: string;
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() slug?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
  @ApiProperty({ enum: BillingCycle }) @IsEnum(BillingCycle) billingCycle: BillingCycle;
  @ApiProperty() @IsNumber() @Min(0) basePrice: number;
  @ApiProperty({ required: false }) @IsOptional() @IsString() currency?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() @Min(0) trialDays?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsBoolean() isPublic?: boolean;
}

export class UpdatePlanDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() name?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsEnum(PlanStatus) status?: PlanStatus;
  @ApiProperty({ required: false }) @IsOptional() @IsBoolean() isPublic?: boolean;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() sortOrder?: number;
}

export class SetEntitlementDto {
  @ApiProperty() @IsString() featureId: string;
  @ApiProperty({ required: false }) @IsOptional() @IsBoolean() booleanValue?: boolean;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() limitValue?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() meteredFree?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsBoolean() softLimit?: boolean;
}

export class CreatePriceComponentDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ enum: PriceModel }) @IsEnum(PriceModel) priceModel: PriceModel;
  @ApiProperty() @IsNumber() @Min(0) unitPrice: number;
  @ApiProperty({ required: false }) @IsOptional() @IsString() featureKey?: string;
  @ApiProperty({ required: false }) @IsOptional() tiers?: any[];
  @ApiProperty({ required: false }) @IsOptional() @IsNumber() packageSize?: number;
}

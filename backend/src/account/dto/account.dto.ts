import { IsString, IsOptional, IsEmail, IsInt, Min, Length, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateProfileDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() name?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsEmail() billingEmail?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() billingAddress?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() billingCity?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() billingState?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() billingPostcode?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() billingCountry?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() taxId?: string;
}

export class UpgradePlanDto {
  @ApiProperty() @IsString() planId: string;
}

export class CancelPlatformSubscriptionDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() reason?: string;
}

export class SetPaymentMethodDto {
  @ApiProperty() @IsString() token: string;
  @ApiProperty() @IsString() brand: string;
  @ApiProperty() @IsString() @Length(4, 4) last4: string;
}

export class InvoicesQueryDto {
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) page?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) limit?: number;
}

export class UpdateDunningConfigDto {
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) @Max(365) warningDays?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) @Max(365) finalDays?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) @Max(365) cancelDays?: number;
}

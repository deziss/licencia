import { IsString, IsOptional, IsInt, IsEnum, IsDateString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { LicenseKeyType } from '@prisma/client';

export class GenerateLicenseDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() customerId?: string;
  @ApiProperty({ enum: LicenseKeyType }) @IsEnum(LicenseKeyType) type: LicenseKeyType;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() @Min(1) maxActivations?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsDateString() expiresAt?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() productId?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() planId?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() subscriptionId?: string;
  @ApiProperty({ required: false }) @IsOptional() entitlements?: Record<string, any>;
  @ApiProperty({ required: false }) @IsOptional() metadata?: Record<string, any>;

  @ApiProperty({ required: false }) @IsOptional() @IsInt() checkInInterval?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() onlineGracePeriod?: number;
  @ApiProperty({ required: false }) @IsOptional() isCommunity?: boolean;
}

export class ValidateLicenseDto {
  @ApiProperty() @IsString() key: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() hardwareId?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() deviceName?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() os?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() appVersion?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() macAddress?: string;
}

export class DeactivateLicenseDto {
  @ApiProperty() @IsString() key: string;
  @ApiProperty() @IsString() hardwareId: string;
}

export class RevokeLicenseDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() reason?: string;
}

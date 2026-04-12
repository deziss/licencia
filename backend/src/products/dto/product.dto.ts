import { IsString, IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { FeatureType, ProductStatus, UsageResetCycle } from '@prisma/client';

export class CreateProductDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty() @IsString() slug: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
}

export class UpdateProductDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() name?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsEnum(ProductStatus) status?: ProductStatus;
}

export class CreateFeatureDto {
  @ApiProperty() @IsString() key: string;
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
  @ApiProperty({ enum: FeatureType }) @IsEnum(FeatureType) type: FeatureType;
  @ApiProperty({ required: false }) @IsOptional() @IsString() unitLabel?: string;
  @ApiProperty({ enum: UsageResetCycle, required: false })
  @IsOptional() @IsEnum(UsageResetCycle) resetCycle?: UsageResetCycle;
}

export class UpdateFeatureDto {
  @ApiProperty({ required: false }) @IsOptional() @IsString() name?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
}

import { IsString, IsOptional, IsEmail, IsEnum, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PlatformRole } from '@prisma/client';

export class CreateTenantDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  slug: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  billingEmail?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  billingCountry?: string;
}

export class UpdateTenantDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  billingEmail?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  billingAddress?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  billingCity?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  billingState?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  billingPostcode?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  billingCountry?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  taxId?: string;
}

export class InviteMemberDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty({ enum: PlatformRole })
  @IsEnum(PlatformRole)
  role: PlatformRole;
}

export class CreateInviteDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty({ enum: [PlatformRole.TENANT_ADMIN, PlatformRole.TENANT_MEMBER], required: false })
  @IsOptional()
  @IsEnum(PlatformRole)
  role?: PlatformRole;
}

export class AcceptInviteDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;
}

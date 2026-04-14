import { IsOptional, IsString, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { PlatformRole, UserStatus } from '@prisma/client';

export class ListUsersQueryDto {
  @ApiProperty({ required: false, default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 20 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number;

  @ApiProperty({ required: false, description: 'Match in email or displayName (case-insensitive)' })
  @IsOptional() @IsString()
  search?: string;

  @ApiProperty({ required: false, enum: PlatformRole })
  @IsOptional() @IsEnum(PlatformRole)
  role?: PlatformRole;

  @ApiProperty({ required: false, enum: UserStatus })
  @IsOptional() @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiProperty({ required: false, description: 'Filter users that belong to this tenant' })
  @IsOptional() @IsString()
  tenantId?: string;
}

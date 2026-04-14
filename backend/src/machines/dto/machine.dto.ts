import { IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeactivateMachineDto {
  @ApiProperty({ required: false, description: 'Reason for deactivation' })
  @IsOptional()
  @IsString()
  reason?: string;
}

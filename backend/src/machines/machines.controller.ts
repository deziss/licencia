import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MachinesService } from './machines.service';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PlatformRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DeactivateMachineDto } from './dto/machine.dto';

@ApiTags('Machines')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, RolesGuard)
@Controller('machines')
export class MachinesController {
  constructor(private readonly machinesService: MachinesService) {}

  @Get()
  @Roles(
    PlatformRole.TENANT_ADMIN,
    PlatformRole.TENANT_MEMBER,
    PlatformRole.CUSTOMER,
  )
  @ApiOperation({ summary: 'List all machines/activations' })
  findAll(
    @CurrentUser() user: any,
    @Query('licenseKeyId') licenseKeyId?: string,
  ) {
    return this.machinesService.findAll(user.tenantId, licenseKeyId);
  }

  @Get(':id')
  @Roles(
    PlatformRole.TENANT_ADMIN,
    PlatformRole.TENANT_MEMBER,
    PlatformRole.CUSTOMER,
  )
  @ApiOperation({ summary: 'Get machine details' })
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.machinesService.findOne(id, user.tenantId);
  }

  @Post(':id/deactivate')
  @Roles(
    PlatformRole.TENANT_ADMIN,
    PlatformRole.TENANT_MEMBER,
    PlatformRole.CUSTOMER,
  )
  @ApiOperation({ summary: 'Forcefully deactivate a machine' })
  deactivate(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: DeactivateMachineDto,
  ) {
    return this.machinesService.deactivate(id, user.tenantId, user.sub, dto);
  }
}

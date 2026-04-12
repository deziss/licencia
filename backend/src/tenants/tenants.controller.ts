import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { CreateTenantDto, UpdateTenantDto, InviteMemberDto } from './dto/tenant.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private tenantsService: TenantsService) {}

  @Post()
  create(@Body() dto: CreateTenantDto, @CurrentUser() user: any) {
    return this.tenantsService.create(dto, user.id);
  }

  @Get()
  @Roles(PlatformRole.SUPERADMIN)
  findAll() {
    return this.tenantsService.findAll();
  }

  @Get(':id')
  @Roles(PlatformRole.TENANT_ADMIN)
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.tenantsService.findOne(id, user.tenantId);
  }

  @Patch(':id')
  @Roles(PlatformRole.TENANT_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateTenantDto, @CurrentUser() user: any) {
    return this.tenantsService.update(id, dto, user.id);
  }

  @Get(':id/members')
  @Roles(PlatformRole.TENANT_ADMIN)
  listMembers(@Param('id') id: string) {
    return this.tenantsService.listMembers(id);
  }

  @Post(':id/members')
  @Roles(PlatformRole.TENANT_ADMIN)
  addMember(@Param('id') id: string, @Body() dto: InviteMemberDto, @CurrentUser() user: any) {
    return this.tenantsService.addMember(id, dto, user.id);
  }

  @Delete(':id/members/:memberId')
  @Roles(PlatformRole.TENANT_ADMIN)
  removeMember(@Param('id') id: string, @Param('memberId') memberId: string, @CurrentUser() user: any) {
    return this.tenantsService.removeMember(id, memberId, user.id);
  }
}

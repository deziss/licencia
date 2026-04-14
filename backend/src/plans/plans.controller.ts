import {
  Controller, Get, Post, Put, Patch, Delete,
  Body, Param, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PlansService } from './plans.service';
import { CreatePlanDto, UpdatePlanDto, SetEntitlementDto, CreatePriceComponentDto } from './dto/plan.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Plans')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('plans')
export class PlansController {
  constructor(private svc: PlansService) {}

  @Post()
  @Roles(PlatformRole.TENANT_ADMIN)
  create(@Body() dto: CreatePlanDto, @CurrentUser() user: any) {
    return this.svc.create(dto, user.tenantId);
  }

  @Get()
  @Roles(PlatformRole.TENANT_MEMBER)
  async findAll(@CurrentUser() user: any) {
    const data = await this.svc.findAll(user.tenantId);
    return { data, total: data.length };
  }

  @Get(':id')
  @Roles(PlatformRole.TENANT_MEMBER)
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.findOne(id, user.tenantId);
  }

  @Patch(':id')
  @Roles(PlatformRole.TENANT_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdatePlanDto, @CurrentUser() user: any) {
    return this.svc.update(id, dto, user.tenantId);
  }

  @Post(':id/entitlements')
  @Roles(PlatformRole.TENANT_ADMIN)
  setEntitlement(@Param('id') id: string, @Body() dto: SetEntitlementDto, @CurrentUser() user: any) {
    return this.svc.setEntitlement(id, dto, user.tenantId);
  }

  @Put(':id/entitlements')
  @Roles(PlatformRole.TENANT_ADMIN)
  bulkSetEntitlements(@Param('id') id: string, @Body() entitlements: SetEntitlementDto[], @CurrentUser() user: any) {
    return this.svc.bulkSetEntitlements(id, entitlements, user.tenantId);
  }

  @Post(':id/price-components')
  @Roles(PlatformRole.TENANT_ADMIN)
  addPriceComponent(@Param('id') id: string, @Body() dto: CreatePriceComponentDto, @CurrentUser() user: any) {
    return this.svc.addPriceComponent(id, dto, user.tenantId);
  }

  @Patch('price-components/:componentId')
  @Roles(PlatformRole.TENANT_ADMIN)
  updatePriceComponent(@Param('componentId') cid: string, @Body() dto: Partial<CreatePriceComponentDto>, @CurrentUser() user: any) {
    return this.svc.updatePriceComponent(cid, dto, user.tenantId);
  }

  @Delete('price-components/:componentId')
  @Roles(PlatformRole.TENANT_ADMIN)
  removePriceComponent(@Param('componentId') cid: string, @CurrentUser() user: any) {
    return this.svc.removePriceComponent(cid, user.tenantId);
  }
}

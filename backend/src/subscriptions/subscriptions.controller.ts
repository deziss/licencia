import {
  Controller, Get, Post, Body, Param, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SubscriptionsService } from './subscriptions.service';
import { CreateSubscriptionDto, ChangePlanDto, CancelSubscriptionDto } from './dto/subscription.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Subscriptions')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private svc: SubscriptionsService) {}

  @Post()
  @Roles(PlatformRole.TENANT_MEMBER)
  create(@Body() dto: CreateSubscriptionDto, @CurrentUser() user: any) {
    return this.svc.create(dto, user.tenantId, user.id);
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

  @Post(':id/change-plan')
  @Roles(PlatformRole.TENANT_MEMBER)
  changePlan(@Param('id') id: string, @Body() dto: ChangePlanDto, @CurrentUser() user: any) {
    return this.svc.changePlan(id, dto, user.tenantId, user.id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_MEMBER)
  cancel(@Param('id') id: string, @Body() dto: CancelSubscriptionDto, @CurrentUser() user: any) {
    return this.svc.cancel(id, dto, user.tenantId, user.id);
  }

  @Post(':id/pause')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  pause(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.pause(id, user.tenantId, user.id);
  }

  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  resume(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.resume(id, user.tenantId, user.id);
  }
}

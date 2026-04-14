import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WebhooksService, CreateWebhookDto } from './webhooks.service';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Webhooks')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('webhooks')
export class WebhooksController {
  constructor(private svc: WebhooksService) {}

  @Post()
  @Roles(PlatformRole.TENANT_ADMIN)
  create(@Body() dto: CreateWebhookDto, @CurrentUser() user: any) {
    return this.svc.create(dto, user.tenantId);
  }

  @Get()
  @Roles(PlatformRole.TENANT_ADMIN)
  findAll(@CurrentUser() user: any) {
    return this.svc.findAll(user.tenantId);
  }

  @Patch(':id')
  @Roles(PlatformRole.TENANT_ADMIN)
  update(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: any) {
    return this.svc.update(id, dto, user.tenantId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(PlatformRole.TENANT_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.remove(id, user.tenantId);
  }

  @Get(':id/deliveries')
  @Roles(PlatformRole.TENANT_ADMIN)
  getDeliveries(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.getDeliveries(id, user.tenantId);
  }

  @Post(':id/test')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  sendTest(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.sendTest(id, user.tenantId);
  }

  @Post('deliveries/:id/replay')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  replayDelivery(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.replayDelivery(id, user.tenantId);
  }
}

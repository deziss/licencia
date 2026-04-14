import {
  Controller, Get, Post, Patch, Put, Delete,
  Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AccountService } from './account.service';
import {
  UpdateProfileDto, UpgradePlanDto, CancelPlatformSubscriptionDto, SetPaymentMethodDto,
  UpdateDunningConfigDto,
} from './dto/account.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Account')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('account')
export class AccountController {
  constructor(private svc: AccountService) {}

  // ── Profile ───────────────────────────────────────────────────────────

  @Get('profile')
  @Roles(PlatformRole.TENANT_ADMIN)
  getProfile(@CurrentUser() user: any) {
    return this.svc.getProfile(user.tenantId);
  }

  @Patch('profile')
  @Roles(PlatformRole.TENANT_ADMIN)
  updateProfile(@Body() dto: UpdateProfileDto, @CurrentUser() user: any) {
    return this.svc.updateProfile(user.tenantId, dto, user.id);
  }

  // ── Billing ──────────────────────────────────────────────────────────

  @Get('billing')
  @Roles(PlatformRole.TENANT_ADMIN)
  getBilling(@CurrentUser() user: any) {
    return this.svc.getBilling(user.tenantId);
  }

  @Get('billing/plans')
  @Roles(PlatformRole.TENANT_ADMIN)
  listPlans() {
    return this.svc.listPlans();
  }

  @Post('billing/upgrade')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  upgrade(@Body() dto: UpgradePlanDto, @CurrentUser() user: any) {
    return this.svc.upgrade(user.tenantId, dto, user.id);
  }

  @Post('billing/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  cancel(@Body() dto: CancelPlatformSubscriptionDto, @CurrentUser() user: any) {
    return this.svc.cancel(user.tenantId, dto, user.id);
  }

  @Post('billing/resume')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  resume(@CurrentUser() user: any) {
    return this.svc.resumeCanceled(user.tenantId, user.id);
  }

  @Get('billing/invoices')
  @Roles(PlatformRole.TENANT_ADMIN)
  listInvoices(
    @CurrentUser() user: any,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.svc.listInvoices(user.tenantId, Number(page) || 1, Number(limit) || 20);
  }

  @Get('billing/invoices/:id')
  @Roles(PlatformRole.TENANT_ADMIN)
  getInvoice(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.getInvoice(user.tenantId, id);
  }

  @Post('billing/invoices/:id/pay')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  payInvoice(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.payInvoice(user.tenantId, id, user.id);
  }

  // ── Payment Method ───────────────────────────────────────────────────

  @Put('billing/payment-method')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  setPaymentMethod(@Body() dto: SetPaymentMethodDto, @CurrentUser() user: any) {
    return this.svc.setPaymentMethod(user.tenantId, dto, user.id);
  }

  @Delete('billing/payment-method')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  removePaymentMethod(@CurrentUser() user: any) {
    return this.svc.removePaymentMethod(user.tenantId, user.id);
  }

  // ── Dunning Config ────────────────────────────────────────────────────────

  @Get('dunning')
  @Roles(PlatformRole.TENANT_ADMIN)
  getDunningConfig(@CurrentUser() user: any) {
    return this.svc.getDunningConfig(user.tenantId);
  }

  @Patch('dunning')
  @Roles(PlatformRole.TENANT_ADMIN)
  updateDunningConfig(@Body() dto: UpdateDunningConfigDto, @CurrentUser() user: any) {
    return this.svc.updateDunningConfig(user.tenantId, dto);
  }
}

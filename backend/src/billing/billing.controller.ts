import {
  Controller, Get, Post, Patch, Body, Param,
  UseGuards, HttpCode, HttpStatus, Query,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';
import type { RecordPaymentDto } from './dto/billing.dto';

@ApiTags('Billing')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller()
export class BillingController {
  constructor(private svc: BillingService) {}

  @Get('billing/analytics')
  @Roles(PlatformRole.TENANT_MEMBER)
  getAnalytics(@CurrentUser() user: any) {
    return this.svc.getAnalytics(user.tenantId);
  }

  @Get('invoices')
  @Roles(PlatformRole.TENANT_MEMBER)
  findInvoices(
    @CurrentUser() user: any,
    @Query('customerId') customerId?: string,
    @Query('status') status?: string,
  ) {
    return this.svc.findInvoices(user.tenantId, customerId, status);
  }

  @Get('invoices/:id')
  @Roles(PlatformRole.TENANT_MEMBER)
  findOneInvoice(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.findOneInvoice(id, user.tenantId);
  }

  @Patch('invoices/:id/finalize')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  finalizeInvoice(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.finalizeInvoice(id, user.tenantId, user.id);
  }

  @Post('invoices/:id/payments')
  @Roles(PlatformRole.TENANT_ADMIN)
  recordPayment(
    @Param('id') id: string,
    @Body() dto: RecordPaymentDto,
    @CurrentUser() user: any,
  ) {
    return this.svc.recordPayment(id, user.tenantId, dto, user.id);
  }

  @Post('invoices/:id/void')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  voidInvoice(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.voidInvoice(id, user.tenantId, user.id);
  }

  @Get('payments')
  @Roles(PlatformRole.TENANT_MEMBER)
  findPayments(@CurrentUser() user: any) {
    return this.svc.findPayments(user.tenantId);
  }
}

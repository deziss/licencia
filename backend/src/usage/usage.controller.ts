import {
  Controller, Post, Get, Body, Query,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { UsageService } from './usage.service';
import { IngestUsageEventsDto, UsageEventDto } from './dto/usage.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { ScopesGuard } from '../common/guards/scopes.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RequireScopes } from '../common/decorators/scopes.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Usage')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard, ScopesGuard)
@Controller('usage')
export class UsageController {
  constructor(private svc: UsageService) {}

  @Post('events')
  @RequireScopes('usage:report')
  @HttpCode(HttpStatus.ACCEPTED)
  ingestBatch(@Body() dto: IngestUsageEventsDto, @CurrentUser() user: any) {
    return this.svc.ingestBatch(dto, user.tenantId);
  }

  @Post('events/single')
  @RequireScopes('usage:report')
  @HttpCode(HttpStatus.ACCEPTED)
  ingestSingle(@Body() dto: UsageEventDto, @CurrentUser() user: any) {
    return this.svc.ingestSingle(dto, user.tenantId);
  }

  @Get('summary')
  @Roles(PlatformRole.TENANT_MEMBER)
  getSummary(
    @Query('featureKey') featureKey: string,
    @Query('customerId') customerId: string,
    @CurrentUser() user: any,
  ) {
    return this.svc.getSummary(user.tenantId, featureKey, customerId);
  }
}

import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PortalService } from './portal.service';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PlatformRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ChangePlanDto } from '../subscriptions/dto/subscription.dto';

@ApiTags('Customer Portal')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, RolesGuard)
@Controller('portal')
export class PortalController {
  constructor(private readonly portalService: PortalService) {}

  @Get('licenses')
  @Roles(PlatformRole.CUSTOMER)
  @ApiOperation({ summary: 'List all licenses for the logged-in customer' })
  getLicenses(@CurrentUser() user: any) {
    return this.portalService.getLicenses(user.sub, user.tenantId);
  }

  @Get('subscriptions')
  @Roles(PlatformRole.CUSTOMER)
  @ApiOperation({
    summary: 'List all subscriptions for the logged-in customer',
  })
  getSubscriptions(@CurrentUser() user: any) {
    return this.portalService.getSubscriptions(user.sub, user.tenantId);
  }

  @Post('subscriptions/:id/upgrade')
  @Roles(PlatformRole.CUSTOMER)
  @ApiOperation({ summary: 'Upgrade a subscription via portal' })
  upgradeSubscription(
    @Param('id') id: string,
    @Body() dto: ChangePlanDto,
    @CurrentUser() user: any,
  ) {
    return this.portalService.upgradeSubscription(
      id,
      user.sub,
      user.tenantId,
      dto,
    );
  }

  @Get('usage')
  @Roles(PlatformRole.CUSTOMER)
  @ApiOperation({ summary: 'Usage summary for the logged-in customer' })
  getUsageSummary(@CurrentUser() user: any) {
    return this.portalService.getUsageSummary(user.sub, user.tenantId);
  }
}

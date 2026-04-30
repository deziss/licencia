import {
  Controller, Get, Post, Delete, Body, Param, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { LicensesService } from './licenses.service';
import { GenerateLicenseDto, ValidateLicenseDto, DeactivateLicenseDto, RevokeLicenseDto } from './dto/license.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { ScopesGuard } from '../common/guards/scopes.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RequireScopes } from '../common/decorators/scopes.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Licenses')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard, ScopesGuard)
@Controller('licenses')
export class LicensesController {
  constructor(private svc: LicensesService) {}

  @Post()
  @Roles(PlatformRole.TENANT_MEMBER)
  generate(@Body() dto: GenerateLicenseDto, @CurrentUser() user: any) {
    return this.svc.generate(dto, user.tenantId, user.id);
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

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  revoke(@Param('id') id: string, @Body() dto: RevokeLicenseDto, @CurrentUser() user: any) {
    return this.svc.revoke(id, dto, user.tenantId, user.id);
  }

  @Delete(':id/activations/:activationId')
  @HttpCode(HttpStatus.OK)
  @Roles(PlatformRole.TENANT_ADMIN)
  deactivateById(
    @Param('id') id: string,
    @Param('activationId') activationId: string,
    @CurrentUser() user: any,
  ) {
    return this.svc.deactivateById(id, activationId, user.tenantId);
  }

  // ── Validation endpoints — used by customer product instances ─────────────

  @Post('validate')
  @RequireScopes('license:validate')
  @HttpCode(HttpStatus.OK)
  validate(@Body() dto: ValidateLicenseDto, @CurrentUser() user: any) {
    return this.svc.validate(dto, user?.tenantId);
  }

  @Post('deactivate')
  @RequireScopes('license:validate')
  @HttpCode(HttpStatus.OK)
  deactivate(@Body() dto: DeactivateLicenseDto, @CurrentUser() user: any) {
    return this.svc.deactivate(dto, user?.tenantId);
  }

  @Post('reactivate')
  @RequireScopes('license:validate')
  @HttpCode(HttpStatus.OK)
  reactivate(@Body() dto: ValidateLicenseDto, @CurrentUser() user: any) {
    return this.svc.reactivate(dto);
  }
}

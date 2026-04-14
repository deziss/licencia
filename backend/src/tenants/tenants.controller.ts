import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { CreateTenantDto, UpdateTenantDto, InviteMemberDto, CreateInviteDto, AcceptInviteDto } from './dto/tenant.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SkipTenantContext } from '../common/decorators/skip-tenant-context.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private tenantsService: TenantsService) {}

  @Post()
  @SkipTenantContext()
  create(@Body() dto: CreateTenantDto, @CurrentUser() user: any) {
    return this.tenantsService.create(dto, user.id);
  }

  @Get()
  @Roles(PlatformRole.SUPERADMIN)
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.tenantsService.findAll({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
    });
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

  // ── Invites ────────────────────────────────────────────────────────────────

  @Post(':id/invites')
  @Roles(PlatformRole.TENANT_ADMIN)
  createInvite(@Param('id') id: string, @Body() dto: CreateInviteDto, @CurrentUser() user: any) {
    return this.tenantsService.createInvite(id, dto, user.id);
  }

  @Get('invites/:token')
  @Public()
  getInvite(@Param('token') token: string) {
    return this.tenantsService.getInvite(token);
  }

  @Post('invites/:token/accept')
  @Public()
  @HttpCode(HttpStatus.OK)
  acceptInvite(@Param('token') token: string, @Body() dto: AcceptInviteDto) {
    return this.tenantsService.acceptInvite(token, dto);
  }
}

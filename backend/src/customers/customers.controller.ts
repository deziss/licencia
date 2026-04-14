import { Controller, Get, Post, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CustomersService, CreateCustomerDto, UpdateCustomerDto } from './customers.service';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('customers')
export class CustomersController {
  constructor(private svc: CustomersService) {}

  @Post()
  @Roles(PlatformRole.TENANT_MEMBER)
  create(@Body() dto: CreateCustomerDto, @CurrentUser() user: any) {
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
  @Roles(PlatformRole.TENANT_MEMBER)
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto, @CurrentUser() user: any) {
    return this.svc.update(id, dto, user.tenantId);
  }
}
